import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import {randomUUID} from 'node:crypto';
import {writeFile,readFile,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {server} from './server.mjs';

test('OSphere Jellyfin connection, profile, snapshot, and art API never return the token',async()=>{
 const id=randomUUID();let mediaServer;
 const jpg=Buffer.from([0xff,0xd8,0xff,0xe0,0x00,0x10,0x4a,0x46,0x49,0x46]);
 try{
  mediaServer=http.createServer((req,res)=>{
   if(!String(req.headers.authorization||'').includes('Token=\"test-supersecret-key\"') || req.headers['x-emby-token']){res.writeHead(401);res.end();return;}
   const {pathname:path,searchParams}=new URL(req.url,'http://localhost');
   if(path==='/Users')return res.end(JSON.stringify([{Id:'profile001',Name:'Media User'}]));
   if(path==='/Items/Latest'&&searchParams.get('GroupItems')==='false'&&searchParams.get('UserId')==='profile001')return res.end(JSON.stringify([{Id:'movie001',Name:'Test Movie',Overview:'A local movie',BackdropImageTags:['tag'],Type:'Movie'}]));
   if(path==='/Items/movie001/Images/Backdrop'){res.writeHead(200,{'content-type':'image/jpeg'});return res.end(jpg);}
   res.writeHead(404);res.end('{}');
  });await new Promise(r=>mediaServer.listen(0,'127.0.0.1',r));
  await writeFile(new URL('./tvs.json',import.meta.url),JSON.stringify([{id,name:'Test CX',host:'192.168.4.36'}]));
  await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
  const send=async (url,values)=>{const r=await fetch(base+url,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(values)});return [r.status,await r.json()];};
  const connected=await send('/api/jellyfin/connect',{tvId:id,url:'http://127.0.0.1:'+mediaServer.address().port,apiKey:'test-supersecret-key'});
  assert.equal(connected[0],200);assert.equal(connected[1].users[0].name,'Media User');assert.equal(JSON.stringify(connected[1]).includes('test-supersecret-key'),false);
  await send('/api/jellyfin/user',{tvId:id,userId:'profile001'});
  const synched=await send('/api/jellyfin/sync',{tvId:id,mode:'latest'});assert.equal(synched[0],200);assert.equal(synched[1].media.title,'Test Movie');
  const photo=await fetch(base+'/api/jellyfin/art?tvId='+id);assert.equal(photo.status,200);assert.equal(photo.headers.get('content-type'),'image/jpeg');
  const status=await fetch(base+'/api/jellyfin/status?tvId='+id).then(r=>r.json());assert.equal(JSON.stringify(status).includes('test-supersecret-key'),false);
  await send('/api/jellyfin/disconnect',{tvId:id});const hidden=await fetch(base+'/api/jellyfin/art?tvId='+id);assert.equal(hidden.status,404);
 } finally {
  if(server.listening)await new Promise(r=>server.close(r));if(mediaServer?.listening)await new Promise(r=>mediaServer.close(r));
  await writeFile(new URL('./tvs.json',import.meta.url),'[]\n');
  await rm(new URL('./jellyfin-private/'+id+'.json',import.meta.url),{force:true});
  await rm(new URL('./jellyfin-private/'+id+'-art.jpg',import.meta.url),{force:true});
 }
});
