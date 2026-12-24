import {serverSource} from '../scripts/source-files.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const read=n=>readFile(new URL(n,new URL('../',import.meta.url)),'utf8');

test('new structural TV shell renders layered modern primitives and no embedded player',async()=>{
 const html=await read('./launcher/index.html');
 for(const marker of ['class="os-rail"','id="apps-dock"','id="osphere-rails"','id="os-continue-cards"','id="os-recent-media-cards"','id="os-recent-app-list"'])assert.ok(html.includes(marker),marker);
 assert.match(html,/final-polish\.css[^]*modern-shell\.css/);
 assert.match(html,/modern-shell\.js/);
 assert.doesNotMatch(html,/<video[\s>]/i);
});
test('all seven themes provide a newly built appearance palette and asset',async()=>{
 const css=await read('./launcher/modern-shell.css');
 for(const theme of ['cinematic','minimal','glass','entertainment','neon','retro','family'])assert.match(css,new RegExp('theme-'+theme+'\\b'));
 for(const image of ['modern-cinematic.jpg','modern-minimal.jpg','modern-glass.jpg','modern-luxe.jpg','modern-neon.jpg','modern-retro.jpg','modern-family.jpg'])assert.ok(css.includes(image));
 assert.ok(!css.includes('backdrop-filter:'));
 assert.ok(!css.includes('animation:infinite'));
});
test('Jellyfin fills live shelves with authenticated image blobs, not fabricated content',async()=>{
 const tv=await read('./launcher/direct-jellyfin.js');const shell=await read('./launcher/modern-shell.js');
 assert.match(tv,/publishShelf\(items,kind\)/);
 assert.match(tv,/GroupItems=false/);
 assert.match(tv,/load\(heroMode==='resume'\?'latest':'resume'\)/);
 assert.match(tv,/responseType='blob'/);
 assert.match(shell,/setLibrary\(/);
 assert.match(shell,/window\.OSPHERE_PREVIEW&&window\.OSPHERE_PREVIEW_LIBRARY/);
 const main=await read('./launcher/layout.js');assert.doesNotMatch(main,/The Ridge|Nexus|Aurora/);
});
test('server live TV preview and package receive new shell assets',async()=>{
 const server=await serverSource(),preflight=await read('./scripts/check-release.mjs');
 assert.match(server,/modern-shell\.js/);assert.match(server,/modern-shell\.css/);assert.match(server,/modern-\(cinematic/);
 assert.match(preflight,/modern-shell\.css/);
});
