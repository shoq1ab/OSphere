/** LG Developer Mode connections, App Hub tooling and third-party IPK installs. */
import {TOOL_CHECK_TIMEOUT} from '../../doctor-checks.mjs';
import {readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {checkDeveloperSsh,isPrivateIPv4} from '../../tv-network.mjs';
import {inspectIpk,MAX_IPK_BYTES} from '../../ipk.mjs';
import {validAlias,suggestDeveloperAlias,developerAliasesForHost} from '../../developer-targets.mjs';
import {send,body,httpError,tvs,findTv,updateTvs,command,guarded,resolveDeveloperTarget,suggestedAliasForTv,latestLauncher,appPackageDir,state} from '../context.mjs';

async function uploadBody(req){
 const declared=Number(req.headers['content-length']);
 if(Number.isFinite(declared)&&declared>MAX_IPK_BYTES)throw httpError(413,'IPK exceeds the 32 MB upload limit');
 const parts=[];let size=0;
 for await(const chunk of req){size+=chunk.length;if(size>MAX_IPK_BYTES)throw httpError(413,'IPK exceeds the 32 MB upload limit');parts.push(chunk);}
 return Buffer.concat(parts);
}
function checkedUpload(id){
 if(typeof id!=='string'||!/^[a-f0-9]{64}$/.test(id)||!state.uploadIndex.has(id))throw Error('Inspect an IPK package first');
 return state.uploadIndex.get(id);
}

export default function register(route){
 route('POST','/api/app-hub/test-pairing',async(req,res)=>{
  const b=await body(req);
  if(!validAlias(b.alias)||!isPrivateIPv4(b.host)||!(await tvs()).some(t=>t.host===b.host))return send(res,400,{error:'Choose a saved TV and enter a valid developer connection name.'});
  let list;
  try{list=await command('ares-setup-device',['--list'],8000);}catch{return send(res,400,{error:'LG CLI is not ready. Install it and register your TV in Step 3.'});}
  // Require the registered developer connection to target this specific saved TV.
  const found=list.split(/\r?\n/).some(line=>line.trim().startsWith(b.alias+' ')&&line.includes('prisoner@'+b.host+':9922'));
  if(!found)return send(res,400,{error:'Developer device name and IP do not match the selected TV. Run ares-setup-device --list and check both.'});
  try{
   const output=await command('ares-device',['--system-info','--device',b.alias],15000);
   return send(res,200,{connected:true,detail:output.slice(0,500).replace(/[\r\n]+/g,' ').trim()||'System information received.'});
  }catch(e){return send(res,502,{error:'LG CLI could not reach the TV: '+String(e.message).slice(0,350)});}
 });

 route('GET','/api/developer-repair',async(req,res,url)=>{
  const tv=await findTv(url.searchParams.get('tvId'));
  if(!tv)return send(res,404,{error:'Select a registered TV'});
  let output;try{output=await command('ares-setup-device',['--list'],8000);}catch{return send(res,200,{tv:tv.name,aliases:[],error:'Install LG CLI to find developer connections.'});}
  return send(res,200,{tv:tv.name,aliases:developerAliasesForHost(output,tv.host).map(alias=>({alias,saved:alias===tv.developerAlias}))});
 });
 route('POST','/api/developer-repair/test',async(req,res)=>{
  const b=await body(req);const tv=await findTv(b.tvId);
  if(!tv||!validAlias(b.alias))return send(res,400,{error:'Choose a saved TV and connection'});
  const output=await command('ares-setup-device',['--list'],8000);
  if(!developerAliasesForHost(output,tv.host).includes(b.alias))return send(res,400,{error:'That connection does not match the selected TV IP'});
  try{
   await command('ares-device',['--system-info','--device',b.alias],15000);
   state.validatedRepair.set(tv.id,{alias:b.alias,host:tv.host,at:Date.now()});
   return send(res,200,{verified:true,alias:b.alias,tv:tv.name});
  }catch{return send(res,200,{verified:false,alias:b.alias,error:'This connection did not return TV system information. Turn on Developer Mode and check pairing.'});}
 });
 route('POST','/api/developer-repair/save',async(req,res)=>{
  const b=await body(req),tv=await findTv(b.tvId);
  if(!tv)return send(res,404,{error:'TV not found'});
  const verified=state.validatedRepair.get(tv.id);
  if(!verified||verified.host!==tv.host||verified.alias!==b.alias||Date.now()-verified.at>300000)return send(res,409,{error:'Test this connection successfully before saving it'});
  const output=await command('ares-setup-device',['--list'],8000);
  if(!developerAliasesForHost(output,tv.host).includes(b.alias))return send(res,409,{error:'The developer registration has changed; test it again'});
  const saved=await updateTvs((list,{skipSave})=>{
   const current=list.find(t=>t.id===tv.id);
   if(!current||current.host!==tv.host){skipSave();return null;}
   current.developerAlias=b.alias;return current;
  });
  if(!saved)return send(res,409,{error:'The selected TV changed; test the connection again'});
  state.validatedRepair.delete(tv.id);
  return send(res,200,{saved:true,alias:b.alias,tv:saved.name});
 });
 route('GET','/api/developer-target',async(req,res,url)=>{
  const tvId=url.searchParams.get('tvId');
  const tv=await findTv(tvId);
  if(!tv)return send(res,404,{error:'Choose a registered TV in OSphere first.'});
  try{
   const target=await resolveDeveloperTarget(tvId);
   return send(res,200,{ready:true,tv:{id:tv.id,name:tv.name,host:tv.host},alias:target.alias,status:'Developer connection matches this TV IP. Pairing can be checked separately.'});
  }catch(e){return send(res,200,{ready:false,tv:{id:tv.id,name:tv.name,host:tv.host},alias:tv.developerAlias||null,suggestedAlias:suggestedAliasForTv(tv,await tvs()),error:String(e.message)});}
 });
 route('POST','/api/launcher/check-developer',async(req,res)=>{
  const b=await body(req);
  if(typeof b.tvId!=='string'||Object.keys(b).length!==1)return send(res,400,{error:'Select a registered TV.'});
  const tv=await findTv(b.tvId);
  if(!tv)return send(res,404,{error:'Select a registered TV.'});
  let target;
  try{target=await resolveDeveloperTarget(tv.id);}
  catch(error){return send(res,200,{stage:error.code==='DEVELOPER_TOOLS'?'tools':'registration',detail:error.message});}
  if(target.tv.host!==tv.host)return send(res,409,{error:'The selected TV address changed. Try again.'});
  if(!(await checkDeveloperSsh(tv.host)).reachable){
   return send(res,200,{stage:'network',detail:'Port 9922 did not respond. Keep the TV awake, check its IP in My TVs, and confirm the Developer Mode session is active.'});
  }
  try{await command('ares-device',['--system-info','--device',target.alias],15000);}
  catch{return send(res,200,{stage:'pairing',detail:'Port 9922 responded. Enable Key Server, retrieve the developer key again in App Hub & Setup, then retest.'});}
  return send(res,200,{stage:'connected',detail:'LG Developer Mode returned system information for '+tv.name+'.'});
 });
 route('POST','/api/launcher/pair-developer',async(req,res)=>{
  const {tvId,passphrase,...extra}=await body(req);
  if(typeof tvId!=='string'||typeof passphrase!=='string'||!/^[A-Za-z0-9]{6}$/.test(passphrase)||Object.keys(extra).length){
   return send(res,400,{error:'Enter the six-character passphrase displayed in the TV’s Developer Mode app.'});
  }
  return send(res,200,await guarded(async()=>{
   const tv=await findTv(tvId);
   if(!tv)throw Error('Select a registered TV.');
   if(!(await checkDeveloperSsh(tv.host)).reachable)throw Error('Port 9922 did not respond. Check the TV’s Developer Mode session and its saved IP.');
   const list=await command('ares-setup-device',['--list'],8000);
   const matches=developerAliasesForHost(list,tv.host);
   let alias=tv.developerAlias||matches[0];
   if((tv.developerAlias&&!matches.includes(tv.developerAlias))||(!tv.developerAlias&&matches.length>1)){
    throw Error('Open My TVs and select the developer connection that matches this TV.');
   }
   if(!alias){
    const used=list.split(/\r?\n/).map(line=>line.trim().split(/\s+/)[0]);
    alias=suggestDeveloperAlias(tv.name,used);
    await command('ares-setup-device',['--add',alias,'--info',JSON.stringify({host:tv.host,port:'9922',username:'prisoner'})],8000);
   }
   const target=await resolveDeveloperTarget(tv.id);
   if(target.alias!==alias||target.tv.host!==tv.host)throw Error('The developer device changed. Review the connection in My TVs.');
   try{await command('ares-novacom',['--device',alias,'--getkey'],20000,{passphrase});}
   catch(error){
    if(error.code==='TASK_CANCELLED')throw error;
    throw Error('Could not retrieve the developer key. Turn on Key Server and check the TV passphrase.');
   }
   try{await command('ares-device',['--system-info','--device',alias],15000);}
   catch(error){
    if(error.code==='TASK_CANCELLED')throw error;
    throw Error('Developer key retrieved. The TV did not accept the connection. Check the passphrase and try again.');
   }
   return {paired:true,detail:'LG Developer Mode returned system information for '+tv.name+'.'};
  },'Pair LG Developer Mode'));
 });

 route('GET','/api/app-hub',async(req,res)=>{
  const names=['ares-install','ares-setup-device','ares-package','ares-device','ares-novacom'];
  // Each probe is an independent process; checking them together keeps the panel responsive.
  const results=await Promise.all(names.map(name=>command(name,['--version'],TOOL_CHECK_TIMEOUT).then(()=>true,()=>false)));
  const tools=Object.fromEntries(names.map((name,index)=>[name,results[index]]));
  let devices='';
  if(tools['ares-setup-device'])try{devices=(await command('ares-setup-device',['--list'],8000)).slice(0,3000);}catch{}
  return send(res,200,{tools,devices,packages:[...state.uploadIndex.values()].map(p=>p.info),guide:'https://webostv.developer.lge.com/develop/getting-started/developer-mode-app'});
 });
 route('GET','/api/capabilities',async(req,res)=>{
  const names=['ares-package','ares-install'];
  const results=await Promise.all(names.map(bin=>command(bin,['--version'],TOOL_CHECK_TIMEOUT).then(()=>true,()=>false)));
  const checks=Object.fromEntries(names.map((name,index)=>[name,results[index]]));
  return send(res,200,{tools:checks,package:await latestLauncher(),launcherAppId:'com.afs.oledlauncher',safety:'No stock Home replacement or root modifications'});
 });

 route('POST','/api/ipk/inspect',async(req,res)=>{
  if(req.headers['content-type']!=='application/octet-stream')return send(res,415,{error:'Upload a .ipk file'});
  const filename=req.headers['x-file-name'];
  const data=await uploadBody(req);const info=inspectIpk(data,filename);
  const destination=join(appPackageDir,info.sha256+'.ipk');
  await writeFile(destination,data,{flag:'w',mode:0o600});
  state.uploadIndex.set(info.sha256,{info,path:destination});
  return send(res,200,{package:info,notice:'Package inspected locally. No installation occurred.'});
 });
 route('POST','/api/ipk/install',async(req,res)=>{
  const b=await body(req);const pkg=checkedUpload(b.sha256);
  // Aliases and hosts must not be passed as user-controlled installation targets.
  if('alias' in b||'host' in b)return send(res,400,{error:'Installation target is managed by My TVs. Do not supply an alias or IP.'});
  if(typeof b.tvId!=='string'||!(await findTv(b.tvId)))return send(res,400,{error:'Select a registered TV in My TVs first.'});
  if(b.confirm!==`INSTALL:${pkg.info.appId}:${b.tvId}`)return send(res,400,{error:'Confirm the app and the selected TV before installing.'});
  if(pkg.info.hasInstallScripts)return send(res,400,{error:'This package contains install scripts. Installation is blocked.'});
  return send(res,200,await guarded(async()=>{
   const target=await resolveDeveloperTarget(b.tvId);
   const actual=await readFile(pkg.path);const digest=createHash('sha256').update(actual).digest('hex');
   if(digest!==b.sha256)throw Error('Package changed since inspection');
   const output=await command('ares-install',['-d',target.alias,pkg.path],120000);
   return {installed:true,appId:pkg.info.appId,tv:target.tv.name,alias:target.alias,output:output.slice(-1500),note:'Check the installed app on the TV. Developer Mode sessions may expire.'};
  }));
 });
}
