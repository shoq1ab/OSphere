/* Read-only computer checks shared by `npm run doctor` and the setup wizard.
 * Never connects to a TV and never reads credentials. */
import {spawn} from 'node:child_process';
import {access,mkdir,writeFile,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {randomUUID} from 'node:crypto';
import {webosInvocation} from './webos-cli.mjs';
import {localInterfaces} from './discovery.mjs';

export const MIN_NODE='20.19.0';
export const REQUIRED_TOOLS=[
 ['ares-package','Builds the OSphere Home app file'],
 ['ares-install','Installs the app on your TV'],
 ['ares-setup-device','Remembers your TV’s Developer Mode connection'],
 ['ares-novacom','Pairs with the TV using its passphrase'],
 ['ares-device','Confirms the TV answers after pairing'],
];
export const LAUNCHER_ASSETS=['launcher/index.html','launcher/app.js','launcher/style.css','launcher/ui2.css','launcher/direct-jellyfin.js','launcher/appinfo.json'];

export function atLeastVersion(actual,minimum){
 const a=String(actual).split('.').map(Number),b=String(minimum).split('.').map(Number);
 for(let i=0;i<3;i++){if((a[i]||0)!==(b[i]||0))return (a[i]||0)>(b[i]||0);}
 return true;
}

// A missing tool fails at once, so this only limits slow ones. The first launch on a
// slow computer, or under Rosetta, can take far longer than usual.
export const TOOL_CHECK_TIMEOUT=60000;

/** Resolve true when `tool --version` exits 0 within the timeout. */
export function toolAvailable(tool,root,{timeout=TOOL_CHECK_TIMEOUT}={}){
 return new Promise(resolve=>{
  const {program,args,embeddedNode}=webosInvocation(tool,['--version'],root);
  const env=embeddedNode?{...process.env,ELECTRON_RUN_AS_NODE:'1'}:process.env;
  let child;
  try{child=spawn(program,args,{cwd:root,stdio:'ignore',windowsHide:true,shell:false,env});}
  catch{return resolve(false);}
  const timer=setTimeout(()=>{child.kill();resolve(false);},timeout);
  child.on('error',()=>{clearTimeout(timer);resolve(false);});
  child.on('close',code=>{clearTimeout(timer);resolve(code===0);});
 });
}

async function writable(dir){
 const probe=join(dir,'.osphere-write-check-'+randomUUID());
 try{await mkdir(dir,{recursive:true});await writeFile(probe,'ok');await rm(probe,{force:true});return true;}
 catch{return false;}
}

const installCli=platform=>(platform==='win32'?'npm.cmd':'npm')+' install -g @webos-tools/cli';

/**
 * Run every computer check. Dependencies are injectable for tests.
 * Returns {ready, checks:[{id,label,ok,detail,fix,required}]}.
 */
export async function runDoctorChecks({
 root,dataRoot=root,platform=process.platform,nodeVersion=process.versions.node,
 hasTool=tool=>toolAvailable(tool,root),interfaces=localInterfaces,
 exists=async path=>{try{await access(path);return true;}catch{return false;}},
 canWrite=writable,
}={}){
 const checks=[];
 const nodeOk=atLeastVersion(nodeVersion,MIN_NODE);
 checks.push({id:'node',label:'Node.js '+MIN_NODE+' or newer',ok:nodeOk,required:true,
  detail:'This computer has Node.js '+nodeVersion+'.',
  fix:nodeOk?null:'Install the current LTS version of Node.js from nodejs.org, then restart OSphere.'});
 const toolResults=await Promise.all(REQUIRED_TOOLS.map(([tool])=>Promise.resolve(hasTool(tool)).catch(()=>false)));
 const missing=REQUIRED_TOOLS.filter((_,i)=>!toolResults[i]).map(([tool])=>tool);
 REQUIRED_TOOLS.forEach(([tool,purpose],i)=>checks.push({id:'tool:'+tool,label:'LG tool '+tool,ok:toolResults[i],required:true,
  detail:purpose+'.',
  fix:toolResults[i]?null:'Run '+installCli(platform)+' in a new terminal, close it, reopen it, then restart OSphere.'}));
 let lan=[];
 try{lan=await interfaces();}catch{lan=[];}
 checks.push({id:'network',label:'Connected to a home network',ok:lan.length>0,required:false,
  detail:lan.length?'Found '+lan.map(entry=>entry.name).join(', ')+'.':'No Wi-Fi or Ethernet connection on a home network was found.',
  fix:lan.length?null:'Connect this computer to the same Wi-Fi or router as the TV and turn off VPN apps.'});
 const missingAssets=[];
 for(const name of LAUNCHER_ASSETS)if(!(await exists(join(root,name))))missingAssets.push(name);
 checks.push({id:'launcher',label:'OSphere Home files present',ok:!missingAssets.length,required:true,
  detail:missingAssets.length?'Missing: '+missingAssets.join(', ')+'.':'All launcher files are in place.',
  fix:missingAssets.length?'Download the OSphere release again and copy it to a new folder.':null});
 const dataOk=await canWrite(dataRoot);
 checks.push({id:'data',label:'Can save settings',ok:dataOk,required:true,
  detail:dataOk?'OSphere can save TVs and builds on this computer.':'OSphere can’t write to its data folder.',
  fix:dataOk?null:'Move the OSphere folder somewhere you own, such as Documents, and start it again.'});
 const ready=checks.every(check=>check.ok||!check.required);
 return {ready,missingTools:missing,installCommand:installCli(platform),checks,checkedAt:new Date().toISOString()};
}
