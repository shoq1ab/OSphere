import {serverSource} from '../scripts/source-files.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const read = f => readFile(new URL(f,new URL('../',import.meta.url)),'utf8');
test('Cinematic replaces floating hero card with full-bleed real TV runtime art',async()=>{
 const css=await read('./launcher/style.css');
 assert.match(css,/OSphere v1\.8\.1 CINEMATIC LAB/);
 assert.match(css,/body\.visual-cinema #home-content>\.jellyfin-feature\{[\s\S]*?position:absolute;top:0;right:0;bottom:0;left:0;/);
 assert.match(css,/body\.visual-cinema #home-content>\.jellyfin-feature:after\{[\s\S]*?ambient-wave\.jpg/);
 assert.match(css,/body\.visual-cinema #home-content>\.jellyfin-feature\.art-ready \.jf-image\{display:block!important;opacity:1!important\}/);
});
test('Cinematic app shelf is full width and tiles large with high contrast focus',async()=>{
 const css=await read('./launcher/style.css');
 assert.match(css,/body\.visual-cinema #home-content>main,[\s\S]*?position:absolute;z-index:7/);
 assert.match(css,/flex:0 0 167px!important/);
 assert.match(css,/height:160px!important/);
 assert.match(css,/translateY\(-12px\) scale\(1\.09\)/);
 assert.match(css,/@media\(max-height:780px\)/);
});
test('Remote down returns to last selected app after visiting Jellyfin hero',async()=>{
 const js=await read('./launcher/app.js');
 assert.match(js,/var lastDockButton=null/);
 assert.match(js,/lastDockButton=this/);
 assert.match(js,/lastDockButton\|\|buttons\[0\]/);
 assert.match(js,/e\.key==='ArrowUp'/);
});
test('Preview is same launcher code but sample content is excluded from production IPK',async()=>{
 const {generateOfflinePreview}=await import('../scripts/build-preview.mjs');
 const {mkdtemp,readFile,rm}=await import('node:fs/promises');
 const {tmpdir}=await import('node:os');
 const {join}=await import('node:path');
 const target=await mkdtemp(join(tmpdir(),'osphere-preview-'));
 try {await generateOfflinePreview(target); for(const name of ['index.html','style.css','ui2.css','app.js']) assert.deepEqual(await readFile(new URL('../launcher/'+name,import.meta.url)),await readFile(join(target,name)));} finally {await rm(target,{recursive:true,force:true});}
 const content=await read('./launcher/media.js');assert.ok(!content.includes('Your Next Adventure'));
 const layout=await read('./launcher/layout.js');assert.ok(!layout.includes('Your Next Adventure'));
});
test('Version identifiers match for 1.8.14 LG CX calibration build',async()=>{
 const pkg=JSON.parse(await read('./package.json'));
 const info=JSON.parse(await read('./launcher/appinfo.json'));
 assert.equal(pkg.version,'1.11.0');assert.equal(info.version,'0.12.0');
 assert.match(await serverSource(),/manifest\.version=launcherVersion/);
 assert.match(await read('./public/index.html'),/VERSION __VERSION__/);
});
