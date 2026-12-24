/** Local production release preflight (no TV or network operations). */
import {readFile,stat,access,readdir} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {fileURLToPath} from 'node:url';
const root=resolve(fileURLToPath(new URL('..',import.meta.url)));
const pkg=JSON.parse(await readFile(join(root,'package.json'),'utf8'));
const desktop=JSON.parse(await readFile(join(root,'desktop','package.json'),'utf8'));
if(pkg.version!==desktop.version)throw Error('Local Control and the desktop installer versions must match');
const manifest=JSON.parse(await readFile(join(root,'launcher','appinfo.json'),'utf8'));
if(!Array.isArray(manifest.appCategory)||!manifest.appCategory.includes('home'))throw Error('Launcher manifest must declare the Home category for Home Chooser');
const required=['index.html','app.js','style.css','ui2.css','ui3.css','cinematic-fidelity.css','final-polish.css','modern-shell.css','tv-safe.css','profiles.css','easy-read.css','kids-playroom-pop.jpg','kids-space-explorer.jpg','kids-bright.jpg','profiles.js','tv-launch.js','sjcl.js','profile-pin.js','osphere-tv.css','modern-osphere-tv.jpg','modern-shell.js','app-library.js','app-library.css','app-icons.js','kids-shelf.js','provider-clients.js','media-sources.js','theme-runtime.js','media-runtime.js','osphere-minimal.css','minimal-ember.jpg','minimal-clock.woff','MINIMAL-CLOCK-LICENSE.txt','minimal-liquid.jpg','minimal-white.jpg','minimal-obsidian.jpg','minimal-spatial.jpg','jellyfin-formats.js','jellyfin-controls.js','jellyfin-player.js','jellyfin-player.css','jellyfin-library.js','jellyfin-library.css','reference-themes.css','app-inventory.js','favorites.js','reference-adult.jpg','reference-kids.jpg','modern-cinematic.jpg','icon-surface-minimal.jpg','icon-surface-cinematic.jpg','icon-surface-family.jpg','icon-surface-neon.jpg','appearance.js','direct-jellyfin.js','icons/jellyfin.svg','icons/youtube-tv.svg','icons/prime-tv.svg','icons/apple.svg','icons/disney.svg','cinematic-fallback.jpg'];
for(const name of required){const file=join(root,'launcher',name);await access(file);if((await stat(file)).size===0)throw Error('Empty launcher asset: '+name);}
const html=await readFile(join(root,'launcher','index.html'),'utf8');
for(const name of ['style.css','ui2.css','ui3.css','cinematic-fidelity.css','final-polish.css','modern-shell.css','tv-safe.css','profiles.css','easy-read.css','profiles.js','tv-launch.js','profile-pin.js','osphere-tv.css','modern-shell.js','app-library.js','app-library.css','app-icons.js','theme-runtime.js','media-runtime.js','osphere-minimal.css','reference-themes.css','app-inventory.js','favorites.js','appearance.js','app.js','layout.js','media.js','jellyfin-config.js']){
 if(!html.includes(name))throw Error('Launcher does not reference required asset: '+name);
}
const lazyAssets=['kids-shelf.js','direct-jellyfin.js','provider-clients.js','media-sources.js','jellyfin-formats.js','jellyfin-controls.js','jellyfin-player.js','jellyfin-player.css','jellyfin-library.js','jellyfin-library.css'];
const mediaRuntime=await readFile(join(root,'launcher','media-runtime.js'),'utf8');
for(const name of lazyAssets){
 if(!mediaRuntime.includes(name)||html.includes(name))throw Error('Launcher should load '+name+' only when opened');
}
const pinRuntime=await readFile(join(root,'launcher','profile-pin.js'),'utf8');
if(!pinRuntime.includes('sjcl.js')||html.includes('sjcl.js'))throw Error('PIN fallback should load only when needed');
for(const file of ['layout-schema.mjs','household-pin.mjs','report-summary.mjs','developer-targets.mjs','http-boundary.mjs','public/task-monitor.js']){await access(join(root,file));}
const dashboard=await readFile(join(root,'public','index.html'),'utf8');
if(!dashboard.includes('/task-monitor.js'))throw Error('Dashboard task monitor script not loaded');
const {serverSource}=await import('./source-files.mjs');
const source=await serverSource(root);
if(!source.includes('manifest.version=launcherVersion'))throw Error('Build manifest must use the canonical launcher version');
if(!source.includes('resetLauncherStage(launcherDir,launcherStage)'))throw Error('Staging must be cleaned for every build');
const privateRecords=await readdir(join(root,'jellyfin-private')).catch(()=>[]);
if(privateRecords.some(x=>/\.json$|-art\.jpg$/.test(x)))throw Error('Release includes Jellyfin private user data; remove before packaging');
console.log('OSphere',pkg.version,'TV launcher',manifest.version,'— preflight OK (no live TV verified)');
