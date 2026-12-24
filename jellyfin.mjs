import {lookup} from 'node:dns/promises';
import {isIP} from 'node:net';
import {isPrivateIPv4} from './tv-network.mjs';

const VALID_IDS=/^[a-zA-Z0-9-]{1,80}$/;
export function validateJellyfinUrl(value){
  let u;try{u=new URL(String(value||''));}catch{throw Error('Enter your Jellyfin server URL, such as http://192.168.4.20:8096');}
  if(!['http:','https:'].includes(u.protocol)||u.username||u.password||u.search||u.hash||u.pathname!=='/')throw Error('Use a plain Jellyfin server URL without a password, path, or query');
  if(!u.port)u.port=u.protocol==='https:'?'443':'8096';
  const port=Number(u.port||(u.protocol==='https:'?443:80));
  if(!Number.isInteger(port)||port<1||port>65535)throw Error('Invalid Jellyfin port');
  return u;
}
function allowedAddress(ip){return ip==='::1'||ip==='127.0.0.1'||(isIP(ip)===4&&isPrivateIPv4(ip));}
export async function assertLocalServer(u){
  const host=u.hostname.replace(/^\[|\]$/g,'');
  if(isIP(host)){if(!allowedAddress(host))throw Error('Connect only to a server on your home/private network');return;}
  const addresses=await lookup(host,{all:true});
  if(!addresses.length||addresses.some(a=>!allowedAddress(a.address)))throw Error('Jellyfin hostname must resolve only to private-network addresses');
}
export async function jellyfinRequest(config,path,{binary=false,timeout=8500}={}){
  const u=validateJellyfinUrl(config.url);await assertLocalServer(u);
  if(typeof path!=='string'||!path.startsWith('/')||path.startsWith('//'))throw Error('Invalid Jellyfin path');
  const target=new URL(path.slice(1),u);if(target.origin!==u.origin)throw Error('Invalid Jellyfin path');
  // Jellyfin's modern MediaBrowser Authorization format also works where legacy
  // X-Emby-Token is rejected (for example some newer Jellyfin releases).
  // Never place the token in URLs, logs, or client-side launcher assets.
  const token=String(config.apiKey||'').trim();
  if(!token||/[\r\n\"]/.test(token))throw Error('Invalid Jellyfin API key');
  const auth='MediaBrowser Client=\"OSphere\", Device=\"OSphere Mac\", DeviceId=\"osphere-local\", Version=\"1.7.1\", Token=\"'+token+'\"';
  const response=await fetch(target,{method:'GET',headers:{'Authorization':auth,'Accept':binary?'image/*':'application/json'},redirect:'error',signal:AbortSignal.timeout(timeout)});
  if(!response.ok)throw Error('Jellyfin request failed ('+response.status+'). Check your server, key, and permissions.');
  if(binary){const type=response.headers.get('content-type')||'';if(!/^image\/(jpeg|png|webp)(;|$)/i.test(type))throw Error('Jellyfin did not return a supported image');const len=Number(response.headers.get('content-length')||0);if(len>5e6)throw Error('Artwork exceeds 5 MB');const ab=await response.arrayBuffer();if(ab.byteLength>5e6)throw Error('Artwork exceeds 5 MB');return {bytes:Buffer.from(ab),type:type.split(';')[0]};}
  const data=await response.text();if(data.length>2e6)throw Error('Jellyfin response too large');return JSON.parse(data);
}
export async function jellyfinUsers(config){
  try{const list=await jellyfinRequest(config,'/Users');if(Array.isArray(list))return list.filter(x=>VALID_IDS.test(x.Id)).map(x=>({id:x.Id,name:String(x.Name||'User').slice(0,80)}));}catch(e){if(!/\(401\)|\(403\)/.test(e.message))throw e;}
  const me=await jellyfinRequest(config,'/Users/Me');return [{id:me.Id,name:String(me.Name||'My profile')}];
}
export async function jellyfinItems(config,mode,userId){
 if(!VALID_IDS.test(String(userId)))throw Error('Select a Jellyfin user');
 const params='?Limit=12&Fields=Overview,BackdropImageTags,PrimaryImageAspectRatio&EnableImages=true&UserId='+encodeURIComponent(userId);
 if(mode==='resume'){
  try{const obj=await jellyfinRequest(config,'/Users/'+encodeURIComponent(userId)+'/Items/Resume?Limit=12&Recursive=true&Fields=Overview,BackdropImageTags');return Array.isArray(obj)?obj:(obj.Items||[]);}catch(e){
   if(!/\(404\)/.test(e.message))throw e;
   const obj=await jellyfinRequest(config,'/UserItems/Resume'+params);return Array.isArray(obj)?obj:(obj.Items||[]);
  }
 }
 const latest=await jellyfinRequest(config,'/Items/Latest'+params+'&GroupItems=false&IncludeItemTypes=Movie,Episode,Video');return Array.isArray(latest)?latest:(latest.Items||[]);
}
export function safeMedia(item){
 if(!item||!VALID_IDS.test(String(item.Id)))return null;
 const tags=item.ImageTags||{};
 const parentBackdrop=VALID_IDS.test(String(item.ParentBackdropItemId||''))&&item.ParentBackdropImageTags?.length;
 let imageType=null,imageId=item.Id;
 if(item.BackdropImageTags?.length)imageType='Backdrop';
 else if(tags.Thumb)imageType='Thumb';
 else if(tags.Primary&&(item.Type==='Episode'||item.PrimaryImageAspectRatio>=1.25))imageType='Primary';
 else if(parentBackdrop){imageType='Backdrop';imageId=item.ParentBackdropItemId;}
 else if(tags.Primary)imageType='Primary';
 return {id:item.Id,title:String(item.Name||'Untitled').slice(0,110),year:Number.isInteger(item.ProductionYear)?item.ProductionYear:null,type:String(item.Type||'').slice(0,40),overview:String(item.Overview||'').replace(/<[^>]*>/g,'').slice(0,240),imageType,imageId};
}
// A title can have no backdrop (common for TV episodes and home videos).
// Try JPEG variants in priority order, including the title poster as fallback.
// Returning the actual source type lets Home Studio describe what was published.
export async function fetchMediaImage(config,media){
 if(!media||!VALID_IDS.test(String(media.id||'')))return null;
 const requests=[];
 function add(id,kind){
   if(VALID_IDS.test(String(id||''))&&!requests.some(x=>x.id===id&&x.kind===kind))requests.push({id,kind});
 }
 if(['Backdrop','Thumb','Primary'].includes(media.imageType))add(media.imageId||media.id,media.imageType);
 add(media.id,'Backdrop');
 add(media.id,'Primary');
 // Jellyfin can return PNG/WebP even when asked for Jpg. The Mac-side sync
 // will validate/convert bytes before claiming the snapshot contains JPEG.
 for(const item of requests){
  try{
   const img=await jellyfinRequest(config,'/Items/'+encodeURIComponent(item.id)+'/Images/'+item.kind+'?maxWidth=2560&quality=82&format=Jpg',{binary:true,timeout:9000});
   if(img&&img.bytes.length)return {...img,imageType:item.kind};
  }catch(e){
   // A single missing image must not fail an otherwise successful sync.
   // Authentication and connectivity were already checked by media requests.
  }
 }
 return null;
}
