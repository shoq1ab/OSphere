// Launch an installed desktop build with a temporary profile and no registered TVs.
// OSPHERE_SMOKE_TIMEOUT_MS extends the launch wait, e.g. for the self-extracting portable build.
import assert from 'node:assert/strict';
import {spawn,spawnSync} from 'node:child_process';
import {access,mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {once} from 'node:events';
import {setTimeout as delay} from 'node:timers/promises';

if(!process.argv[2])throw Error('Provide the OSphere desktop executable path.');
const executable=resolve(process.argv[2]);
await access(executable);
const {version}=JSON.parse(await readFile(new URL('../desktop/package.json',import.meta.url),'utf8'));
const profile=await mkdtemp(join(tmpdir(),'osphere-smoke-'));
const origin='http://127.0.0.1:4178';
const launchTimeout=Number(process.env.OSPHERE_SMOKE_TIMEOUT_MS)||25000;
const app=spawn(executable,[
 '--user-data-dir='+profile,
 '--remote-debugging-address=127.0.0.1',
 '--remote-debugging-port=0'
],{stdio:'inherit',windowsHide:true});
let launchError;
app.on('error',error=>{launchError=error;});

async function findWindow(){
 const deadline=Date.now()+launchTimeout;
 while(Date.now()<deadline){
  if(launchError)throw launchError;
  if(app.exitCode!==null||app.signalCode!==null)throw Error('OSphere exited with '+(app.exitCode??app.signalCode));
  try{
   const endpoint=await readFile(join(profile,'DevToolsActivePort'),'utf8');
   const port=Number(endpoint.split('\n')[0]);
   const response=await fetch('http://127.0.0.1:'+port+'/json/list',{signal:AbortSignal.timeout(1500)});
   const targets=await response.json();
   const target=targets.find(entry=>entry.type==='page'&&entry.url===origin+'/'&&entry.title==='OSphere '+version);
   if(target)return target.webSocketDebuggerUrl;
  }catch{/* Chromium can be starting or loading the page. */}
  await delay(250);
 }
 throw Error('The installed app did not load Local Control.');
}

function inspectWindow(url){
 return new Promise((resolve,reject)=>{
  const socket=new WebSocket(url);
  const timeout=setTimeout(()=>finish(Error('Timed out checking the bundled webOS tools.')),Math.max(75000,launchTimeout));
  function finish(error,value){
   clearTimeout(timeout);
   socket.close();
   if(error)reject(error);
   else resolve(value);
  }
  socket.addEventListener('open',()=>{
   socket.send(JSON.stringify({id:1,method:'Runtime.evaluate',params:{
    expression:`(async () => {
     const response = await fetch('/api/capabilities');
     return { status: response.status, tools: (await response.json()).tools, node: typeof require };
    })()`,
    awaitPromise:true,returnByValue:true
   }}));
  });
  socket.addEventListener('message',event=>{
   const response=JSON.parse(event.data);
   if(response.id!==1)return;
   const result=response.result?.result?.value;
   finish(result?null:Error('Could not inspect the desktop window.'),result);
  });
  socket.addEventListener('error',()=>finish(Error('Could not connect to the desktop test window.')));
 });
}

try{
 const url=await findWindow();
 assert.equal(new URL(url).hostname,'127.0.0.1');
 const result=await inspectWindow(url);
 assert.equal(result.status,200);
 assert.equal(result.node,'undefined');
 assert.equal(result.tools['ares-package'],true);
 assert.equal(result.tools['ares-install'],true);
 const outside=await fetch(origin+'/api/capabilities',{signal:AbortSignal.timeout(2500)});
 assert.equal(outside.status,403);
 console.log('Installed Local Control '+version+' loaded and found the bundled LG webOS tools.');
}finally{
 if(app.pid&&app.exitCode===null&&app.signalCode===null){
  const exit=once(app,'exit');
  // The portable build is a launcher that starts the app as a child, so end the whole tree on Windows.
  if(process.platform==='win32')spawnSync('taskkill',['/pid',String(app.pid),'/T','/F'],{stdio:'ignore',windowsHide:true});
  else app.kill();
  await exit;
 }
 await rm(profile,{recursive:true,force:true,maxRetries:5,retryDelay:200});
}
