/** Registered TVs, network discovery and live reachability. */
import {randomUUID} from 'node:crypto';
import {checkConnection,isPrivateIPv4} from '../../tv-network.mjs';
import {discoverTvs} from '../../discovery.mjs';
import {validAlias} from '../../developer-targets.mjs';
import {send,body,tvs,updateTvs,cleanName,suggestedAliasForTv,reportHistoryByHost,state} from '../context.mjs';

export default function register(route){
 route('POST','/api/discover',async(req,res)=>{
  if(state.discoveryBusy)return send(res,409,{error:'A network discovery is already in progress'});
  state.discoveryBusy=true;
  try{
   const result=await discoverTvs();
   const saved=await tvs();
   result.devices=result.devices.map(d=>({...d,registered:saved.some(t=>t.host===d.host)}));
   return send(res,200,result);
  }finally{state.discoveryBusy=false;}
 });

 route('GET','/api/tvs',async(req,res)=>{
  const list=await tvs();
  const byHost=await reportHistoryByHost(list.map(tv=>tv.host));
  return send(res,200,{tvs:list.map(tv=>({...tv,suggestedDeveloperAlias:suggestedAliasForTv(tv,list),latestReport:byHost.get(tv.host)[0]?.filename||null}))});
 });
 route('POST','/api/tvs',async(req,res)=>{
  const b=await body(req);if(!isPrivateIPv4(b.host))return send(res,400,{error:'Enter a valid private IPv4 TV address'});
  const name=cleanName(b.name);
  const item=await updateTvs((list,{skipSave})=>{
   if(list.some(t=>t.host===b.host)){skipSave();return null;}
   const entry={id:randomUUID(),name,host:b.host,addedAt:new Date().toISOString()};
   list.push(entry);return entry;
  });
  if(!item)return send(res,409,{error:'This TV IP is already registered. Edit its name instead.'});
  return send(res,201,{tv:item});
 });
 route('PATCH',{prefix:'/api/tvs/'},async(req,res,url,id)=>{
  const b=await body(req);
  if(!Object.hasOwn(b,'name')&&!Object.hasOwn(b,'developerAlias'))return send(res,400,{error:'No changes supplied'});
  const name=Object.hasOwn(b,'name')?cleanName(b.name):undefined;
  if(Object.hasOwn(b,'developerAlias')&&b.developerAlias!==''&&!validAlias(b.developerAlias)){
   return send(res,400,{error:'Connection name can only contain letters, numbers, - and _ (1–40 characters).'});
  }
  const tv=await updateTvs((list,{skipSave})=>{
   const entry=list.find(t=>t.id===id);if(!entry){skipSave();return null;}
   if(name!==undefined)entry.name=name;
   if(Object.hasOwn(b,'developerAlias')){if(b.developerAlias)entry.developerAlias=b.developerAlias;else delete entry.developerAlias;}
   return entry;
  });
  if(!tv)return send(res,404,{error:'TV not found'});
  return send(res,200,{tv});
 });
 route('DELETE',{prefix:'/api/tvs/'},async(req,res,url,id)=>{
  const b=await body(req);
  if(b.confirm!=='REMOVE_FROM_DASHBOARD')return send(res,400,{error:'Explicit removal confirmation required'});
  const removed=await updateTvs((list,{skipSave})=>{
   const index=list.findIndex(t=>t.id===id);
   if(index<0){skipSave();return false;}
   list.splice(index,1);return true;
  });
  if(!removed)return send(res,404,{error:'TV not found'});
  return send(res,200,{removed:true,reportsPreserved:true,notice:'Only the saved dashboard device entry was removed. No TV or audit data changed.'});
 });

 route('GET','/api/status',async(req,res,url)=>{
  const tvHost=url.searchParams.get('host');
  if(!isPrivateIPv4(tvHost))return send(res,400,{error:'Enter a valid private IPv4 TV address'});
  return send(res,200,await checkConnection(tvHost));
 });
 route('POST','/api/status-all',async(req,res)=>{
  const list=await tvs();
  if(list.length>24)return send(res,400,{error:'Maximum 24 registered devices'});
  const statuses=await Promise.all(list.map(async({id,host})=>{
   try{return {id,...await checkConnection(host)};}catch(e){return {id,host,reachable:false,error:e.message,checkedAt:new Date().toISOString()};}
  }));
  return send(res,200,{statuses,checkedAt:new Date().toISOString()});
 });
}
