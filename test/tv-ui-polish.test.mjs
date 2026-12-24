import {serverSource} from '../scripts/source-files.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const read=async p=>readFile(new URL(p,new URL('../',import.meta.url)),'utf8');
test('TV hero includes artwork layer, an honest fallback, and visible media metadata',async()=>{
 const html=await read('./launcher/index.html'),css=await read('./launcher/style.css'),js=await read('./launcher/app.js');
 assert.match(html,/class="jf-image"/);assert.match(html,/class="jf-fallback-art"/);assert.match(html,/id="jf-meta"/);
 assert.match(css,/\.jellyfin-feature\.poster-art/);assert.match(css,/\.jellyfin-feature\.has-art/);assert.match(css,/body\.mode-ambientDock\.has-media #home-content/);
 assert.match(js,/media\.imageType==='Primary'/);assert.match(js,/media\.year/);
 assert.doesNotMatch(js,/\?\.|\?\?/);
});
test('TV hero and app dock remain one navigable composition',async()=>{
 const js=await read('./launcher/app.js'),css=await read('./launcher/style.css');
 assert.match(js,/body\.className\+=' has-media'/);
 assert.match(js,/featureButton\.focus\(\)/);
 assert.match(js,/buttons\[0\]\.focus\(\)/);
 assert.match(css,/\.has-media main/);
 assert.match(css,/\.jellyfin-feature button:focus/);
});
test('package is version-bumped for real TV update',async()=>{
 const server=await serverSource(),meta=JSON.parse(await read('./launcher/appinfo.json'));
 assert.equal(meta.version,'0.12.0');assert.match(server,/manifest\.version=launcherVersion/);
 assert.match(await read('./launcher-build.mjs'),/imageType:jf\.media\.imageType/);
});
