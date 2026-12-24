/** Local Control dashboard page and its static assets. */
import {readFile} from 'node:fs/promises';
import {basename,join} from 'node:path';
import {sendStatic,sendBytes,root,launcherDir,packageVersion} from '../context.mjs';

const DASHBOARD_CSP="default-src 'self'; script-src 'self'; style-src 'self'; connect-src 'self'; img-src 'self' data:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'";
const dashboardAssets=['/styles.css','/local-control.css','/app.js','/local-control.js',
 '/home-designer.js','/jellyfin-studio.js','/tutorial-progress.js','/task-monitor.js','/setup-wizard.js','/setup-wizard.css'];
const HOUR='public, max-age=3600';

export default function register(route){
 const dashboard=async(req,res)=>{
  const html=(await readFile(join(root,'public','index.html'),'utf8')).replaceAll('__VERSION__',packageVersion);
  res.writeHead(200,{'content-type':'text/html; charset=utf-8','content-security-policy':DASHBOARD_CSP,'x-content-type-options':'nosniff','cache-control':'no-store'});
  return res.end(html);
 };
 route('GET','/',dashboard);
 route('GET','/index.html',dashboard);
 for(const asset of dashboardAssets){
  route('GET',asset,async(req,res)=>{
   const type=asset.endsWith('.css')?'text/css':'text/javascript';
   return sendStatic(req,res,await readFile(join(root,'public',asset.slice(1))),type+'; charset=utf-8');
  });
 }
 route('GET',/^\/theme-art\/(cinematic-fallback|modern-(cinematic|minimal|glass|neon|retro|family|luxe|osphere-tv)|minimal-(ember|liquid|white|obsidian|spatial)|kids-(playroom-pop|space-explorer|bright))\.jpg$/,async(req,res,url)=>
  sendBytes(res,await readFile(join(launcherDir,basename(url.pathname))),'image/jpeg',HOUR));
 route('GET','/app-icons.js',async(req,res)=>sendStatic(req,res,await readFile(join(launcherDir,'app-icons.js')),'text/javascript'));
 route('GET',/^\/app-badges\/[a-z0-9-]+\.png$/,async(req,res,url)=>
  sendStatic(req,res,await readFile(join(launcherDir,'app-icons',basename(url.pathname))),'image/png'));
 route('GET',/^\/launcher-icons\/(jellyfin|youtube|youtube-tv|netflix|prime|prime-tv|apple|disney|hdmi|home|spotify|moonfin|generic)\.svg$/,async(req,res,url)=>
  sendBytes(res,await readFile(join(launcherDir,'icons',basename(url.pathname))),'image/svg+xml',HOUR));
 route('GET','/ambient-wave.jpg',async(req,res)=>sendBytes(res,await readFile(join(launcherDir,'ambient-wave.jpg')),'image/jpeg',HOUR));
}
