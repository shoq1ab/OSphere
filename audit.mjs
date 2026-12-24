import LGTV from 'lgtv2';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { isPrivateIPv4 } from './tv-network.mjs';

const host=process.argv[2];
if(!isPrivateIPv4(host)) {console.error('Usage: npm run audit -- 192.168.1.50 (private IPv4 only)');process.exit(1);}
await mkdir('reports',{recursive:true});
const tv=new LGTV({host,keyFile:join(process.cwd(),`reports/.pair-${host}.json`),reconnect:false,timeout:12000});
const endpoints={system:'ssap://system/getSystemInfo',firmware:'ssap://com.webos.service.update/getCurrentSWInformation',apps:'ssap://com.webos.applicationManager/listLaunchPoints',foreground:'ssap://com.webos.applicationManager/getForegroundAppInfo',inputs:'ssap://tv/getExternalInputList'};
const request=(uri,ms=7000)=>new Promise((ok,fail)=>{
  let settled=false;
  const timer=setTimeout(()=>{if(!settled){settled=true;fail(Error('Request timed out'));}},ms);
  try{tv.request(uri,(error,value)=>{if(settled)return;settled=true;clearTimeout(timer);error?fail(error):ok(value);});}
  catch(error){clearTimeout(timer);if(!settled){settled=true;fail(error);}}
});
let completed=false;
const finish=(code)=>{if(completed)return;completed=true;clearTimeout(deadline);try{tv.disconnect();}catch{}process.exitCode=code;setTimeout(()=>process.exit(code),150).unref();};
const deadline=setTimeout(()=>{console.error('Audit timed out: TV may be asleep or awaiting pairing approval.');finish(2);},54000);
tv.on('prompt',()=>console.log('Approve the connection request on the TV screen.'));
tv.on('error',error=>{console.error('TV connection:',error.message);});
tv.on('connect',async()=>{
 if(completed)return;
 console.log(`Connected to ${host}. Collecting read-only data.`);
 const results={};
 for(const [name,uri] of Object.entries(endpoints)){
   if(completed)return;
   try{results[name]=await request(uri);}catch(error){results[name]={unavailable:true,reason:error.message};}
 }
 if(completed)return;
 if(!results.system?.returnValue && !results.firmware?.returnValue && !results.apps?.returnValue){console.error('TV connected but did not return usable system, firmware or app data.');return finish(2);}
 // Save only fields that the dashboard needs; avoid persistently storing device IDs or signed icon URLs.
 const safeResults={
  system:{modelName:results.system?.modelName||results.system?.model_name||'Unknown',...(results.system?.unavailable?{unavailable:true}:{})},
  firmware:{product_name:results.firmware?.product_name||'Unknown',major_ver:results.firmware?.major_ver||'',minor_ver:results.firmware?.minor_ver||'',...(results.firmware?.unavailable?{unavailable:true}:{})},
  apps:results.apps?.unavailable?{unavailable:true}:{launchPoints:(results.apps?.launchPoints||[]).map(a=>({id:a.id,title:a.title,systemApp:a.systemApp===true,removable:a.removable===true,...(a.lptype==='bookmark'?{lptype:'bookmark'}:{})}))},
  foreground:results.foreground?.unavailable?{unavailable:true}:{appId:results.foreground?.appId||null},
  inputs:Array.isArray(results.inputs?.devices)?
   {devices:results.inputs.devices.filter(Boolean).map(i=>({id:i.id,label:i.label,connected:typeof i.connected==='boolean'?i.connected:null}))}:
   {unavailable:true}
 };
 const file=`audit-${host}-${Date.now()}.json`;
 await writeFile(join('reports',file),JSON.stringify({host,scannedAt:new Date().toISOString(),readOnly:true,results:safeResults},null,2),{mode:0o600});
 console.log(`REPORT_FILE=${file}`);
 console.log(`Read-only audit saved (${safeResults.apps.launchPoints?.length??'unknown'} visible apps).`);
 finish(0);
});
