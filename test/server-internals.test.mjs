import test from 'node:test';
import assert from 'node:assert/strict';
import {Readable} from 'node:stream';
import {mkdtemp,readFile,readdir,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {readJsonBody,errorResponse} from '../http-boundary.mjs';
import {createRouter} from '../server/router.mjs';
import {atomicWrite,createSerialQueue} from '../server/fs-util.mjs';
import {serverSourceFiles} from '../scripts/source-files.mjs';

// The server reads OSPHERE_DATA_DIR when it is first imported. Each test file runs
// in its own process, so this keeps registry and Jellyfin writes out of the repo.
const dataDir=await mkdtemp(join(tmpdir(),'osphere-internals-'));
process.env.OSPHERE_DATA_DIR=dataDir;
const {server,router}=await import('../server.mjs');
test.after(()=>rm(dataDir,{recursive:true,force:true}));

function requestFor(value){const req=Readable.from([Buffer.from(value,'utf8')]);req.headers={};return req;}
async function withServer(fn){
 await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
 try{return await fn('http://127.0.0.1:'+server.address().port);}
 finally{await new Promise(ok=>server.close(ok));}
}
const json=(method,body)=>({method,headers:{'content-type':'application/json'},body:typeof body==='string'?body:JSON.stringify(body)});

test('JSON bodies must be objects, and oversize bodies are 413',async()=>{
 for(const raw of ['null','[]','"text"','42']){
  await assert.rejects(readJsonBody(requestFor(raw)),error=>error.status===400&&/JSON object/.test(error.message),raw);
 }
 await assert.rejects(readJsonBody(requestFor('{"a":"'+'x'.repeat(300)+'"}'),100),error=>error.status===413);
 assert.deepEqual(await readJsonBody(requestFor('')),{});
});

test('errors map to safe statuses without leaking paths or internals',()=>{
 const missing=Object.assign(Error("ENOENT: no such file or directory, open 'C:\\Users\\me\\reports\\x.json'"),{code:'ENOENT'});
 assert.deepEqual(errorResponse(missing).payload,{error:'Not found',code:'ENOENT'});
 assert.equal(errorResponse(missing).status,404);
 const defect=errorResponse(new TypeError("Cannot read properties of undefined (reading 'secret')"));
 assert.equal(defect.status,500);assert.equal(defect.internal,true);assert.doesNotMatch(defect.payload.error,/secret/);
 assert.equal(errorResponse(Object.assign(Error('busy'),{code:'TASK_BUSY'})).status,409);
 assert.equal(errorResponse(Error('Enter a TV name')).status,400);
 assert.equal(errorResponse(Object.assign(Error('locked'),{code:'EPERM'})).status,500);
});

test('router matches exact, prefix and pattern routes and answers 405 for a known path',async()=>{
 const {route,dispatch}=createRouter();
 const calls=[];
 route('GET','/a',()=>calls.push('exact'));
 route('PATCH',{prefix:'/items/'},(req,res,url,rest)=>calls.push('prefix:'+rest));
 route('GET',/^\/img\/([a-z]+)\.png$/,(req,res,url,match)=>calls.push('pattern:'+match[1]));
 assert.throws(()=>route('GET','/a',()=>{}),/Duplicate route/);
 const res={headers:null,status:0,body:'',writeHead(status,headers){this.status=status;this.headers=headers;return this;},end(body){this.body=body;}};
 const go=(method,path)=>dispatch({method},res,new URL(path,'http://localhost'));
 assert.equal(await go('GET','/a'),true);
 assert.equal(await go('PATCH','/items/42'),true);
 assert.equal(await go('GET','/img/logo.png'),true);
 assert.equal(await go('GET','/img/../x.png'),false);
 assert.equal(await go('GET','/missing'),false);
 assert.equal(await go('POST','/a'),true);
 assert.equal(res.status,405);assert.equal(res.headers.allow,'GET');
 assert.deepEqual(calls,['exact','prefix:42','pattern:logo']);
});

test('every route module is registered and the setup wizard keeps its prefix',async()=>{
 const routes=router.routes();
 for(const expected of ['GET /api/tvs','POST /api/tvs','POST /api/build-launcher','GET /api/jellyfin/status','POST /api/jellyfin/disconnect','PUT /api/launcher-layout','GET /tv-preview','GET /']){
  assert.ok(routes.includes(expected),expected);
 }
 const files=await serverSourceFiles();
 assert.ok(files.includes('server/routes/setup.mjs'));
 assert.ok((await readFile(new URL('../server.mjs',import.meta.url),'utf8')).length<4000,'server.mjs stays a small entry point');
});

test('non-object and malformed bodies are rejected at the HTTP boundary',async()=>{
 await withServer(async base=>{
  for(const body of ['null','[1,2]','{bad']){
   const response=await fetch(base+'/api/tvs',json('POST',body));
   assert.equal(response.status,400,body);
  }
  const big=await fetch(base+'/api/tvs',json('POST',{name:'x'.repeat(70000),host:'192.168.1.5'}));
  assert.equal(big.status,413);
  const missing=await fetch(base+'/api/report?name=audit-192.168.1.9-missing.json');
  assert.equal(missing.status,404);
  assert.doesNotMatch(await missing.text(),/reports|\\|\//);
 });
});

test('concurrent TV registrations are all saved (no lost registry updates)',async()=>{
 await withServer(async base=>{
  const hosts=Array.from({length:12},(_,index)=>'192.168.50.'+(index+10));
  const responses=await Promise.all(hosts.map((host,index)=>fetch(base+'/api/tvs',json('POST',{name:'TV '+index,host}))));
  assert.deepEqual(responses.map(r=>r.status),hosts.map(()=>201));
  const saved=JSON.parse(await readFile(join(dataDir,'tvs.json'),'utf8'));
  assert.deepEqual(saved.map(tv=>tv.host).sort(),[...hosts].sort());
  // A duplicate registered at the same moment is refused once, not saved twice.
  const dupes=await Promise.all([1,2,3].map(()=>fetch(base+'/api/tvs',json('POST',{name:'Dup',host:'192.168.60.1'}))));
  assert.deepEqual(dupes.map(r=>r.status).sort(),[201,409,409]);
  // Renames running alongside a removal keep both changes.
  const [first,second]=saved;
  await Promise.all([
   fetch(base+'/api/tvs/'+first.id,json('PATCH',{name:'Living room'})),
   fetch(base+'/api/tvs/'+second.id,json('DELETE',{confirm:'REMOVE_FROM_DASHBOARD'})),
  ]);
  const after=JSON.parse(await readFile(join(dataDir,'tvs.json'),'utf8'));
  assert.equal(after.find(tv=>tv.id===first.id).name,'Living room');
  assert.equal(after.some(tv=>tv.id===second.id),false);
  assert.equal((await readdir(dataDir)).some(name=>name.includes('.tmp-')),false);
 });
});

test('Jellyfin status reports disconnected after Disconnect, including old saved files',async()=>{
 await withServer(async base=>{
  const created=await (await fetch(base+'/api/tvs',json('POST',{name:'Jelly TV',host:'192.168.70.2'}))).json();
  const id=created.tv.id;
  // Older builds saved {connected:false} on disconnect, which then read back as connected.
  await writeFile(join(dataDir,'jellyfin-private',id+'.json'),JSON.stringify({connected:false}));
  let status=await (await fetch(base+'/api/jellyfin/status?tvId='+id)).json();
  assert.equal(status.connected,false);
  await writeFile(join(dataDir,'jellyfin-private',id+'.json'),JSON.stringify({url:'http://192.168.70.3:8096/',apiKey:'secret-key-123',users:[]}));
  status=await (await fetch(base+'/api/jellyfin/status?tvId='+id)).json();
  assert.equal(status.connected,true);assert.equal(JSON.stringify(status).includes('secret-key-123'),false);
  const off=await fetch(base+'/api/jellyfin/disconnect',json('POST',{tvId:id}));
  assert.equal(off.status,200);
  status=await (await fetch(base+'/api/jellyfin/status?tvId='+id)).json();
  assert.equal(status.connected,false);
  assert.equal((await readdir(join(dataDir,'jellyfin-private'))).includes(id+'.json'),false);
  const unknown=await fetch(base+'/api/jellyfin/unknown?tvId='+id);
  assert.equal(unknown.status,404);
 });
});

test('a corrupt TV registry entry does not break the registry',async()=>{
 await withServer(async base=>{
  const before=JSON.parse(await readFile(join(dataDir,'tvs.json'),'utf8'));
  await writeFile(join(dataDir,'tvs.json'),JSON.stringify([null,7,{name:'no id'},...before]));
  const list=await (await fetch(base+'/api/tvs')).json();
  assert.equal(list.tvs.length,before.length);
  await writeFile(join(dataDir,'tvs.json'),JSON.stringify(before));
 });
});

test('atomic writes replace files and the serial queue keeps order after failures',async()=>{
 const file=join(dataDir,'atomic.json');
 await Promise.all(Array.from({length:8},(_,index)=>atomicWrite(file,JSON.stringify({index}))));
 assert.ok(JSON.parse(await readFile(file,'utf8')).index>=0);
 const serial=createSerialQueue(),order=[];
 const jobs=[serial(async()=>{await new Promise(r=>setTimeout(r,20));order.push(1);}),serial(async()=>{order.push(2);throw Error('x');}),serial(async()=>{order.push(3);})];
 const results=await Promise.allSettled(jobs);
 assert.deepEqual(order,[1,2,3]);assert.equal(results[1].status,'rejected');
});
