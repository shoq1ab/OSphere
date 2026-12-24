/** Design Home: per-TV wallpaper, custom app icons and the saved launcher layout. */
import {readFile} from 'node:fs/promises';
import {makePinVerifier} from '../../household-pin.mjs';
import {APP_ICON_REQUEST_LIMIT,readAppIcon,saveAppIcon} from '../../launcher-icons.mjs';
import {validateLayout} from '../../layout-schema.mjs';
import {atomicWrite} from '../fs-util.mjs';
import {send,sendStatic,body,findTv,iconsDir,wallpaperPath,layoutPath,loadLayout,layoutRevision,state} from '../context.mjs';

const JPEG_DATA_URL=/^data:image\/jpeg;base64,[a-zA-Z0-9+/=]+$/;

export default function register(route){
 route('GET','/api/launcher-wallpaper',async(req,res,url)=>{
  const tv=await findTv(url.searchParams.get('tvId'));
  if(!tv)return send(res,404,{error:'Select a registered TV'});
  try{
   const jpg=await readFile(wallpaperPath(tv.id));
   res.writeHead(200,{'content-type':'image/jpeg','cache-control':'no-store','x-content-type-options':'nosniff'});
   return res.end(jpg);
  }catch(e){if(e.code==='ENOENT')return send(res,404,{error:'No wallpaper uploaded'});throw e;}
 });
 route('POST','/api/launcher-wallpaper',async(req,res)=>{
  const b=await body(req,1900000),tv=await findTv(b.tvId);
  if(!tv)return send(res,404,{error:'Select a registered TV'});
  if(typeof b.data!=='string'||!JPEG_DATA_URL.test(b.data))return send(res,400,{error:'Please upload a JPEG image'});
  const bytes=Buffer.from(b.data.split(',')[1],'base64');
  if(bytes.length<100||bytes.length>1200000||bytes[0]!==255||bytes[1]!==216||bytes[bytes.length-2]!==255||bytes[bytes.length-1]!==217)return send(res,400,{error:'Unsupported or too-large JPEG (maximum 1.2 MB)'});
  await atomicWrite(wallpaperPath(tv.id),bytes);state.lastLauncherBuild=null;
  return send(res,200,{uploaded:true,tv:tv.name,bytes:bytes.length});
 });

 route('GET','/api/launcher-app-icon',async(req,res,url)=>{
  const tv=await findTv(url.searchParams.get('tvId'));
  if(!tv)return send(res,404,{error:'Select a registered TV'});
  const png=await readAppIcon(iconsDir,tv.id,url.searchParams.get('icon'));
  if(!png)return send(res,404,{error:'Icon unavailable'});
  return sendStatic(req,res,png,'image/png');
 });
 route('POST','/api/launcher-app-icon',async(req,res)=>{
  const upload=await body(req,APP_ICON_REQUEST_LIMIT);
  const tv=await findTv(upload.tvId);
  if(!tv)return send(res,404,{error:'Select a registered TV'});
  return send(res,200,{icon:await saveAppIcon(iconsDir,tv.id,upload.pixels)});
 });

 route('GET','/api/launcher-layout',async(req,res,url)=>{
  const tv=await findTv(url.searchParams.get('tvId'));
  if(!tv)return send(res,404,{error:'Choose a TV first'});
  const layout=await loadLayout(tv.id);
  return send(res,200,{tv:{id:tv.id,name:tv.name},layout,layoutRevision:layoutRevision(layout)});
 });
 route('PUT','/api/launcher-layout',async(req,res)=>{
  const b=await body(req,24000);const tv=await findTv(b.tvId);
  if(!tv)return send(res,404,{error:'Choose a registered TV'});
  if(!b.layout||typeof b.layout!=='object'||Array.isArray(b.layout))return send(res,400,{error:'Send the complete design to save'});
  if(b.profilePin!==undefined){
   if(b.layout.profiles?.enabled!==true)throw Error('Enable profiles before setting an Adult PIN');
   b.layout.profiles.pinVerifier=await makePinVerifier(b.profilePin);
  }
  const layout=validateLayout(b.layout);
  const refs=[...new Set(layout.tiles.flatMap(tile=>tile.icon?[tile.icon]:[]))];
  if(refs.length){
   const current=await loadLayout(tv.id);
   const savedIcons=new Set(current.tiles.map(tile=>tile.icon));
   for(const icon of refs){
    if(!savedIcons.has(icon)&&!await readAppIcon(iconsDir,tv.id,icon))throw Error('A shortcut icon is unavailable for this TV. Upload it again or restore the default.');
   }
  }
  await atomicWrite(layoutPath(tv.id),JSON.stringify(layout,null,2));
  state.lastLauncherBuild=null;
  return send(res,200,{saved:true,tv:tv.name,layout,layoutRevision:layoutRevision(layout)});
 });
}
