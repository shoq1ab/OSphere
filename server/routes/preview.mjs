/** Live TV preview: serves the real launcher files with a saved TV's design. */
import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {isAppOnly,publicHero,publicJellyfinConfig,publicAppInventory,scriptAssignment,rewritePreviewCss} from '../../launcher-build.mjs';
import {send,sendStatic,findTv,launcherDir,loadLayout,latestScanForHost,jellyfinConfig,jellyfinArtworkPath,wallpaperPath} from '../context.mjs';

const SCRIPT_HEADERS={'content-type':'text/javascript; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff'};
const PREVIEW_CSS=new Set(['style.css','ui2.css','ui3.css','cinematic-fidelity.css','modern-shell.css','osphere-tv.css','profiles.css','osphere-minimal.css']);

// Launcher files the preview may read. Anything else is 404.
function previewAsset(path){
 return path==='icon.png'||path==='minimal-clock.woff'||/^reference-(adult|kids)\.jpg$/.test(path)||path==='reference-themes.css'||path==='app-icons.js'||path==='kids-shelf.js'||/^app-icons\/[a-z0-9-]+\.png$/.test(path)||path==='favorites.js'||path==='app-library.css'||path==='app-library.js'||path==='style.css'||path==='ui2.css'||path==='ui3.css'||path==='cinematic-fidelity.css'||path==='final-polish.css'||path==='tv-safe.css'||path==='modern-shell.css'||path==='modern-shell.js'||/^modern-(cinematic|minimal|glass|neon|retro|family|luxe)\.jpg$/.test(path)||/^icon-surface-(minimal|cinematic|family|neon)\.jpg$/.test(path)||/^preview-(cinematic|minimal|glass|neon|retro|family|luxe)\.jpg$/.test(path)||path==='app.js'||path==='appearance.js'||path==='direct-jellyfin.js'||path==='profiles.css'||path==='easy-read.css'||['profiles.js','tv-launch.js','sjcl.js','profile-pin.js','provider-clients.js','media-sources.js','jellyfin-formats.js','jellyfin-controls.js','jellyfin-player.js','jellyfin-player.css','jellyfin-library.js','jellyfin-library.css','media-runtime.js','theme-runtime.js','osphere-minimal.css'].includes(path)||path==='ambient-wave.jpg'||path==='osphere-tv.css'||path==='modern-osphere-tv.jpg'||/^minimal-(ember|liquid|white|obsidian|spatial)\.jpg$/.test(path)||/^kids-(playroom-pop|space-explorer|bright)\.jpg$/.test(path)||path==='cinematic-fallback.jpg'||/^icons\/(jellyfin|youtube|youtube-tv|netflix|prime|prime-tv|apple|disney|hdmi|home|spotify|moonfin|generic)\.svg$/.test(path);
}
function assetType(path){
 return path.endsWith('.css')?'text/css':path.endsWith('.js')?'text/javascript':path.endsWith('.jpg')?'image/jpeg':path.endsWith('.png')?'image/png':path.endsWith('.woff')?'font/woff':'image/svg+xml';
}

export default function register(route){
 // 1.8 preview: serve the real launcher files, not an approximate desktop mockup.
 route('GET','/tv-preview',async(req,res,url)=>{
  const tv=await findTv(url.searchParams.get('tvId'));
  if(!tv)return send(res,404,{error:'Select and save a TV design first'});
  const raw=await readFile(join(launcherDir,'index.html'),'utf8');
  const prefix='/tv-runtime/';
  const embedded=url.searchParams.get('embed')==='1';
  const previewKids=embedded&&url.searchParams.get('kids')==='1';
  const previewDesign=embedded&&!previewKids&&url.searchParams.get('design')==='1';
  const html=raw.replace('<head>','<head><base href="/tv-runtime/">')
   .replace(/href="([a-z0-9-]+\.css)"/g,(_,name)=>'href="'+prefix+name+'?tvId='+encodeURIComponent(tv.id)+'"')
   .replace('src="layout.js"','src="'+prefix+'layout.js?tvId='+encodeURIComponent(tv.id)+'"')
   .replace('src="app-inventory.js"','src="'+prefix+'app-inventory.js?tvId='+encodeURIComponent(tv.id)+'"')
   .replace('src="media.js"','src="'+prefix+'media.js?tvId='+encodeURIComponent(tv.id)+'"')
   .replace('src="jellyfin-config.js"','src="'+prefix+'jellyfin-config.js?tvId='+encodeURIComponent(tv.id)+'"')
   .replace('<script src="theme-runtime.js">',(embedded?'<script>try{var preview=window.parent.OSphereHomeStudio;var draft=preview&&preview.previewLayout(new URLSearchParams(location.search).get("tvId"));if(draft){window.OSPHERE_LAYOUT=draft;if(window.OSPHERE_MEDIA&&draft.jellyfinHero!==window.OSPHERE_MEDIA.mode)window.OSPHERE_MEDIA=null;}}catch(e){}</script>':'')+'<script src="theme-runtime.js">')
   .replace(/src="(sjcl|profile-pin|tv-launch|profiles|favorites|app-library|app-icons|kids-shelf|provider-clients|media-sources|jellyfin-formats|jellyfin-controls|jellyfin-player|jellyfin-library|media-runtime|theme-runtime)\.js"/g,(_,name)=>'src="'+prefix+name+'.js?tvId='+encodeURIComponent(tv.id)+'"')
   .replace('src="app.js"','src="'+prefix+'app.js?tvId='+encodeURIComponent(tv.id)+'"')
   .replace('src="direct-jellyfin.js"','src="'+prefix+'direct-jellyfin.js?tvId='+encodeURIComponent(tv.id)+'"').replace('src="appearance.js"','src="'+prefix+'appearance.js?tvId='+encodeURIComponent(tv.id)+'"').replace('src="modern-shell.js"','src="'+prefix+'modern-shell.js?tvId='+encodeURIComponent(tv.id)+'"')
   .replace('window.onerror=function(m)','window.OSPHERE_PREVIEW=true;window.OSPHERE_EMBEDDED_PREVIEW='+embedded+';window.OSPHERE_PREVIEW_KIDS='+previewKids+';window.OSPHERE_PREVIEW_DESIGN='+previewDesign+';window.onerror=function(m)');
  res.writeHead(200,{'content-type':'text/html; charset=utf-8','content-security-policy':"frame-ancestors 'self'",'cache-control':'no-store','x-content-type-options':'nosniff'});
  return res.end(html);
 });

 route('GET',{prefix:'/tv-runtime/'},async(req,res,url,path)=>{
  let ref;
  try{ref=new URL(req.headers.referer||'http://localhost/tv-preview','http://localhost');}
  catch{ref=new URL('http://localhost/tv-preview');}
  const tv=await findTv(url.searchParams.get('tvId')||ref.searchParams.get('tvId'));
  if(!tv)return send(res,404,{error:'Unknown TV'});
  if(path==='layout.js')return res.writeHead(200,SCRIPT_HEADERS).end(scriptAssignment('OSPHERE_LAYOUT',await loadLayout(tv.id)));
  if(path==='app-inventory.js'){
   const inventory=publicAppInventory(await latestScanForHost(tv.host));
   return res.writeHead(200,SCRIPT_HEADERS).end(scriptAssignment('OSPHERE_APP_INVENTORY',inventory));
  }
  if(path==='media.js'){
   const layout=await loadLayout(tv.id),jf=isAppOnly(layout)?null:await jellyfinConfig(tv.id);
   return res.writeHead(200,SCRIPT_HEADERS).end(scriptAssignment('OSPHERE_MEDIA',publicHero(layout,jf)));
  }
  if(path==='jellyfin-config.js'){
   const cfg=isAppOnly(await loadLayout(tv.id))?null:await jellyfinConfig(tv.id);
   return res.writeHead(200,SCRIPT_HEADERS).end(scriptAssignment('OSPHERE_DIRECT',publicJellyfinConfig(cfg)));
  }
  if(path==='media-hero.jpg'||path==='wallpaper.jpg'){
   try{
    const data=await readFile(path==='media-hero.jpg'?jellyfinArtworkPath(tv.id):wallpaperPath(tv.id));
    res.writeHead(200,{'content-type':'image/jpeg','cache-control':'no-store','x-content-type-options':'nosniff'});
    return res.end(data);
   }catch{return send(res,404,{error:'Artwork unavailable'});}
  }
  if(previewAsset(path)){
   let data=await readFile(join(launcherDir,path));
   if(PREVIEW_CSS.has(path))data=Buffer.from(rewritePreviewCss(data.toString(),tv.id));
   return sendStatic(req,res,data,assetType(path));
  }
  return send(res,404,{error:'Not found'});
 });
}
