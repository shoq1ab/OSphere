/** Single source of truth for preview and installed-launcher media metadata. */
import {cp,rm} from 'node:fs/promises';

export function isAppOnly(layout){return layout?.theme?.startsWith('osphere-minimal')===true;}
export function publicHero(layout,jf){
 if(!layout||isAppOnly(layout)||layout.profiles?.enabled||!['resume','latest'].includes(layout.jellyfinHero)||!jf||jf.mode!==layout.jellyfinHero||!jf.media)return null;
 return {mode:layout.jellyfinHero,title:jf.media.title,overview:jf.media.overview,
  year:jf.media.year,hasArtwork:!!jf.hasArtwork,imageType:jf.media.imageType||null,
  artworkSource:jf.artworkSource||null,source:'Jellyfin · '+(jf.userName||'Library')};
}
export function publicJellyfinConfig(cfg){
 return cfg?.url?{serverUrl:cfg.url}:null;
}
export const homeChooserPermission='org.webosbrew.homechooser.applications';
export function publicAppInventory(scan){
 if(!scan?.appInventoryAvailable&&!scan?.inputInventoryAvailable)return null;
 const unique=new Map();
 for(const {id,title,lptype} of scan.appInventoryAvailable?scan.apps:[]){
  if(!/^[a-zA-Z0-9._-]{2,110}$/.test(id)||id==='com.afs.oledlauncher'||lptype==='bookmark'||unique.has(id))continue;
  unique.set(id,{id,title:title.trim().slice(0,84)||id});
 }
 return {scannedAt:scan.scannedAt,apps:scan.appInventoryAvailable?[...unique.values()]:null,
  ...(scan.inputInventoryAvailable?{inputs:scan.inputs}:{})};
}
export function scriptAssignment(name,content){
 if(!/^[a-zA-Z][a-zA-Z0-9_]*$/.test(name))throw Error('Invalid JavaScript assignment');
 // Prevent user-controlled titles from injecting script tags into local scripts.
 return 'window.'+name+'='+JSON.stringify(content).replaceAll('<','\\u003c')+';';
}
export async function resetLauncherStage(source,destination){
 // Never overlay a new build on top of an old one. Stale artwork could leak
 // across TV profiles or misrepresent the content published to the TV.
 await rm(destination,{recursive:true,force:true});
 await cp(source,destination,{recursive:true,force:true});
}

/** Local browser preview uses per-TV asset URLs, regardless of CSS quote style. */
export function rewritePreviewCss(css,tvId){
  const id=encodeURIComponent(tvId);
  return String(css).replace(/url\(\s*([\"']?)(media-hero\.jpg|ambient-wave\.jpg|minimal-(?:ember|liquid|white|obsidian|spatial)\.jpg|cinematic-fallback\.jpg|modern-(?:osphere-tv|minimal|glass|neon|family)\.jpg|kids-(?:playroom-pop|space-explorer|bright)\.jpg|minimal-clock\.woff|wallpaper\.jpg)\1\s*\)/g,
    (_match,_quote,name)=>'url("/tv-runtime/'+name+'?tvId='+id+'")');
}
