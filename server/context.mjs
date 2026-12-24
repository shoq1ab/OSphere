/**
 * Shared state and helpers for Local Control route modules.
 * Paths, the TV registry, saved reports, layouts, Jellyfin configuration and
 * the LG CLI runner live here so each route file stays small.
 */
import {spawn} from 'node:child_process';
import {readFile,readdir,mkdir,writeFile,rm} from 'node:fs/promises';
import {basename,join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {randomUUID,createHash} from 'node:crypto';
import {runAuditProcess} from '../tv-network.mjs';
import {jellyfinItems,safeMedia,fetchMediaImage} from '../jellyfin.mjs';
import {currentSignal,throwIfCancelled,runTask} from '../task-control.mjs';
import {defaultTiles,validateLayout} from '../layout-schema.mjs';
import {suggestDeveloperAlias,developerAliasesForHost,installedApp} from '../developer-targets.mjs';
import {summarizeReport} from '../report-summary.mjs';
import {readJsonBody} from '../http-boundary.mjs';
import {webosInvocation,webosSetupMessage} from '../webos-cli.mjs';
import {explainError} from '../friendly-errors.mjs';
import {atomicWrite,createSerialQueue} from './fs-util.mjs';

export const root=resolve(fileURLToPath(new URL('..',import.meta.url)));
export const dataRoot=resolve(process.env.OSPHERE_DATA_DIR||root);
export const desktopSession=process.env.OSPHERE_DESKTOP_SESSION;
export const packageVersion=JSON.parse(await readFile(join(root,'package.json'),'utf8')).version;
export const launcherVersion=JSON.parse(await readFile(join(root,'launcher','appinfo.json'),'utf8')).version;
export const reportDir=join(dataRoot,'reports');
export const planDir=join(dataRoot,'plans');
export const distDir=join(dataRoot,'dist');
export const launcherDir=join(root,'launcher');
export const tvRegistryPath=join(dataRoot,'tvs.json');
export const optimizationDir=join(dataRoot,'optimization-data');
export const appPackageDir=join(dataRoot,'app-packages');
export const layoutsDir=join(dataRoot,'launcher-layouts');
export const wallpaperDir=join(dataRoot,'launcher-wallpapers');
export const iconsDir=join(dataRoot,'launcher-app-icons');
export const launcherStage=join(dataRoot,'launcher-staging');
export const jellyfinDir=join(dataRoot,'jellyfin-private');
for(const dir of [jellyfinDir,layoutsDir,wallpaperDir,appPackageDir,optimizationDir,reportDir,planDir,distDir])await mkdir(dir,{recursive:true});

/** Mutable process state shared by routes. */
export const state={
 lastLauncherBuild:null,
 validatedRepair:new Map(),
 uploadIndex:new Map(),
 discoveryBusy:false,
 batchJob:null,
 auditBusy:false,
};

// ---------------------------------------------------------------- responses
export const JSON_HEADERS={'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff'};
export function send(res,status,data){
 // Errors carry a plain-language explanation and next steps when one is known.
 if(status>=400&&typeof data?.error==='string'&&!data.help){const help=explainError(data.error);if(help)data={...data,help};}
 res.writeHead(status,JSON_HEADERS);res.end(JSON.stringify(data));
}
export function sendStatic(req,res,data,type){
 const etag='"'+createHash('sha256').update(data).digest('base64url')+'"';
 const headers={'cache-control':'private, no-cache','etag':etag,'x-content-type-options':'nosniff'};
 if(req.headers['if-none-match']===etag)return res.writeHead(304,headers).end();
 return res.writeHead(200,{...headers,'content-type':type}).end(data);
}
export function sendBytes(res,data,type,cache='no-store'){
 res.writeHead(200,{'content-type':type,'cache-control':cache,'x-content-type-options':'nosniff'});
 return res.end(data);
}
export const body=readJsonBody;
/** An Error that the HTTP layer reports with a specific status. */
export function httpError(status,message,code){return Object.assign(Error(message),{status,...(code?{code}:{})});}

// ---------------------------------------------------------------- identifiers
const TV_ID=/^[0-9a-f-]{36}$/i;
export function assertTvId(tvId,message='Invalid TV'){if(typeof tvId!=='string'||!TV_ID.test(tvId))throw Error(message);return tvId;}

// ---------------------------------------------------------------- reports
export function validReportName(name){return typeof name==='string'&&/^audit-[a-zA-Z0-9.\-]+\.json$/.test(name)&&basename(name)===name;}
export async function reports(){return (await readdir(reportDir)).filter(validReportName).sort().reverse();}
export async function report(name){if(!validReportName(name))throw Error('Invalid report name');return summarizeReport(JSON.parse(await readFile(join(reportDir,name),'utf8')));}
export async function reportHistoryByHost(hosts){
 const byHost=new Map(hosts.map(host=>[host,[]]));
 if(!byHost.size)return byHost;
 for(const name of await reports()){
  try{
   const info=await report(name),matches=byHost.get(info.host);
   if(matches)matches.push({filename:name,scannedAt:info.scannedAt,model:info.model,firmware:info.firmware,appCount:info.apps.length});
  }catch{}
 }
 for(const matches of byHost.values())matches.sort((a,b)=>String(b.scannedAt||'').localeCompare(String(a.scannedAt||'')));
 return byHost;
}
export async function recentReportsForHost(tvHost,limit=20){
 return (await reportHistoryByHost([tvHost])).get(tvHost).slice(0,limit);
}
export async function findLatestReportForHost(tvHost){
 const history=await recentReportsForHost(tvHost,1);
 return history[0]?.filename||null;
}
export async function latestScanForHost(host){
 const filename=await findLatestReportForHost(host);
 return filename?report(filename):null;
}
export async function performAudit(tvHost){
 const result=await runAuditProcess(tvHost,root,65000,currentSignal(),dataRoot);
 throwIfCancelled();
 const match=result.output.match(/REPORT_FILE=(audit-[a-zA-Z0-9.\-]+\.json)/);
 if(!match)throw Error('Audit did not report a saved file');
 return {filename:match[1],summary:await report(match[1])};
}

// ---------------------------------------------------------------- TV registry
function validRegistryEntry(entry){return entry&&typeof entry==='object'&&typeof entry.id==='string'&&typeof entry.host==='string';}
export async function tvs(){
 try{const value=JSON.parse(await readFile(tvRegistryPath,'utf8'));return Array.isArray(value)?value.filter(validRegistryEntry):[];}
 catch(e){if(e.code==='ENOENT')return [];throw e;}
}
export async function findTv(id){return typeof id==='string'?(await tvs()).find(tv=>tv.id===id)||null:null;}
export async function saveTvs(list){await atomicWrite(tvRegistryPath,JSON.stringify(list,null,2));}
const registryQueue=createSerialQueue();
/**
 * Read, change and save the registry as one step. Concurrent edits (renaming
 * one TV while another is added) otherwise overwrite each other.
 * The mutator returns the response value; return `false` from `save` to skip writing.
 */
export function updateTvs(mutator){
 return registryQueue(async()=>{
  const list=await tvs();
  let save=true;
  const result=await mutator(list,{skipSave(){save=false;}});
  if(save)await saveTvs(list);
  return result;
 });
}
export function cleanName(value){
 if(typeof value!=='string'||value.trim().length<1||value.trim().length>48||/[\x00-\x1f]/.test(value))throw Error('Enter a TV name (1–48 characters)');
 return value.trim();
}
export function suggestedAliasForTv(tv,list){
 const reserved=list.filter(other=>other.id!==tv.id).flatMap(other=>[other.developerAlias,suggestDeveloperAlias(other.name)]).filter(Boolean);
 return suggestDeveloperAlias(tv.name,reserved);
}

// ---------------------------------------------------------------- optimization checklist
export function optimizationPath(tvId){assertTvId(tvId,'Invalid TV id');return join(optimizationDir,`${tvId}.json`);}
export async function optimizationData(tvId){
 try{const data=JSON.parse(await readFile(optimizationPath(tvId),'utf8'));return data&&typeof data==='object'&&!Array.isArray(data)?data:{checks:{}};}
 catch(e){if(e.code==='ENOENT')return {checks:{}};throw e;}
}
export async function saveOptimization(tvId,data){await atomicWrite(optimizationPath(tvId),JSON.stringify(data,null,2));}

// ---------------------------------------------------------------- LG CLI
export function command(tool,args,timeout=45000,{passphrase,maxOutput=8000}={}){
 const signal=currentSignal();throwIfCancelled(signal);
 return new Promise((resolveCommand,reject)=>{
  let output='',settled=false,killer=null;
  const launch=webosInvocation(tool,args,root);
  const env=launch.embeddedNode?{...process.env,ELECTRON_RUN_AS_NODE:'1'}:process.env;
  const child=spawn(launch.program,launch.args,{cwd:dataRoot,stdio:[passphrase?'pipe':'ignore','pipe','pipe'],shell:false,windowsHide:true,env});
  const cleanup=()=>{clearTimeout(timer);if(killer)clearTimeout(killer);signal?.removeEventListener('abort',onAbort);};
  const finish=(error,value)=>{if(settled)return;settled=true;cleanup();error?reject(error):resolveCommand(value);};
  const stop=()=>{if(child.exitCode===null){child.kill('SIGTERM');killer=setTimeout(()=>{if(child.exitCode===null)child.kill('SIGKILL');},1500);killer.unref?.();}};
  const onAbort=()=>{stop();};
  let timedOut=false;
  const timer=setTimeout(()=>{timedOut=true;stop();},timeout);
  signal?.addEventListener('abort',onAbort,{once:true});
  child.stdin?.on('error',()=>{});
  let sentPassphrase=false;
  for(const stream of [child.stdout,child.stderr])stream.on('data',chunk=>{
   output=(output+chunk.toString()).slice(-maxOutput);
   if(passphrase&&!sentPassphrase&&output.includes('input passphrase:')){
    sentPassphrase=true;
    child.stdin.end(passphrase+'\n');
   }
  });
  child.on('error',error=>finish(error.code==='ENOENT'?Error(webosSetupMessage(tool),{cause:error}):error));
  child.on('close',code=>signal?.aborted?finish(Object.assign(Error('Operation cancelled by user'),{code:'TASK_CANCELLED'})):timedOut?finish(Error('Command timed out')):code===0?finish(null,passphrase?'':output):finish(Error(passphrase?'Could not retrieve the developer key.':`${tool} exited with ${code}: ${output.slice(-1600)}`)));
  if(signal?.aborted)onAbort();
 });
}
export async function guarded(fn,label='Package or launcher action'){return runTask('package',label,async()=>fn());}
export async function verifyLauncherOnTv(target){
 const limit=256*1024;
 const result={tv:target.tv.name,expectedVersion:launcherVersion,version:null};
 let list;
 try{
  list=await command('ares-install',['-d',target.alias,'--listfull'],15000,{maxOutput:limit});
 }catch(error){
  if(error.code==='TASK_CANCELLED')throw error;
  return {...result,state:'unavailable'};
 }
 const app=installedApp(list,'com.afs.oledlauncher');
 if(!app.found)return {...result,state:list.length>=limit?'unavailable':'absent'};
 return {...result,version:app.version,state:!app.version?'unreported':app.version===launcherVersion?'verified':'different'};
}
// Match a saved LG CLI developer connection to one registered TV.
// Never trust a browser-supplied alias or IP address during installation.
export async function resolveDeveloperTarget(tvId){
 const tv=await findTv(tvId);
 if(!tv)throw Error('Selected TV is not registered. Open My TVs to choose a TV.');
 let list;
 try{list=await command('ares-setup-device',['--list'],8000);}
 catch{throw Object.assign(Error('LG developer tools are unavailable. Follow App Hub setup first.'),{code:'DEVELOPER_TOOLS'});}
 const aliases=developerAliasesForHost(list,tv.host);
 const alias=tv.developerAlias
  ?(aliases.includes(tv.developerAlias)?tv.developerAlias:null)
  :(aliases.length===1?aliases[0]:null);
 if(!alias){
  if(aliases.length>1)throw Error('More than one developer connection matches this TV. Choose the correct connection in My TVs.');
  throw Error('No verified developer connection for this TV. Register it using the setup guide; confirm its IP in My TVs.');
 }
 return {tv,alias,aliases};
}

// ---------------------------------------------------------------- Jellyfin (Local Control side)
export function jellyfinPath(tvId){assertTvId(tvId);return join(jellyfinDir,tvId+'.json');}
export function jellyfinArtworkPath(tvId){assertTvId(tvId);return join(jellyfinDir,tvId+'-art.jpg');}
export async function jellyfinConfig(tvId){
 try{const cfg=JSON.parse(await readFile(jellyfinPath(tvId),'utf8'));return cfg&&typeof cfg==='object'&&!Array.isArray(cfg)?cfg:null;}
 catch(e){if(e.code==='ENOENT')return null;throw e;}
}
export async function saveJellyfinConfig(tvId,cfg){await atomicWrite(jellyfinPath(tvId),JSON.stringify(cfg,null,2));}
// A saved file without a server URL (older builds wrote {connected:false} on disconnect) is not a connection.
export function jellyfinPublic(cfg){return cfg?.url?{connected:true,url:cfg.url,userId:cfg.userId||null,userName:cfg.userName||null,users:cfg.users||[],lastSynced:cfg.lastSynced||null,media:cfg.media||null,mode:cfg.mode||null,hasArtwork:!!cfg.hasArtwork,artworkNote:cfg.artworkNote||null,artworkSource:cfg.artworkSource||null,error:cfg.syncError||null}:{connected:false};}
async function jpegFromJellyfinImage(img){
 if(!img||!img.bytes)return null;
 if(img.bytes.length>=3&&img.bytes[0]===255&&img.bytes[1]===216&&img.bytes[2]===255)return img.bytes;
 // macOS ships sips; use it to turn Jellyfin PNG/WebP art into a real JPEG.
 // Fail closed if the host cannot convert; a mislabeled .jpg causes invisible art on TVs.
 if(process.platform!=='darwin')return null;
 const source=join(jellyfinDir,'convert-'+randomUUID()+'.'+(img.type==='image/png'?'png':'webp'));
 const target=source+'.jpg';
 try{
  await writeFile(source,img.bytes,{mode:0o600});
  await new Promise((resolve,reject)=>{
   const proc=spawn('/usr/bin/sips',['-s','format','jpeg','-s','formatOptions','80','--out',target,source],{stdio:'ignore'});
   const timer=setTimeout(()=>{proc.kill('SIGKILL');reject(Error('Image conversion timed out'));},15000);
   proc.on('error',err=>{clearTimeout(timer);reject(err);});
   proc.on('close',code=>{clearTimeout(timer);code===0?resolve():reject(Error('Image conversion failed'));});
  });
  const bytes=await readFile(target);
  return bytes[0]===255&&bytes[1]===216&&bytes[2]===255?bytes:null;
 }catch{return null;}finally{await rm(source,{force:true});await rm(target,{force:true});}
}
export async function syncJellyfin(tvId,cfg,mode){
 if(mode==='off')return {...cfg,media:null,hasArtwork:false,artworkNote:null,artworkSource:null,syncError:null,lastSynced:new Date().toISOString()};
 const items=(await jellyfinItems(cfg,mode,cfg.userId)).map(safeMedia).filter(Boolean);
 // Keep the latest/most recently watched title unless the first has no artwork.
 // In that case, prefer an image-bearing item from the same allowed Jellyfin results.
 const media=items[0]||null;
 let hasArtwork=false,artworkSource=null,artworkRevision=null;
 if(media&&cfg.media?.id===media.id&&cfg.hasArtwork){
  try{await readFile(jellyfinArtworkPath(tvId));hasArtwork=true;artworkSource=cfg.artworkSource||media.imageType;artworkRevision=cfg.artworkRevision||media.id;}catch{}
 }
 if(media){
  const candidates=[media].concat(items.slice(1,4));
  if(!hasArtwork)for(const candidate of candidates){
   const img=await fetchMediaImage(cfg,candidate);
   const jpg=await jpegFromJellyfinImage(img);
   if(jpg){
    await atomicWrite(jellyfinArtworkPath(tvId),jpg);
    // If an alternate title had artwork, publish its matching metadata too.
    media.id=candidate.id;media.title=candidate.title;media.overview=candidate.overview;
    media.year=candidate.year;media.imageType=img.imageType;media.imageId=candidate.imageId;media.type=candidate.type;
    hasArtwork=true;artworkSource=img.imageType;artworkRevision=candidate.id+'-'+Date.now();break;
   }
  }
 }
 if(!hasArtwork)await rm(jellyfinArtworkPath(tvId),{force:true});
 const artworkNote=hasArtwork?('Ready: '+artworkSource+' artwork saved as JPEG for LG webOS'):
  (media?'No usable artwork returned by Jellyfin for the selected media. Original OSphere background will appear until media artwork is available.':'No media returned by Jellyfin for this category.');
 return {...cfg,media,mode,hasArtwork,artworkSource,artworkRevision,artworkNote,lastSynced:new Date().toISOString(),syncError:null};
}

// ---------------------------------------------------------------- launcher design
export function wallpaperPath(tvId){assertTvId(tvId);return join(wallpaperDir,tvId+'.jpg');}
export function layoutPath(tvId){assertTvId(tvId);return join(layoutsDir,tvId+'.json');}
export async function loadLayout(tvId){
 try{return validateLayout(JSON.parse(await readFile(layoutPath(tvId),'utf8')));}
 catch(e){if(e.code==='ENOENT')return {title:'Your TV, your way.',accent:'#65d9cd',background:'#0b1524',columns:4,theme:'cinematic',wallpaper:'aurora',showClock:true,tileStyle:'rounded',typography:'modern',elements:['hero','apps'],tiles:defaultTiles};throw e;}
}
export function layoutRevision(layout){return createHash('sha256').update(JSON.stringify(layout)).digest('hex');}
export function launcherPackageName(){return `com.afs.oledlauncher_${launcherVersion}_all.ipk`;}
export async function latestLauncher(){const name=launcherPackageName();return (await readdir(distDir)).includes(name)?name:null;}
export async function reviewedLauncher(tvId,buildId){
 const build=state.lastLauncherBuild;
 if(!build||build.tvId!==tvId||build.id!==buildId)throw Error('Build this TV’s current design, then review its package.');
 const layout=await loadLayout(tvId);
 if(layoutRevision(layout)!==build.layoutRevision)throw Error('The saved design changed. Build it again.');
 let bytes;
 try{bytes=await readFile(join(distDir,build.package));}
 catch(e){if(e.code!=='ENOENT')throw e;}
 if(state.lastLauncherBuild!==build||!bytes||createHash('sha256').update(bytes).digest('hex')!==build.sha256){
  throw Error('The launcher package changed. Build it again.');
 }
 return {...build,bytes};
}
