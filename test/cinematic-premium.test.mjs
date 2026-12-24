import {serverSource} from '../scripts/source-files.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,stat} from 'node:fs/promises';
const read=(p)=>readFile(new URL(p,new URL('../',import.meta.url)),'utf8');
test('premium theme renders original fallback image in both TV and Mac preview',async()=>{
  const css=await read('./launcher/style.css');const server=await serverSource();
  assert.match(css,/url\((['\"])cinematic-fallback\.jpg\1\)/);
  assert.match(server,/path==='cinematic-fallback\.jpg'/);
  assert.match(await read('./launcher-build.mjs'),/tv-runtime\//);
  assert.ok((await stat(new URL('../launcher/cinematic-fallback.jpg',import.meta.url))).size>20000);
});
test('cinematic cards have per-app finish, focus-safe padding and accessible labels',async()=>{
  const css=await read('./launcher/style.css');const js=await read('./launcher/app.js');
  assert.match(js,/tile-brand-/);assert.match(js,/button\.setAttribute\('aria-label','Open '/);
  for(const brand of ['jellyfin','youtube','netflix','prime','hdmi','home'])assert.ok(css.includes('tile-brand-'+brand));
  assert.match(css,/padding:37px 14px 32px!important/);
  assert.match(css,/scale\(1\.065\)/);
});
test('new launcher and desktop versions agree',async()=>{
 const pkg=JSON.parse(await read('./package.json'));const app=JSON.parse(await read('./launcher/appinfo.json'));
 assert.equal(pkg.version,'1.11.0');assert.equal(app.version,'0.12.0');
 assert.match(await read('./public/index.html'),/VERSION __VERSION__/);
 assert.match(await serverSource(),/manifest\.version=launcherVersion/);
});
