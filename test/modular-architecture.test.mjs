import test from 'node:test';
import assert from 'node:assert/strict';
import {Readable} from 'node:stream';
import {readFile} from 'node:fs/promises';
import {validateLayout,defaultTiles} from '../layout-schema.mjs';
import {suggestDeveloperAlias,developerAliasesForHost} from '../developer-targets.mjs';
import {summarizeReport} from '../report-summary.mjs';
import {readJsonBody,allowLocalRequest} from '../http-boundary.mjs';
import {validateLayout as legacyValidate,server} from '../server.mjs';

function requestFor(value){const bytes=Buffer.from(value,'utf8');const req=Readable.from([bytes]);req.headers={};return req;}
test('schema is reusable without importing HTTP and maintains legacy exports',()=>{
 assert.equal(validateLayout,legacyValidate);
 assert.equal(defaultTiles.length,6);
 const valid={title:'Home',accent:'#65d9cd',background:'#0b1524',columns:4,tiles:defaultTiles};
 assert.equal(validateLayout(valid).theme,'cinematic');
 assert.throws(()=>validateLayout({...valid,dockHeight:'drop-table'}),/dock position/);
});
test('developer alias module does not require running a TV command',()=>{
 assert.equal(suggestDeveloperAlias('Basement TV CX'),'basementtvcx');
 assert.deepEqual(developerAliasesForHost('basement prisoner@192.168.4.36:9922 ssh tv','192.168.4.36'),['basement']);
 assert.deepEqual(developerAliasesForHost('basement prisoner@192.168.4.36:9922 ssh tv','8.8.8.8'),[]);
});
test('report normalization does not expose arbitrary device secrets',()=>{
 const data=summarizeReport({host:'192.168.4.36',results:{system:{modelName:'CX',internalSecret:'omit'},apps:{launchPoints:[{id:'a',title:'App',token:'omit'}]}}});
 assert.equal(data.model,'CX');assert.equal(data.apps[0].title,'App');
 assert.equal(JSON.stringify(data).includes('internalSecret'),false);
 assert.equal(JSON.stringify(data).includes('token'),false);
});
test('JSON request body limit counts actual UTF-8 bytes',async()=>{
 const unicode=JSON.stringify({value:'😀'.repeat(200)});
 await assert.rejects(readJsonBody(requestFor(unicode),250),/Request too large/);
 assert.deepEqual(await readJsonBody(requestFor('{"ok":true}'),250),{ok:true});
 await assert.rejects(readJsonBody(requestFor('{bad'),250),/Invalid JSON/);
 await assert.rejects(readJsonBody(requestFor('{}'),0),/Invalid request size/);
});
test('HTTP boundary retains loopback and origin protections',()=>{
 const req={headers:{host:'127.0.0.1:4177',origin:'https://attacker.example','content-type':'application/json'},method:'POST',url:'/api/tvs',socket:{localPort:4177}};
 assert.equal(allowLocalRequest(req).status,403);
 assert.equal(allowLocalRequest({...req,headers:{...req.headers,origin:'http://127.0.0.1:4177'}}),null);
 assert.equal(typeof server.listen,'function');
});
test('task monitor is modular and loaded before main dashboard script',async()=>{
 const html=await readFile(new URL('../public/index.html',import.meta.url),'utf8');
 const src=await readFile(new URL('../public/task-monitor.js',import.meta.url),'utf8');
 assert.ok(html.indexOf('/task-monitor.js')<html.indexOf('/app.js'));
 assert.match(src,/cancel current task/i);
});
test('dashboard safely serves standalone task monitor and keeps main UI available',async()=>{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 try{
  const base='http://127.0.0.1:'+server.address().port;
  const script=await fetch(base+'/task-monitor.js');
  assert.equal(script.status,200);
  assert.match(script.headers.get('content-type'),/text\/javascript/);
  assert.match(await script.text(),/OSphereTaskMonitor/);
  const dashboard=await fetch(base+'/');
  assert.equal(dashboard.status,200);
  assert.match(await dashboard.text(),/VERSION 1\.11\.0/);
 }finally{await new Promise(resolve=>server.close(resolve));}
});
