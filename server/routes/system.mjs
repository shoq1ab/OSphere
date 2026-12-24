/** Task status/cancel, backup export/import and the App Hub catalog. */
import {writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {randomUUID} from 'node:crypto';
import {isPrivateIPv4} from '../../tv-network.mjs';
import {cleanOptimizationState} from '../../optimization.mjs';
import {taskSnapshot,cancelTask} from '../../task-control.mjs';
import {normalizeHdmiInputs} from '../../report-summary.mjs';
import {send,body,tvs,updateTvs,reports,report,reportDir,optimizationData,saveOptimization,cleanName} from '../context.mjs';

const catalog=[
 {name:'Moonfin for Smart TVs',platform:'webOS',status:'Candidate for CX/C9',url:'https://github.com/Moonfin-Client/Smart-TV',notes:'Download the webOS .ipk from official project Releases; test playback and remote navigation.'},
 {name:'Official Jellyfin webOS',platform:'webOS',status:'Already on CX',url:'https://github.com/jellyfin/jellyfin-webos',notes:'Keep installed until an alternative is working.'},
 {name:'Wholphin',platform:'Android TV',status:'Not installable directly',url:'https://github.com/bcanfield/wholphin',notes:'APK requires Android TV/Google TV/Fire TV hardware.'},
 {name:'Tailscale',platform:'Linux / routed network',status:'Root generally required on TV',url:'https://tailscale.com/',notes:'Prefer Tailscale on Jellyfin server and routing/DNS solution; do not flash or root just for this.'},
];

function validBackupDevice(tv){return tv&&typeof tv==='object'&&isPrivateIPv4(tv.host)&&typeof tv.name==='string';}
function validBackupReport(item){return item&&typeof item==='object'&&isPrivateIPv4(item.host)&&Array.isArray(item.apps)&&item.apps.length<=500&&typeof item.scannedAt==='string'&&item.scannedAt.length<=50;}

export default function register(route){
 route('GET','/api/task',(req,res)=>send(res,200,taskSnapshot()));
 route('POST','/api/task/cancel',async(req,res)=>{
  const request=await body(req);
  if(typeof request.id!=='string'||request.confirm!=='CANCEL_TASK')return send(res,400,{error:'Confirm the current task before cancellation'});
  const result=cancelTask(request.id);
  return send(res,result.accepted?202:409,result.accepted?result.status:{error:result.error,status:result.status});
 });

 route('GET','/api/backup',async(req,res)=>{
  const devices=await tvs();const reportData=[];const profiles={};
  for(const name of (await reports()).slice(0,80)){
   try{const info=await report(name);reportData.push({host:info.host,scannedAt:info.scannedAt,model:info.model,webos:info.webos,firmware:info.firmware,apps:info.apps,inputs:info.inputs,inputInventoryAvailable:info.inputInventoryAvailable});}catch{}
  }
  for(const tv of devices){profiles[tv.id]=(await optimizationData(tv.id)).checks||{};}
  return send(res,200,{format:'oled-optimizer-backup',version:1,exportedAt:new Date().toISOString(),devices,profiles,reports:reportData,pairingKeysIncluded:false});
 });
 route('POST','/api/backup',async(req,res)=>{
  const backup=await body(req,4000000);
  if(backup.format!=='oled-optimizer-backup'||backup.version!==1||!Array.isArray(backup.devices)||!Array.isArray(backup.reports)||backup.devices.length>24||backup.reports.length>80)throw Error('Invalid or unsupported backup');
  // Validate all records before making any writes.
  for(const tv of backup.devices){if(!validBackupDevice(tv))throw Error('Invalid TV in backup');cleanName(tv.name);}
  for(const item of backup.reports){if(!validBackupReport(item))throw Error('Invalid report in backup');}
  const profiles=backup.profiles&&typeof backup.profiles==='object'&&!Array.isArray(backup.profiles)?backup.profiles:{};
  const idMap=new Map();
  const added=await updateTvs((existing,{skipSave})=>{
   let count=0;
   for(const tv of backup.devices){
    let saved=existing.find(x=>x.host===tv.host);
    if(!saved){saved={id:randomUUID(),host:tv.host,name:cleanName(tv.name),addedAt:new Date().toISOString()};existing.push(saved);count++;}
    idMap.set(tv.id,saved.id);
   }
   if(!count)skipSave();
   return count;
  });
  let imported=0;
  for(const tv of backup.devices){
   const mapped=idMap.get(tv.id),checks=Object.hasOwn(profiles,tv.id)?profiles[tv.id]:null;
   if(!mapped||!checks||typeof checks!=='object')continue;
   const data=await optimizationData(mapped);data.checks??={};
   for(const [id,entry] of Object.entries(checks)){try{const valid=cleanOptimizationState({checkId:id,status:entry?.status,notes:entry?.notes||''});if(!data.checks[id])data.checks[id]={...valid,updatedAt:new Date().toISOString()};}catch{}}
   await saveOptimization(mapped,data);
  }
  const knownReports=new Set();
  for(const name of await reports())try{const previous=await report(name);knownReports.add(JSON.stringify([previous.host,previous.scannedAt,previous.apps]));}catch{}
  for(const item of backup.reports){
   const fingerprint=JSON.stringify([item.host,item.scannedAt,item.apps]);
   if(knownReports.has(fingerprint))continue;
   const hdmi=item.inputInventoryAvailable===true&&Array.isArray(item.inputs)?
    normalizeHdmiInputs(item.inputs.slice(0,99).map(input=>({id:input?.id,label:input?.name,connected:input?.connected}))):null;
   const safe={host:item.host,scannedAt:item.scannedAt,readOnly:true,results:{system:{modelName:String(item.model||'Unknown').slice(0,80)},firmware:{product_name:String(item.webos||'Unknown').slice(0,80),deviceVersion:String(item.firmware||'Unknown').slice(0,40)},apps:{launchPoints:item.apps.filter(a=>a&&typeof a.id==='string').map(a=>({id:a.id.slice(0,160),title:String(a.title||'').slice(0,160),removable:a.removable===true,systemApp:a.systemApp===true}))},inputs:hdmi?{devices:hdmi.map(({id,name,connected})=>({id,label:name,connected}))}:{unavailable:true}}};
   const filename=`audit-${item.host}-${Date.now()}-${randomUUID().slice(0,8)}.json`;
   await writeFile(join(reportDir,filename),JSON.stringify(safe),{flag:'wx',mode:0o600});imported++;knownReports.add(fingerprint);
  }
  return send(res,200,{added,imported,message:'Backup imported. Existing TVs and reports were preserved. TV pairing may be required again.'});
 });

 route('GET','/api/catalog',(req,res)=>send(res,200,{catalog}));
}
