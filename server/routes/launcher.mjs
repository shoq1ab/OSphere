/** Build, download, install and verify the OSphere Home IPK for one TV. */
import {readFile,writeFile,mkdir,cp,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {randomUUID,createHash} from 'node:crypto';
import {verifyLauncherIpk} from '../../ipk.mjs';
import {throwIfCancelled} from '../../task-control.mjs';
import {isAppOnly,publicHero,publicJellyfinConfig,publicAppInventory,homeChooserPermission,scriptAssignment,resetLauncherStage} from '../../launcher-build.mjs';
import {readAppIcon} from '../../launcher-icons.mjs';
import {youtubeAppId} from '../../layout-schema.mjs';
import {send,body,findTv,iconsDir,launcherDir,launcherStage,distDir,launcherVersion,loadLayout,layoutRevision,latestScanForHost,
 jellyfinConfig,jellyfinArtworkPath,command,guarded,latestLauncher,launcherPackageName,reviewedLauncher,resolveDeveloperTarget,verifyLauncherOnTv,state} from '../context.mjs';

function verifyKidsApprovals(layout,scan){
 const approved=layout.profiles.entries.some(profile=>profile.type==='kids')?layout.profiles.kidsAppIds:[];
 if(!approved.length)return;
 const apps=scan?.appInventoryAvailable?scan.apps:[];
 for(const id of approved){
  const app=apps.find(candidate=>candidate.id===id&&candidate.lptype!=='bookmark');
  const youtube=id.toLowerCase().replace(/[^a-z0-9]/g,'').includes('youtube');
  const standardYouTube=id===youtubeAppId&&layout.profiles.allowYouTube===true;
  const verifiedTitle=standardYouTube?'youtube':'youtube kids';
  if(!app||(app.systemApp&&!standardYouTube)||(youtube&&app.title.trim().toLowerCase()!==verifiedTitle)){
   throw Error('Kids app is not verified in the latest TV scan: '+id+'. Scan this TV or remove that approval.');
  }
 }
}

async function buildLauncher(tv,requestedRevision){
 state.lastLauncherBuild=null;
 const layout=await loadLayout(tv.id);
 const revision=layoutRevision(layout);
 if(requestedRevision!==undefined&&requestedRevision!==revision){
  throw Error('The saved design changed. Reload Design Home and build again.');
 }
 const scan=await latestScanForHost(tv.host);
 const inventory=publicAppInventory(scan);
 if(layout.profiles){
  verifyKidsApprovals(layout,scan);
  // Changing the PIN verifier or approvals invalidates Adult handoff grants.
  const {enabled,kidsAppIds,pinVerifier}=layout.profiles;
  const accessPolicy={enabled,kidsAppIds,pinVerifier};
  layout.profiles.deviceScope=createHash('sha256').update(tv.id+JSON.stringify(accessPolicy)).digest('hex');
  if(layout.profiles.kidsJellyfin){
   layout.profiles.kidsJellyfinScope=createHash('sha256').update('kids-jellyfin:'+tv.id).digest('hex');
  }
 }
 layout.favoriteScope=createHash('sha256').update('favorites:'+tv.id).digest('hex');

 await resetLauncherStage(launcherDir,launcherStage);
 const manifest=JSON.parse(await readFile(join(launcherStage,'appinfo.json'),'utf8'));
 manifest.title='OSphere Home';manifest.version=launcherVersion;
 const liveHomeChooserApps=layout.liveHomeChooserApps===true;
 manifest.requiredPermissions=liveHomeChooserApps?[homeChooserPermission]:[];
 await writeFile(join(launcherStage,'appinfo.json'),JSON.stringify(manifest,null,2));
 const customIcons=new Map();
 for(const tile of layout.tiles){
  if(!tile.icon)continue;
  const png=await readAppIcon(iconsDir,tv.id,tile.icon);
  if(!png){delete tile.icon;continue;}
  // Keep entry names below the tar header's 100-byte name field.
  const filename=tile.icon.slice(0,32)+'.png';
  const existing=customIcons.get(filename);
  if(existing&&!existing.equals(png))throw Error('Two custom icons have the same package name');
  customIcons.set(filename,png);
 }
 if(customIcons.size){
  const target=join(launcherStage,'custom-app-icons');
  await mkdir(target,{recursive:true});
  for(const [filename,png] of customIcons)await writeFile(join(target,filename),png);
 }
 // An assignment loaded as a local script avoids arbitrary HTML injection.
 const layoutScript=scriptAssignment('OSPHERE_LAYOUT',layout);
 await writeFile(join(launcherStage,'layout.js'),layoutScript);
 const inventoryScript=scriptAssignment('OSPHERE_APP_INVENTORY',inventory);
 await writeFile(join(launcherStage,'app-inventory.js'),inventoryScript);

 const jf=isAppOnly(layout)?null:await jellyfinConfig(tv.id);
 const hero=publicHero(layout,jf);
 await writeFile(join(launcherStage,'media.js'),scriptAssignment('OSPHERE_MEDIA',hero));
 await writeFile(join(launcherStage,'jellyfin-config.js'),scriptAssignment('OSPHERE_DIRECT',publicJellyfinConfig(jf)));
 if(hero?.hasArtwork){
  try{await cp(jellyfinArtworkPath(tv.id),join(launcherStage,'media-hero.jpg'));}
  catch{throw Error('Jellyfin artwork cache is missing. Refresh media before building the TV launcher.');}
  // Refuse to publish a stale or mixed-TV image/configuration.
  const stagedArt=await readFile(join(launcherStage,'media-hero.jpg'));
  const cachedArt=await readFile(jellyfinArtworkPath(tv.id));
  if(!stagedArt.equals(cachedArt))throw Error('Featured artwork did not match this TV’s cache. Refresh media and rebuild.');
 }
 // Remove the exact target package before building so a failed CLI run
 // cannot be mistaken for the previous successful package.
 await rm(join(distDir,launcherPackageName()),{force:true});
 // Keep generated configuration bytes intact for the archive check.
 const log=await command('ares-package',['--no-minify','-o',distDir,launcherStage],90000);
 const pkg=await latestLauncher();if(!pkg)throw Error('No launcher IPK was produced');
 // Validate the final archive before offering it for download or installation.
 const verified=verifyLauncherIpk(await readFile(join(distDir,pkg)),{
  version:launcherVersion,layoutScript,inventoryScript,customIcons,requireHomeCategory:true,expectedPermissions:manifest.requiredPermissions,
  artwork:hero?.hasArtwork?await readFile(jellyfinArtworkPath(tv.id)):null
 });
 if(layoutRevision(await loadLayout(tv.id))!==revision)throw Error('The saved design changed while building. Build it again before installing.');
 throwIfCancelled();
 const buildId=randomUUID(),profilesEnabled=layout.profiles?.enabled===true;
 state.lastLauncherBuild={id:buildId,tvId:tv.id,package:pkg,layoutRevision:revision,sha256:verified.sha256,profilesEnabled};
 return {built:true,tvId:tv.id,tv:tv.name,package:pkg,buildId,layoutRevision:revision,profilesEnabled,
  liveHomeChooserApps,inventoryCount:inventory?.apps?.length??null,verified,log:log.slice(-900)};
}

export default function register(route){
 route('POST','/api/build-launcher',async(req,res)=>{
  const b=await body(req);const tv=await findTv(b.tvId);
  if(!tv)return send(res,404,{error:'Choose a TV before building'});
  return send(res,200,await guarded(()=>buildLauncher(tv,b.layoutRevision)));
 });
 route('GET','/api/build-launcher/download',async(req,res,url)=>{
  const tvId=url.searchParams.get('tvId'),buildId=url.searchParams.get('buildId');
  if(!(await findTv(tvId)))return send(res,404,{error:'Choose a registered TV first.'});
  const build=await reviewedLauncher(tvId,buildId);
  res.writeHead(200,{
   'content-type':'application/octet-stream',
   'content-disposition':'attachment; filename="'+build.package+'"',
   'content-length':build.bytes.length,
   'cache-control':'no-store',
   'x-content-type-options':'nosniff'
  });
  return res.end(build.bytes);
 });
 route('POST','/api/install-launcher',async(req,res)=>{
  const b=await body(req);
  if('alias' in b||'host' in b||typeof b.tvId!=='string')return send(res,400,{error:'Choose a saved TV; developer target is managed by My TVs.'});
  if(b.confirm!==`INSTALL_OLED_LAUNCHER:${b.tvId}`)return send(res,400,{error:'Explicit TV-specific confirmation required'});
  return send(res,200,await guarded(async()=>{
   if(!(await findTv(b.tvId)))throw Error('Selected TV is not registered. Open My TVs to choose a TV.');
   await reviewedLauncher(b.tvId,b.buildId);
   const target=await resolveDeveloperTarget(b.tvId);
   const build=await reviewedLauncher(b.tvId,b.buildId);
   const output=await command('ares-install',['-d',target.alias,join(distDir,build.package)],90000);
   const verification=await verifyLauncherOnTv(target);
   return {installed:true,tv:target.tv.name,alias:target.alias,package:build.package,profilesEnabled:build.profilesEnabled,output:output.slice(-1200),verification};
  }));
 });
 route('POST','/api/launcher/check-installed',async(req,res)=>{
  const b=await body(req);
  if(typeof b.tvId!=='string'||Object.keys(b).length!==1)return send(res,400,{error:'Select a registered TV.'});
  return send(res,200,await guarded(async()=>{
   const target=await resolveDeveloperTarget(b.tvId);
   return verifyLauncherOnTv(target);
  },'Check OSphere Home on the selected TV'));
 });
}
