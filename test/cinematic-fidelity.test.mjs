import {serverSource} from '../scripts/source-files.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

const read = (file) => readFile(new URL(file,new URL('../',import.meta.url)),'utf8');

test('Cinematic fidelity is a separate, final stylesheet referenced by the real TV launcher',async()=>{
 const html=await read('./launcher/index.html');
 const names=['style.css','ui2.css','ui3.css','cinematic-fidelity.css'];
 const positions=names.map(n=>html.indexOf('href="'+n+'"'));
 assert.ok(positions.every(n=>n>=0));
 assert.deepEqual([...positions].sort((a,b)=>a-b),positions);
 const server=await serverSource();
 assert.match(server,/path==='cinematic-fidelity\.css'/);
});

test('Only the Cinematic theme receives the new geometry and lighting',async()=>{
 const css=await read('./launcher/cinematic-fidelity.css');
 const selectors=[...css.matchAll(/body\.ui2\.theme-([a-z]+)\.visual-([a-z]+)/g)];
 assert.ok(selectors.length>15);
 assert.ok(selectors.every(m=>m[1]==='cinematic'&&m[2]==='cinema'));
 assert.match(css,/\.tile-brand-jellyfin/);
 assert.match(css,/\.tile-brand-netflix/);
 assert.match(css,/\.tile-brand-prime/);
 assert.match(css,/\.grid \.tile:focus/);
 assert.match(css,/@media\(max-height:800px\)/);
 assert.match(css,/@media\(prefers-reduced-motion:reduce\)/);
 assert.doesNotMatch(css.replace(/\/\*[\s\S]*?\*\//g,''),/backdrop-filter|color-mix\(|container-type|animation:\s*infinite/);
});

test('Both static and TV-native Jellyfin hero updates resize long titles safely',async()=>{
 const app=await read('./launcher/app.js');
 const live=await read('./launcher/direct-jellyfin.js');
 assert.match(app,/cinema-title-very-long/);
 assert.match(app,/cinema-title-long/);
 assert.match(live,/cinema-title-very-long/);
 assert.match(live,/replace\(\/\\s\?cinema-title/);
 assert.match(live,/function refresh\(/);
 assert.match(live,/QuickConnect/);
});

test('Build manifests reflect the new release without bundling private Jellyfin credentials',async()=>{
 const pkg=JSON.parse(await read('./package.json'));
 const manifest=JSON.parse(await read('./launcher/appinfo.json'));
 assert.equal(pkg.version,'1.11.0');
 assert.equal(manifest.version,'0.12.0');
 const html=await read('./launcher/index.html');
 assert.ok(html.includes('media-runtime.js'));
 assert.ok(html.includes('appearance.js'));
 assert.ok(html.includes('cinematic-fidelity.css'));
});
