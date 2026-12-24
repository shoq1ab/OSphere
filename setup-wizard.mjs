/* Guided first-run setup: readiness checks, Developer Mode session tracking and
 * friendly errors for Local Control's "Set up & install" wizard.
 * Install, pair and build still go through the existing confirmed endpoints;
 * this module only reads state, probes ports on the selected private-IP TV and
 * remembers the Developer Mode time left. Nothing here roots or modifies the TV. */
import {connect} from 'node:net';
import {readFile,writeFile,rename,mkdir,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {randomUUID} from 'node:crypto';
import {isPrivateIPv4} from './tv-network.mjs';
import {describeFailure,explainError} from './friendly-errors.mjs';
import {runDoctorChecks} from './doctor-checks.mjs';

export const PORTS={ssap:3000,ssapSecure:3001,devMode:9922,keyServer:9991};
export const SESSION_SOON_HOURS=72;
export const SESSION_URGENT_HOURS=24;
export const SESSION_MAX_HOURS=1000;
export const LG_SESSION_CHECK='https://developer.lge.com/secure/CheckDevModeSession.dev';
const HOUR=3600000;
const UUID=/^[0-9a-f-]{36}$/i;

export function probePort(host,port,ms=1700){
 if(!isPrivateIPv4(host))return Promise.resolve(false);
 return new Promise(done=>{
  const socket=connect({host,port});let finished=false;
  const finish=ok=>{if(finished)return;finished=true;socket.destroy();done(ok);};
  socket.setTimeout(ms);
  socket.once('connect',()=>finish(true));
  socket.once('timeout',()=>finish(false));
  socket.once('error',()=>finish(false));
 });
}

/** "999:58:40" (hours:minutes:seconds, as shown by LG) → milliseconds. */
export function parseRemaining(text){
 const match=/^\s*(\d{1,4}):([0-5]?\d):([0-5]?\d)\s*$/.exec(String(text??''));
 if(!match)return null;
 return ((Number(match[1])*60+Number(match[2]))*60+Number(match[3]))*1000;
}

/** The Developer Mode session token is one opaque line; ignore CLI banner lines. */
export function extractSessionToken(output){
 const lines=String(output??'').split(/\r?\n/).map(line=>line.trim()).filter(Boolean);
 for(let i=lines.length-1;i>=0;i--)if(/^[A-Za-z0-9+/=_-]{16,512}$/.test(lines[i]))return lines[i];
 return null;
}

/** Turn a saved record into a plain-language session status. */
export function sessionStatus(record,now=Date.now()){
 const extend=['On the TV, open the Developer Mode app.','Select EXTEND (or Extend Session Time) while the session is still running.','Come back here and update the hours left.'];
 if(!record||!Number.isFinite(Date.parse(record.expiresAt))){
  return {state:'unknown',hoursLeft:null,expiresAt:null,source:null,checkedAt:null,
   title:'Developer Mode time left is unknown',
   message:'LG Developer Mode turns itself off when its timer runs out, and apps installed with it can disappear. Check the timer so OSphere can remind you.',
   steps:['Open the Developer Mode app on the TV and read Remain Session (hours:minutes:seconds).','Type the hours here, or select Ask LG for time left after pairing.']};
 }
 const msLeft=Date.parse(record.expiresAt)-now;
 const hoursLeft=Math.max(0,Math.round(msLeft/HOUR));
 const base={hoursLeft,expiresAt:record.expiresAt,source:record.source||'manual',checkedAt:record.recordedAt||null};
 const how=base.source==='lg'?'LG reported':'You entered';
 if(msLeft<=0)return {...base,state:'expired',title:'Developer Mode has probably ended',
  message:how+' a time that has now run out. OSphere Home may be removed from the TV until Developer Mode is back on.',
  steps:['Open the Developer Mode app on the TV, sign in and turn Dev Mode Status ON (the TV restarts).','Run the setup wizard again from Pair, then Build and Install.']};
 if(msLeft<SESSION_URGENT_HOURS*HOUR)return {...base,state:'urgent',title:'Developer Mode ends in less than a day',
  message:how+' about '+hoursLeft+' hour'+(hoursLeft===1?'':'s')+' left. Extend it now so OSphere Home stays installed.',steps:extend};
 if(msLeft<SESSION_SOON_HOURS*HOUR)return {...base,state:'soon',title:'Developer Mode ends in '+Math.ceil(hoursLeft/24)+' days',
  message:how+' about '+hoursLeft+' hours left. Extend it on the TV soon.',steps:extend};
 return {...base,state:'ok',title:'Developer Mode has about '+(hoursLeft>=48?Math.floor(hoursLeft/24)+' days':hoursLeft+' hours')+' left',
  message:how+' this time. OSphere will warn you when fewer than '+SESSION_SOON_HOURS+' hours remain.',steps:[]};
}

const step=(state,title,detail,help=null)=>({state,title,detail,help});

/** Check one registered TV, from "is it on the network" to "is this computer paired". */
export async function checkTvReadiness(tv,{probe=probePort,resolveTarget,command}){
 if(!tv||!isPrivateIPv4(tv.host))throw Error('Select a registered TV.');
 const [ssap,ssapSecure,devMode,keyServer]=await Promise.all([PORTS.ssap,PORTS.ssapSecure,PORTS.devMode,PORTS.keyServer].map(port=>probe(tv.host,port)));
 const steps={};
 const online=ssap||ssapSecure||devMode||keyServer;
 steps.network=online?step('ok','TV found on your network',tv.name+' answered at '+tv.host+'.')
  :step('fail','Can’t reach the TV',tv.name+' didn’t answer at '+tv.host+'.',explainError('ETIMEDOUT'));
 steps.devMode=devMode?step('ok','Developer Mode is on','The TV accepts developer connections.')
  :step('fail','Developer Mode is off or not installed',online?'The TV is on, but Developer Mode isn’t answering.':'Turn the TV on first.',
   {code:'DEV_MODE_OFF',title:'Turn on Developer Mode',message:'Developer Mode must be ON before OSphere can install apps.',
    steps:['On the TV, open the Developer Mode app (install it from the LG Content Store if it’s missing).','Sign in with your LG developer account.','Turn Dev Mode Status ON. The TV restarts.','Open the Developer Mode app again and select Check again here.']});
 let target=null,targetError=null;
 try{target=await resolveTarget(tv.id);}catch(error){targetError=error;}
 steps.keyServer=keyServer?step('ok','Key Server is on','Ready to pair with the passphrase on the TV screen.')
  :step(target?'skip':'fail','Key Server is off',target?'Only needed when pairing again.':'Pairing needs Key Server turned on.',
   {code:'KEY_SERVER_OFF',title:'Turn on Key Server',message:'Key Server lets this computer collect the TV’s pairing key.',
    steps:['In the Developer Mode app on the TV, switch Key Server ON.','Keep that screen open while you pair.']});
 steps.connection=target?step('ok','Pairing saved on this computer','Using connection “'+target.alias+'”.')
  :step('fail','Not paired yet','This computer has no Developer Mode connection for '+tv.name+'.',describeFailure(targetError));
 if(target&&devMode){
  try{
   await command('ares-device',['--system-info','--device',target.alias],15000);
   steps.pairing=step('ok','Paired and talking','The TV answered with its system information.');
  }catch(error){
   if(error.code==='TASK_CANCELLED')throw error;
   steps.pairing=step('fail','Pairing didn’t work','The TV didn’t accept this computer’s key.',describeFailure(error));
  }
 }else steps.pairing=step('skip','Pairing not tested',devMode?'Pair first.':'Turn on Developer Mode first.');
 const order=['network','devMode','keyServer','connection','pairing'];
 const next=order.find(id=>steps[id].state==='fail')||null;
 return {tv:{id:tv.id,name:tv.name,host:tv.host},alias:target?.alias||null,steps,next,
  readyToInstall:steps.pairing.state==='ok',checkedAt:new Date().toISOString()};
}

function sessionPath(dataRoot,tvId){
 if(!UUID.test(String(tvId)))throw Error('Select a registered TV.');
 return join(dataRoot,'optimization-data','devmode-session-'+tvId+'.json');
}
export async function loadSession(dataRoot,tvId){
 try{return JSON.parse(await readFile(sessionPath(dataRoot,tvId),'utf8'));}
 catch(error){if(error.code==='ENOENT'||error instanceof SyntaxError)return null;throw error;}
}
export async function saveSession(dataRoot,tvId,record){
 const file=sessionPath(dataRoot,tvId);
 if(record===null)return rm(file,{force:true});
 await mkdir(join(dataRoot,'optimization-data'),{recursive:true});
 const tmp=file+'.tmp-'+randomUUID();
 await writeFile(tmp,JSON.stringify(record,null,2),{mode:0o600});
 await rename(tmp,file);
}

/** Ask LG how long the session has left — the same check the Developer Mode app makes.
 * The token is read over the existing developer connection, kept in memory only and sent only to LG. */
export async function askLgForSession(alias,{command,fetchImpl=globalThis.fetch,timeoutMs=10000}){
 let output;
 try{output=await command('ares-novacom',['--device',alias,'--run','cat /var/luna/preferences/devmode_enabled'],15000);}
 catch(error){
  if(error.code==='TASK_CANCELLED')throw error;
  return {ok:false,reason:describeFailure(error)};
 }
 const token=extractSessionToken(output);
 if(!token)return {ok:false,reason:{code:'NO_SESSION_TOKEN',title:'Developer Mode session not found',message:'The TV didn’t report a Developer Mode session. It may have ended.',steps:['Open the Developer Mode app on the TV and check Dev Mode Status.']}};
 let data;
 try{
  const response=await fetchImpl(LG_SESSION_CHECK+'?sessionToken='+encodeURIComponent(token),{signal:AbortSignal.timeout(timeoutMs),headers:{accept:'application/json'}});
  if(!response.ok)throw Error('HTTP '+response.status);
  data=await response.json();
 }catch{
  return {ok:false,reason:{code:'LG_UNAVAILABLE',title:'LG’s server didn’t answer',message:'OSphere couldn’t ask LG for the time left. Your internet connection or LG’s server may be down.',steps:['Read Remain Session in the Developer Mode app on the TV and type the hours here.']}};
 }
 const ms=data?.result==='success'?parseRemaining(data.errorMsg):null;
 if(ms===null)return {ok:false,reason:{code:'LG_NO_SESSION',title:'LG didn’t confirm an active session',message:'LG’s server didn’t return the time left. The session may have ended.',steps:['Open the Developer Mode app on the TV and check Dev Mode Status and Remain Session.']}};
 return {ok:true,msLeft:ms};
}

function validHours(value){return typeof value==='number'&&Number.isFinite(value)&&value>=0&&value<=SESSION_MAX_HOURS;}

/**
 * HTTP routes under /api/setup/. Returns an async handler that resolves true when it answered.
 * deps: {root,dataRoot,tvs,command,resolveDeveloperTarget,send,readBody,probe?,fetchImpl?,doctor?,now?}
 */
export function createSetupRoutes(deps){
 const {root,dataRoot,tvs,command,resolveDeveloperTarget,send,readBody}=deps;
 const now=deps.now||(()=>Date.now());
 const doctor=deps.doctor||(()=>runDoctorChecks({root,dataRoot}));
 const findTv=async id=>(await tvs()).find(tv=>tv.id===id)||null;
 return async function handleSetup(req,res,url){
  const path=url.pathname;
  if(!path.startsWith('/api/setup/'))return false;
  if(req.method==='GET'&&path==='/api/setup/doctor'){
   send(res,200,await doctor());return true;
  }
  if(req.method==='POST'&&path==='/api/setup/explain'){
   const b=await readBody(req,8192);
   if(typeof b.error!=='string'||b.error.length>4000){send(res,400,{error:'Send the error text to explain.'});return true;}
   send(res,200,describeFailure(b.error));return true;
  }
  if(req.method==='POST'&&path==='/api/setup/check-tv'){
   const b=await readBody(req);
   const tv=typeof b.tvId==='string'?await findTv(b.tvId):null;
   if(!tv){send(res,404,{error:'Select a registered TV.'});return true;}
   const result=await checkTvReadiness(tv,{probe:deps.probe||probePort,resolveTarget:resolveDeveloperTarget,command});
   send(res,200,{...result,session:sessionStatus(await loadSession(dataRoot,tv.id),now())});return true;
  }
  if(req.method==='GET'&&path==='/api/setup/session'){
   const tv=await findTv(url.searchParams.get('tvId'));
   if(!tv){send(res,404,{error:'Select a registered TV.'});return true;}
   send(res,200,{tv:{id:tv.id,name:tv.name},session:sessionStatus(await loadSession(dataRoot,tv.id),now())});return true;
  }
  if(req.method==='POST'&&path==='/api/setup/session'){
   const b=await readBody(req);
   const tv=typeof b.tvId==='string'?await findTv(b.tvId):null;
   if(!tv){send(res,404,{error:'Select a registered TV.'});return true;}
   if(b.clear===true){await saveSession(dataRoot,tv.id,null);}
   else{
    if(!validHours(b.hoursLeft)){send(res,400,{error:'Enter the hours left shown on the TV (0–'+SESSION_MAX_HOURS+').'});return true;}
    const at=now();
    await saveSession(dataRoot,tv.id,{expiresAt:new Date(at+b.hoursLeft*HOUR).toISOString(),source:'manual',recordedAt:new Date(at).toISOString()});
   }
   send(res,200,{tv:{id:tv.id,name:tv.name},session:sessionStatus(await loadSession(dataRoot,tv.id),now())});return true;
  }
  if(req.method==='POST'&&path==='/api/setup/session/check'){
   const b=await readBody(req);
   const tv=typeof b.tvId==='string'?await findTv(b.tvId):null;
   if(!tv){send(res,404,{error:'Select a registered TV.'});return true;}
   let target;
   try{target=await resolveDeveloperTarget(tv.id);}
   catch(error){send(res,200,{checked:false,reason:describeFailure(error),session:sessionStatus(await loadSession(dataRoot,tv.id),now())});return true;}
   const answer=await askLgForSession(target.alias,{command,fetchImpl:deps.fetchImpl});
   if(answer.ok){
    const at=now();
    await saveSession(dataRoot,tv.id,{expiresAt:new Date(at+answer.msLeft).toISOString(),source:'lg',recordedAt:new Date(at).toISOString()});
   }
   send(res,200,{checked:answer.ok,reason:answer.ok?null:answer.reason,session:sessionStatus(await loadSession(dataRoot,tv.id),now())});return true;
  }
  send(res,404,{error:'Not found'});return true;
 };
}
