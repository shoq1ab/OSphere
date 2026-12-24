import {serverSource} from '../scripts/source-files.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,access} from 'node:fs/promises';
const read=async p=>readFile(new URL(p,new URL('../',import.meta.url)),'utf8');
test('each saved theme has depth and a visible focus treatment',async()=>{
 const css=await read('./launcher/style.css');
 for(const theme of ['cinematic','minimal','neon','glass','entertainment','retro','family']) assert.match(css,new RegExp('body\\.theme-'+theme));
 // Motion curves come from the design tokens at the top of style.css.
 assert.match(css,/--os-ease: cubic-bezier\(\.2, \.8, \.2, 1\)/);
 assert.match(css,/transition:[^;}]*var\(--os-ease\)/);
 assert.match(css,/prefers-reduced-motion:reduce/);
 assert.match(css,/mode-ambientDock\.has-media/);
});
test('TV app uses original bundled vector icons with a glyph fallback',async()=>{
 const js=await read('./launcher/app.js');
 assert.match(js,/img\.src='icons\/'/);assert.match(js,/img\.onerror/);
 assert.doesNotMatch(js,/\?\.|\?\?/);
 for(const name of ['jellyfin','youtube','netflix','prime','hdmi','home','spotify','moonfin','generic']){
  const file=await read('./launcher/icons/'+name+'.svg');assert.match(file,/<svg/);assert.match(file,/<\/svg>/);
 }
});
test('hero artwork waits for successful load and falls back on image error',async()=>{
 const js=await read('./launcher/app.js'),css=await read('./launcher/style.css');
 assert.match(js,/probe\.onload/);assert.match(js,/probe\.onerror/);
 assert.match(css,/\.art-ready \.jf-image/);assert.match(css,/\.jf-fallback-art/);
});
test('desktop preview uses the same icon assets as the TV',async()=>{
 const studio=await read('./public/home-designer.js'),server=await serverSource();
 const catalog=await read('./launcher/app-icons.js');
 assert.match(studio,/OSphereAppIcons\.paint/);
 assert.match(catalog,/launcher-icons/);
 assert.match(catalog,/app-badges/);
 assert.match(server,/launcher-icons/);
 assert.match(server,/app-badges/);
 const meta=JSON.parse(await read('./launcher/appinfo.json'));
 assert.equal(meta.version,'0.12.0');
});
