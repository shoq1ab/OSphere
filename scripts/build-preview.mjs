/** Generate an optional, offline sample from the canonical TV launcher assets.
 * No duplicated production runtime or saved Jellyfin credentials are checked in.
 */
import {cp, mkdir, readFile, rm, writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {dirname, join, resolve} from 'node:path';
import {THEMES} from '../layout-schema.mjs';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const SAMPLE_TILES=[
 {appId:'org.jellyfin.webos',label:'Jellyfin'},
 {appId:'youtube.leanback.v4',label:'YouTube'},
 {appId:'netflix',label:'Netflix'},
 {appId:'amazon',label:'Prime Video'},
 {appId:'com.webos.app.hdmi1',label:'HDMI 1'},
 {appId:'com.webos.app.home',label:'LG Home'}
];
export async function generateOfflinePreview(destination,{theme='cinematic',kids=false}={}){
 if(!THEMES.includes(theme))throw Error('Unsupported preview theme');
 const dest=resolve(destination);
 if(dest===root||dest===join(root,'launcher'))throw Error('Cannot overwrite the source launcher');
 await rm(dest,{recursive:true,force:true});
 await mkdir(dest,{recursive:true});
 await cp(join(root,'launcher'),dest,{recursive:true,force:true});
 await cp(join(root,'preview-assets'),dest,{recursive:true,force:true});
 const tvTheme=theme.indexOf('osphere-tv')===0,appOnly=theme.indexOf('osphere-minimal')===0;
 const tvHeroArt={'osphere-tv-minimal':'modern-minimal.jpg','osphere-tv-glass':'modern-glass.jpg','osphere-tv-neon':'modern-neon.jpg','osphere-tv-family':'modern-family.jpg'}[theme]||'modern-osphere-tv.jpg';
 const tvTiles=[{appId:'com.apple.appletv',label:'Apple TV'},SAMPLE_TILES[2],SAMPLE_TILES[1],SAMPLE_TILES[3],{appId:'com.disney.disneyplus-prod',label:'Disney+'},SAMPLE_TILES[0]];
 const layout={theme,layoutMode:'ambientDock',wallpaper:'aurora',columns:6,showClock:true,showLabels:true,iconFinish:'auto',jellyfinHero:'resume',title:'Your TV, your way.',tiles:tvTheme?tvTiles:SAMPLE_TILES};
 const media={mode:'resume',title:'Aurora',year:2026,overview:'Your next adventure awaits. Watch your favorites from one beautiful home.',hasArtwork:true,imageType:'Backdrop'};
 const sample=(names,offset)=>names.map((Name,i)=>({Id:'preview-'+(i+offset),Name,DemoIndex:(i+offset)%6,UserData:{PlayedPercentage:35+20*i},ImageTags:{Primary:'preview'}}));
 if(tvTheme){media.title='Afterlight';media.overview='An expedition navigator follows the last light across an uncharted desert.';}
 const demo={resume:sample(['The Ridge','City Lights','Ocean Realms','Echoes of Mars'],0),latest:sample(['The Garden','Nexus','The Ridge','City Lights'],4)};
 const images=[1,2,3,4,5,6].map(i=>'sample-'+i+'.jpg');
 if(tvTheme){
  demo.latest=sample(['The Garden','Nexus','The Ridge','City Lights','Ocean Realms'],4);
  demo.featured=[{Id:'afterlight',Name:'Afterlight',ProductionYear:2026,Overview:media.overview,DemoIndex:images.length},
   ...demo.resume.slice(0,3)];
  images.push(tvHeroArt);
 }
 let extra='';
 if(kids){
  const apps=[['com.google.youtubekids','YouTube Kids'],['netflix','Netflix'],['com.disney.disneyplus-prod','Disney+'],
   ['amazon','Prime Video'],['org.jellyfin.webos','Jellyfin'],['com.wbd.max','Max'],['com.hulu.plus','Hulu'],
   ['youtube.leanback.v4','YouTube'],['org.pbs.pbskids','PBS Kids'],['com.crunchyroll','Crunchyroll'],
   ['com.apple.appletv','Apple TV+'],['com.nickelodeon','Nickelodeon'],['com.paramount.plus','Paramount+'],
   ['com.spotify.kids','Spotify Kids'],['com.tubitv','Tubi'],['com.peacocktv.peacock','Peacock']];
  layout.tiles=apps.map(([appId,label])=>({appId,label}));
  layout.profiles={enabled:true,allowYouTube:true,kidsTheme:'playroom-pop',entries:[{type:'kids',name:'Sam'},{type:'adult',name:'Adult'}],kidsAppIds:apps.map(([id])=>id)};
  const row=['Ocean Trail','Sunset Valley','Rocket Club','Puppy Days'].map((Name,i)=>({Id:'kids-'+i,Name,Art:'kids-sample-'+i+'.jpg',UserData:{PlayedPercentage:35+i*9}}));
  extra='window.OSPHERE_PREVIEW_KIDS=true;window.OSPHERE_PREVIEW_KIDS_MEDIA='+JSON.stringify(row)+';';
 }else if(!tvTheme&&!appOnly){
  layout.tiles=[{appId:'com.apple.appletv',label:'Apple TV'},SAMPLE_TILES[2],SAMPLE_TILES[1],SAMPLE_TILES[3],
   {appId:'com.disney.disneyplus-prod',label:'Disney+'},SAMPLE_TILES[0],{appId:'com.hulu.plus',label:'Hulu'},{appId:'com.wbd.max',label:'Max'}];
  media.title='Beyond the Dunes';media.overview='Two explorers cross a desert of towering arches to find a route home.';
  demo.featured=[{Id:'beyond',Name:media.title,ProductionYear:2026,Overview:media.overview,DemoIndex:images.length},...demo.resume.slice(0,3)];
  images.push('reference-adult.jpg');
  demo.resume=sample(['The Ridge','City Lights','Ocean Realms'],0).map((item,index)=>Object.assign(item,{
   SeriesName:item.Name,Name:['The Crossing','After the Rain','Open Water'][index],Type:'Episode',ParentIndexNumber:1,IndexNumber:index+1
  }));
  demo.latest=sample(['Echoes of Mars','The Garden','Nexus','The Ridge','City Lights'],3);
 }
 await writeFile(join(dest,'layout.js'),'window.OSPHERE_PREVIEW=true;'+extra+'window.OSPHERE_PREVIEW_LIBRARY='+JSON.stringify(demo)+';window.OSPHERE_PREVIEW_IMAGES='+JSON.stringify(images)+';window.OSPHERE_LAYOUT='+JSON.stringify(layout)+';');
 await writeFile(join(dest,'media.js'),'window.OSPHERE_MEDIA='+JSON.stringify(appOnly?null:media)+';');
 await writeFile(join(dest,'jellyfin-config.js'),'window.OSPHERE_DIRECT=null;');
 if(!appOnly)await cp(join(root,'launcher',tvTheme?tvHeroArt:'reference-adult.jpg'),join(dest,'media-hero.jpg'));
 await writeFile(join(dest,'README.txt'),'OSphere offline preview (sample content only). Source runtime is copied from launcher/ when this preview is generated. Open index.html in a browser; arrow keys navigate. No TV installation or API key is included.\n');
 return dest;
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const options=process.argv.slice(2);
 const arg=options.find(x=>x.startsWith('--theme='));
 const theme=arg?arg.slice('--theme='.length):'cinematic';
 const destination=join(root,'offline-preview');
 generateOfflinePreview(destination,{theme,kids:options.includes('--kids')}).then(p=>console.log('Offline preview generated:',p)).catch(e=>{console.error(e.message);process.exitCode=1;});
}
