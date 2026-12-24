/** Local Control's administrator Jellyfin connection (featured-title artwork for builds). */
import {readFile,rm} from 'node:fs/promises';
import {validateJellyfinUrl,assertLocalServer,jellyfinUsers} from '../../jellyfin.mjs';
import {send,body,findTv,jellyfinConfig,saveJellyfinConfig,jellyfinPublic,jellyfinArtworkPath,jellyfinPath,syncJellyfin} from '../context.mjs';

/** Resolve the registered TV from the query (GET) or JSON body (POST). */
async function jellyfinRequest(req,url){
 const reqBody=req.method==='GET'?{}:await body(req,8192);
 const id=url.searchParams.get('tvId')||reqBody.tvId;
 const tv=await findTv(id);if(!tv)throw Error('Choose a registered TV first');
 return {id:tv.id,reqBody,cfg:await jellyfinConfig(tv.id)};
}

export default function register(route){
 route('GET','/api/jellyfin/status',async(req,res,url)=>{
  const {cfg}=await jellyfinRequest(req,url);
  return send(res,200,jellyfinPublic(cfg));
 });
 route('GET','/api/jellyfin/art',async(req,res,url)=>{
  const {id,cfg}=await jellyfinRequest(req,url);
  if(!cfg?.hasArtwork)return send(res,404,{error:'No Jellyfin artwork cached'});
  const data=await readFile(jellyfinArtworkPath(id));
  res.writeHead(200,{'content-type':'image/jpeg','cache-control':'no-store','x-content-type-options':'nosniff'});
  return res.end(data);
 });
 route('POST','/api/jellyfin/connect',async(req,res,url)=>{
  const {id,reqBody}=await jellyfinRequest(req,url);
  const u=validateJellyfinUrl(reqBody.url);await assertLocalServer(u);
  if(typeof reqBody.apiKey!=='string'||reqBody.apiKey.length<8||reqBody.apiKey.length>512||/\s/.test(reqBody.apiKey))throw Error('Paste a valid Jellyfin API key');
  const next={url:u.href,apiKey:reqBody.apiKey,users:[],userId:null,userName:null,media:null,hasArtwork:false};
  next.users=await jellyfinUsers(next);if(next.users.length===1){next.userId=next.users[0].id;next.userName=next.users[0].name;}
  await saveJellyfinConfig(id,next);return send(res,200,jellyfinPublic(next));
 });
 route('POST','/api/jellyfin/user',async(req,res,url)=>{
  const {id,reqBody,cfg}=await jellyfinRequest(req,url);
  if(!cfg?.url)throw Error('Connect Jellyfin first');
  const user=(Array.isArray(cfg.users)?cfg.users:[]).find(x=>x.id===reqBody.userId);
  if(!user)throw Error('Select a Jellyfin profile from the list');
  cfg.userId=user.id;cfg.userName=user.name;cfg.media=null;cfg.hasArtwork=false;cfg.mode=null;
  await saveJellyfinConfig(id,cfg);return send(res,200,jellyfinPublic(cfg));
 });
 route('POST','/api/jellyfin/sync',async(req,res,url)=>{
  const {id,reqBody,cfg}=await jellyfinRequest(req,url);
  if(!cfg?.url||!cfg.userId)throw Error('Connect Jellyfin and choose a user profile');
  if(!['resume','latest'].includes(reqBody.mode))throw Error('Select Continue Watching or Recently Added');
  let next;
  try{next=await syncJellyfin(id,cfg,reqBody.mode);}
  catch(error){
   // Keep the last good title and artwork, and record why this refresh failed.
   await saveJellyfinConfig(id,{...cfg,syncError:String(error.message).slice(0,300)});
   throw error;
  }
  await saveJellyfinConfig(id,next);return send(res,200,jellyfinPublic(next));
 });
 route('POST','/api/jellyfin/disconnect',async(req,res,url)=>{
  const {id}=await jellyfinRequest(req,url);
  await rm(jellyfinPath(id),{force:true});await rm(jellyfinArtworkPath(id),{force:true});
  return send(res,200,{connected:false});
 });
}
