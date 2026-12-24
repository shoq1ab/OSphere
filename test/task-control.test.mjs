import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {runTask,cancelTask,taskSnapshot,TaskCancelled} from '../task-control.mjs';
import {runAuditProcess} from '../tv-network.mjs';

const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
test('user cancellation requires the exact running task id, releases lock after shutdown',async()=>{
 let started;
 const ready=new Promise(resolve=>started=resolve);
 const job=runTask('audit','Test scan',async signal=>{
  started();
  return new Promise((resolve,reject)=>{
   signal.addEventListener('abort',()=>setTimeout(()=>reject(new TaskCancelled()),50),{once:true});
  });
 });
 await ready;
 const snapshot=taskSnapshot();
 assert.equal(snapshot.state,'running');
 assert.equal(cancelTask('not-current').accepted,false);
 await assert.rejects(runTask('package','Other action',async()=>{}),/Another task is active/);
 assert.equal(cancelTask(snapshot.id).accepted,true);
 assert.equal(taskSnapshot().state,'cancelling');
 await assert.rejects(job,/cancelled/i);
 assert.equal(taskSnapshot().state,'cancelled');
 assert.equal(await runTask('audit','Next scan',async()=>42),42);
 assert.equal(taskSnapshot().state,'completed');
});
test('cancelled audit terminates child process and does not finish as a successful scan',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'osphere-audit-cancel-'));
 try{
  await writeFile(join(dir,'audit.mjs'),"setInterval(()=>{},1000);",'utf8');
  const ctl=new AbortController();
  const audit=runAuditProcess('192.168.4.36',dir,5000,ctl.signal);
  setTimeout(()=>ctl.abort(),60);
  await assert.rejects(audit,/cancelled/i);
 }finally{await rm(dir,{recursive:true,force:true});}
});
test('cancel API refuses arbitrary requests and exposes status panel',async()=>{
 const {server}=await import('../server.mjs');
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 try{
  const base='http://127.0.0.1:'+server.address().port;
  assert.equal((await (await fetch(base+'/api/task')).json()).cancellable,false);
  assert.equal((await fetch(base+'/api/task/cancel',{method:'POST',headers:{'content-type':'application/json'},body:'{}'})).status,400);
  const html=await (await fetch(base)).text();
  assert.match(html,/id="task-bar"/);assert.match(html,/id="task-cancel"/);
  const js=await (await fetch(base+'/app.js')).text();assert.match(js,/initTaskControls/);
 }finally{await new Promise(resolve=>server.close(resolve));}
});
