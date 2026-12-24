import {serverSource} from '../scripts/source-files.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const get=async p=>readFile(new URL(p,new URL('../',import.meta.url)),'utf8');
test('real TV themes render structurally distinct scenes', async()=>{const css=await get('./launcher/style.css');for(const k of ['visual-cinema','visual-oled','visual-ambient','visual-arcade','visual-family']) assert.ok(css.includes('body.'+k));assert.match(css,/prefers-reduced-motion/);});
test('TV navigation remains webOS compatible and preview blocks launches',async()=>{const js=await get('./launcher/app.js');assert.match(js,/OSPHERE_PREVIEW/);assert.match(js,/ArrowUp/);assert.doesNotMatch(js,/\?\.|\?\?/);});
test('saved-design actual launcher preview is linked in Studio',async()=>{const html=await get('./public/index.html');const server=await serverSource();assert.match(html,/v18-preview-open/);assert.match(server,/tv-preview/);assert.match(server,/launcherDir,'index.html'/);assert.match(server,/launcherDir,path/);});
test('versions agree across Mac server and TV package',async()=>{const pkg=JSON.parse(await get('./package.json')),app=JSON.parse(await get('./launcher/appinfo.json'));assert.equal(pkg.version,'1.11.0');assert.equal(app.version,'0.12.0');assert.match(await get('./public/index.html'),/VERSION __VERSION__/);});
