import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,writeFile,rm,stat,access} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {resetLauncherStage,publicHero,publicJellyfinConfig,scriptAssignment} from '../launcher-build.mjs';
import {generateOfflinePreview} from '../scripts/build-preview.mjs';
import {server} from '../server.mjs';

test('new TV staging never carries old artwork into the next build',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'osphere-stage-'));
 try{
  const source=join(dir,'source'),stage=join(dir,'stage');
  await (await import('node:fs/promises')).mkdir(source);
  await (await import('node:fs/promises')).mkdir(stage);
  await writeFile(join(source,'app.js'),'new runtime');
  await writeFile(join(stage,'media-hero.jpg'),'private previous TV artwork');
  await resetLauncherStage(source,stage);
  assert.equal(await readFile(join(stage,'app.js'),'utf8'),'new runtime');
  await assert.rejects(stat(join(stage,'media-hero.jpg')),{code:'ENOENT'});
 }finally{await rm(dir,{recursive:true,force:true});}
});

test('preview and published media share identical safe metadata and hide Mac admin key',()=>{
 const layout={jellyfinHero:'resume'},jf={mode:'resume',userName:'Adult',url:'http://192.168.4.20:8096',apiKey:'DO_NOT_PUBLISH',media:{title:'Demo',overview:'Details',year:2026,imageType:'Backdrop'},hasArtwork:true,artworkSource:'Backdrop'};
 const hero=publicHero(layout,jf);
 assert.equal(hero.hasArtwork,true);assert.equal(hero.title,'Demo');
 assert.deepEqual(publicJellyfinConfig(jf),{serverUrl:jf.url});
 assert.equal(JSON.stringify(hero).includes('DO_NOT_PUBLISH'),false);
 assert.equal(JSON.stringify(publicJellyfinConfig(jf)).includes('DO_NOT_PUBLISH'),false);
 const payload=scriptAssignment('OSPHERE_MEDIA',{title:'</script><img onerror=evil()>',hasArtwork:false});
 assert.equal(payload.includes('<'),false);
 assert.match(payload,/\\u003c/);
});

test('generated offline preview contains canonical runtime, not another checked-in app copy',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'osphere-preview-'));
 try{
  await generateOfflinePreview(dir,{theme:'glass'});
  for(const file of ['index.html','style.css','ui2.css','app.js','direct-jellyfin.js']){
   assert.deepEqual(await readFile(join(dir,file)),await readFile(new URL('../launcher/'+file,import.meta.url)));
  }
  assert.match(await readFile(join(dir,'layout.js'),'utf8'),/"theme":"glass"/);
  assert.doesNotMatch(await readFile(join(dir,'jellyfin-config.js'),'utf8'),/apiKey|Token/);
 }finally{await rm(dir,{recursive:true,force:true});}
});

test('administration API refuses cross-site POSTs, DNS rebinding hosts and form submissions',async()=>{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const port=server.address().port,base='http://127.0.0.1:'+port;
 try{
  const badOrigin=await fetch(base+'/api/tvs',{method:'POST',headers:{'content-type':'application/json',origin:'https://other.example'},body:'{}'});
  assert.equal(badOrigin.status,403);
  const badContentType=await fetch(base+'/api/tvs',{method:'POST',headers:{'content-type':'text/plain'},body:'{}'});
  assert.equal(badContentType.status,415);
  const {request}=await import('node:http');
  const dnsStatus=await new Promise((resolve,reject)=>{const r=request({hostname:'127.0.0.1',port,path:'/api/tvs',headers:{host:'attacker.example:'+port}},res=>{res.resume();res.on('end',()=>resolve(res.statusCode));});r.on('error',reject);r.end();});
  assert.equal(dnsStatus,403);
  const healthy=await fetch(base+'/');assert.equal(healthy.status,200);
  assert.match(await healthy.text(),/VERSION 1\.11\.0/);
 }finally{await new Promise(resolve=>server.close(resolve));}
});
