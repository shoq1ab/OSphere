/** Read-only TV audits, history, cleanup plans, the command center and Homebrew readiness. */
import {writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {randomUUID} from 'node:crypto';
import {checkHomebrewSsh,isPrivateIPv4} from '../../tv-network.mjs';
import {reviewOpportunities,diffReports,batchSummary} from '../../command-center.mjs';
import {CHECKS,cleanOptimizationState,completionSummary} from '../../optimization.mjs';
import {runTask,currentSignal,taskSnapshot} from '../../task-control.mjs';
import {send,body,tvs,findTv,reports,report,planDir,performAudit,reportHistoryByHost,recentReportsForHost,findLatestReportForHost,
 optimizationData,saveOptimization,command,guarded,resolveDeveloperTarget,state} from '../context.mjs';

const homebrewApps={
 channel:{id:'org.webosbrew.hbchannel',name:'Homebrew Channel'},
 chooser:{id:'org.webosbrew.homechooser',name:'Home Chooser'},
};

async function runBatch(job){
 try{
  // Cancel stops the active scan and skips all remaining TVs. No new scan starts after a cancel.
  for(const device of job.devices){
   if(currentSignal()?.aborted)break;
   device.state='running';device.startedAt=new Date().toISOString();
   try{const result=await performAudit(device.host);device.state='success';device.filename=result.filename;device.model=result.summary.model;device.appCount=result.summary.apps.length;}
   catch(e){device.state=currentSignal()?.aborted?'cancelled':'failed';device.error=String(e.message).slice(0,500);}
   device.finishedAt=new Date().toISOString();
  }
  if(currentSignal()?.aborted){
   for(const device of job.devices){if(device.state==='pending')device.state='skipped';}
   job.state='cancelled';
  }else job.state='finished';
  job.finishedAt=new Date().toISOString();
 }finally{state.auditBusy=false;}
}

export default function register(route){
 route('POST','/api/audit',async(req,res)=>{
  const b=await body(req);
  if(!isPrivateIPv4(b.host))return send(res,400,{error:'Enter a valid private IPv4 TV address'});
  if(state.auditBusy)return send(res,409,{error:'Batch audit already running. Use Cancel current task if it is stuck.'});
  return send(res,200,await runTask('audit','Scanning TV '+b.host,async()=>{
   const result=await performAudit(b.host);
   return {ok:true,...result,message:'New read-only audit saved. No settings or apps changed.'};
  }));
 });
 route('POST','/api/audit-all',async(req,res)=>{
  if(state.auditBusy||taskSnapshot().cancellable)return send(res,409,{error:'Another task is running. Use Cancel current task if it is stuck.'});
  const list=await tvs();
  if(!list.length)return send(res,400,{error:'Add at least one TV in Manage TVs first'});
  if(list.length>24)return send(res,400,{error:'Maximum 24 registered devices for batch audit'});
  state.auditBusy=true;
  const job=state.batchJob={id:randomUUID(),startedAt:new Date().toISOString(),state:'running',devices:list.map(({id,name,host})=>({id,name,host,state:'pending'}))};
  // Detached from the HTTP request but owned by the local dashboard process.
  void runTask('batch-audit','Scanning all registered TVs',()=>runBatch(job)).catch(e=>{
   if(job.state!=='cancelled')job.state=e.code==='TASK_CANCELLED'?'cancelled':'failed';
   job.error=e.message;job.finishedAt=new Date().toISOString();state.auditBusy=false;
  });
  return send(res,202,batchSummary(job));
 });
 route('GET','/api/audit-all',(req,res)=>state.batchJob?send(res,200,batchSummary(state.batchJob)):send(res,200,{state:'idle',devices:[],total:0,completed:0}));
 route('GET','/api/audit-history',async(req,res,url)=>{
  const tvHost=url.searchParams.get('host');
  if(!isPrivateIPv4(tvHost))return send(res,400,{error:'Invalid private IPv4 TV address'});
  const history=await recentReportsForHost(tvHost);
  let comparison=null;
  if(history.length>=2)comparison=diffReports(await report(history[1].filename),await report(history[0].filename));
  return send(res,200,{host:tvHost,history,comparison});
 });
 route('GET','/api/reports',async(req,res)=>send(res,200,{reports:await reports()}));
 route('GET','/api/report',async(req,res,url)=>send(res,200,await report(url.searchParams.get('name'))));
 route('POST','/api/plan',async(req,res)=>{
  const b=await body(req),name=b.report;
  const scan=await report(name);
  const ids=Array.isArray(b.ids)?[...new Set(b.ids)]:[];
  if(ids.length>100||ids.some(id=>typeof id!=='string'))return send(res,400,{error:'Invalid selected apps'});
  const selected=ids.map(id=>scan.apps.find(a=>a.id===id));
  if(selected.some(a=>!a||!a.removable||a.systemApp))return send(res,400,{error:'Selection contains system, non-removable, or unknown apps'});
  const plan={mode:'DRY_RUN_ONLY',createdAt:new Date().toISOString(),report:name,model:scan.model,firmware:scan.firmware,selected:selected.map(({id,title})=>({id,title})),instructions:'Review the list and uninstall manually using the TV Home edit interface. Re-run npm run audit afterward. No uninstall commands are implemented.'};
  const filename=`plan-${Date.now()}-${randomUUID().slice(0,8)}.json`;
  await writeFile(join(planDir,filename),JSON.stringify(plan,null,2),{mode:0o600,flag:'wx'});
  return send(res,200,{plan,filename});
 });

 route('GET','/api/command-center',async(req,res)=>{
  const list=await tvs();
  const byHost=await reportHistoryByHost(list.map(tv=>tv.host));
  const devices=await Promise.all(list.map(async tv=>{
   const history=byHost.get(tv.host).slice(0,2);
   const latest=history[0]?.filename||null;
   const scan=latest?await report(latest):null;
   return {id:tv.id,name:tv.name,host:tv.host,latestReport:latest,lastAudit:scan?.scannedAt||null,
    model:scan?.model||null,webos:scan?.webos||null,firmware:scan?.firmware||null,
    appCount:scan?.apps.length??null,opportunities:scan?reviewOpportunities(scan):null,
    historyCount:history.length,liveStatus:'not_checked'};
  }));
  return send(res,200,{devices,generatedAt:new Date().toISOString(),notice:'Live reachability is checked separately; saved audits are not live status.'});
 });

 route('GET','/api/optimization',async(req,res,url)=>{
  const tv=await findTv(url.searchParams.get('tvId'));
  if(!tv)return send(res,404,{error:'Select a registered TV first'});
  const data=await optimizationData(tv.id);const history=await recentReportsForHost(tv.host,2);
  const latest=history[0]?await report(history[0].filename):null;
  const previous=history[1]?await report(history[1].filename):null;
  return send(res,200,{tv:{id:tv.id,name:tv.name,host:tv.host},checks:CHECKS,entries:data.checks||{},summary:completionSummary(data.checks),latestReport:history[0]||null,opportunities:latest?reviewOpportunities(latest):null,comparison:previous?diffReports(previous,latest):null,notice:'Checklist state is user-reported. The remote audit cannot verify privacy toggles or measure CPU/memory performance.'});
 });
 route('PUT','/api/optimization',async(req,res)=>{
  const b=await body(req);const tv=await findTv(b.tvId);
  if(!tv)return send(res,404,{error:'TV not registered'});
  const update=cleanOptimizationState(b);const data=await optimizationData(tv.id);
  data.checks??={};data.checks[update.checkId]={status:update.status,notes:update.notes,updatedAt:new Date().toISOString()};
  await saveOptimization(tv.id,data);
  return send(res,200,{saved:true,summary:completionSummary(data.checks),entry:data.checks[update.checkId]});
 });

 route('GET','/api/homebrew-readiness',async(req,res,url)=>{
  const tv=await findTv(url.searchParams.get('tvId'));
  if(!tv)return send(res,404,{error:'Choose a registered TV first.'});
  const latest=await findLatestReportForHost(tv.host);
  const scan=latest?await report(latest):null;
  const apps=Object.fromEntries(Object.entries(homebrewApps).map(([key,app])=>[key,
   scan?.appInventoryAvailable?(scan.apps.some(entry=>entry.id===app.id)?'seen':'missing'):'unknown'
  ]));
  return send(res,200,{
   tv:{id:tv.id,name:tv.name},
   scan:scan?{model:scan.model,webos:scan.webos,firmware:scan.firmware,scannedAt:scan.scannedAt}:null,
   apps,
  });
 });
 route('POST','/api/homebrew/check-ssh',async(req,res)=>{
  const b=await body(req);
  if(typeof b.tvId!=='string'||Object.keys(b).some(key=>key!=='tvId')){
   return send(res,400,{error:'Choose a registered TV to check Homebrew SSH.'});
  }
  const tv=await findTv(b.tvId);
  if(!tv)return send(res,404,{error:'Choose a registered TV first.'});
  return send(res,200,await checkHomebrewSsh(tv.host));
 });
 route('POST','/api/homebrew/open',async(req,res)=>{
  const b=await body(req);
  if(typeof b.app!=='string'||!Object.hasOwn(homebrewApps,b.app)||'host' in b||'alias' in b){
   return send(res,400,{error:'Choose Homebrew Channel or Home Chooser on a registered TV.'});
  }
  const tv=await findTv(b.tvId);
  if(!tv)return send(res,404,{error:'Choose a registered TV first.'});
  const app=homebrewApps[b.app];
  return send(res,200,await guarded(async()=>{
   const latest=await findLatestReportForHost(tv.host);
   const scan=latest?await report(latest):null;
   if(!scan?.appInventoryAvailable||!scan.apps.some(entry=>entry.id===app.id)){
    throw Error(app.name+' was not seen in the latest app inventory for '+tv.name+'. Run an audit and try again.');
   }
   const target=await resolveDeveloperTarget(tv.id);
   if(target.tv.host!==tv.host)throw Error('The selected TV address changed. Run an audit and try again.');
   try{await command('ares-launch',['-d',target.alias,app.id],15000);}
   catch(error){
    if(error.code==='TASK_CANCELLED')throw error;
    throw Error('LG Developer Mode could not open '+app.name+'. Check the developer connection or open the app from LG Home.');
   }
   return {requested:true,tv:{id:tv.id,name:target.tv.name},app:app.name};
  },'Open '+app.name));
 });
}
