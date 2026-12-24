import {serverSource} from '../scripts/source-files.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const get=async p=>readFile(new URL(p,new URL('../',import.meta.url)),'utf8');
const block=async()=> (await get('./launcher/style.css')).split('/* OSphere v1.8.2 — focus-safe app shelf.')[1];
test('focus-safe padding is inside horizontally scrolling shelf',async()=>{
 const css=await block();assert.match(css,/padding:38px 25px 30px 25px!important/);
 assert.match(css,/overflow-x:auto!important;overflow-y:hidden!important/);
 assert.match(css,/scroll-padding-left:25px/);
});
test('focus lift and ring fit inside top and side safe gutters',async()=>{
 const css=await block();assert.match(css,/translateY\(-10px\) scale\(1\.075\)/);
 assert.match(css,/0 0 0 3px rgba\(202,255,251,\.95\)/);
 assert.match(css,/padding:31px 20px 24px 20px!important/);
 assert.match(css,/translateY\(-7px\) scale\(1\.07\)/);
});
test('reduced motion keeps ring without elevation',async()=>{
 const css=await block();assert.match(css,/@media\(prefers-reduced-motion:reduce\)/);
 assert.match(css,/transform:none!important/);
});
test('actual TV and offline demo share precisely the same style and runtime source',async()=>{
 const {generateOfflinePreview}=await import('../scripts/build-preview.mjs'); const {mkdtemp,readFile,rm}=await import('node:fs/promises'); const {tmpdir}=await import('node:os'); const {join}=await import('node:path'); const target=await mkdtemp(join(tmpdir(),'osphere-preview-')); try{await generateOfflinePreview(target);for(const name of ['style.css','app.js'])assert.deepEqual(await readFile(new URL('../launcher/'+name,import.meta.url)),await readFile(join(target,name)));}finally{await rm(target,{recursive:true,force:true});}
});
test('version labels and LG package revision agree',async()=>{
 const pkg=JSON.parse(await get('./package.json'));
 const app=JSON.parse(await get('./launcher/appinfo.json'));
 assert.equal(pkg.version,'1.11.0');assert.equal(app.version,'0.12.0');
 assert.match(await serverSource(),/manifest\.version=launcherVersion/);
 assert.match(await get('./public/index.html'),/VERSION __VERSION__/);
});
