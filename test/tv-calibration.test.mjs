import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {fetchMediaImage} from '../jellyfin.mjs';
const get=async f=>readFile(new URL(f,new URL('../',import.meta.url)),'utf8');
test('CX-safe absolute backdrop layers use explicit sides rather than unsupported inset-only shorthand',async()=>{
 const css=await get('./launcher/style.css');
 const block=css.slice(css.indexOf('/* OSphere v1.8.4 — LG CX/Chromium 68'));
 assert.match(block,/\.jellyfin-feature:after\{[\s\S]*?top:0;right:0;bottom:0;left:0;/);
 assert.match(block,/\.jellyfin-feature \.jf-image\{[\s\S]*?top:0;right:0;bottom:0;left:0;/);
 assert.doesNotMatch(css,/\binset\s*:/,'CSS must not rely on unsupported inset shorthand');
});
test('CX runtime uses explicit font sizes for 1080p and 720p rather than only clamp()',async()=>{
 const css=await get('./launcher/style.css');
 const block=css.slice(css.indexOf('/* OSphere v1.8.4 — LG CX/Chromium 68'));
 assert.match(block,/h2\{\s*font-size:72px!important/);
 assert.match(block,/@media\(max-height:800px\)/);
 assert.match(block,/h2\{font-size:50px!important/);
 assert.match(block,/\.grid \.tile\{[\s\S]*?width:203px!important/);
 assert.match(block,/width:138px!important/);
});
test('Jellyfin tries poster image after missing backdrop and never places key in image URLs',async()=>{
 const old=globalThis.fetch,queries=[];
 globalThis.fetch=async (url,opt)=>{
   const u=new URL(url);queries.push({path:u.pathname,auth:opt.headers.Authorization,url:String(url)});
   if(u.pathname.endsWith('/Images/Backdrop'))return new Response('{}',{status:404});
   if(u.pathname.endsWith('/Images/Primary'))return new Response(Uint8Array.from([255,216,255,0]),{status:200,headers:{'content-type':'image/jpeg'}});
   return new Response('{}',{status:404});
 };
 try{
   const media={id:'show001',imageType:'Backdrop',imageId:'show001'};
   const img=await fetchMediaImage({url:'http://127.0.0.1:8096/',apiKey:'super-secret'},media);
   assert.equal(img.imageType,'Primary');
   assert.equal(img.type,'image/jpeg');
   assert.deepEqual(queries.map(q=>q.path),['/Items/show001/Images/Backdrop','/Items/show001/Images/Primary']);
   assert.ok(queries.every(q=>!q.url.includes('super-secret')));
 }finally{globalThis.fetch=old;}
});
test('launcher includes opt-in diagnostic information but no API credentials',async()=>{
 const js=await get('./launcher/app.js');
 assert.match(js,/Viewport /);assert.match(js,/Artwork /);assert.match(js,/0\.12\.0/);
 assert.match(js,/e\.key==='F9'/);
 assert.match(js,/debugZeroCount>=3/);
 assert.doesNotMatch(js,/apiKey|X-Emby|MediaBrowser/);
});
test('actual launcher and offline design preview retain identical CSS and runtime',async()=>{
 const {generateOfflinePreview}=await import('../scripts/build-preview.mjs');const {mkdtemp,readFile,rm}=await import('node:fs/promises');const {tmpdir}=await import('node:os');const {join}=await import('node:path');const dest=await mkdtemp(join(tmpdir(),'osphere-preview-'));try{await generateOfflinePreview(dest);for(const name of ['style.css','app.js'])assert.deepEqual(await readFile(new URL('../launcher/'+name,import.meta.url)),await readFile(join(dest,name)));}finally{await rm(dest,{recursive:true,force:true});}
});
