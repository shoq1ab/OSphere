import { connect } from 'node:net';
import { isIP } from 'node:net';
import { spawn } from 'node:child_process';
import { resolve } from 'node:path';
import {TaskCancelled} from './task-control.mjs';

export function isPrivateIPv4(host) {
  if (typeof host !== 'string' || isIP(host) !== 4) return false;
  const [a,b] = host.split('.').map(Number);
  return a === 10 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168);
}

function probe(host, port, ms=1700) {
  return new Promise(done => {
    const socket = connect({host,port});
    let finished=false;
    const finish = ok => {if(finished)return; finished=true;socket.destroy();done(ok);};
    socket.setTimeout(ms);
    socket.once('connect',()=>finish(true));
    socket.once('timeout',()=>finish(false));
    socket.once('error',()=>finish(false));
  });
}

export async function checkConnection(host) {
  if(!isPrivateIPv4(host)) throw Error('Enter a private IPv4 address on your home network');
  const [p3000,p3001]=await Promise.all([probe(host,3000),probe(host,3001)]);
  return {host,checkedAt:new Date().toISOString(),reachable:p3000||p3001,ports:{3000:p3000,3001:p3001},paired:null,
    explanation:p3000||p3001?'webOS network port responded; pairing and TV API access not verified':'Neither webOS control port responded. TV may be off, asleep, unreachable or remote access disabled.'};
}

async function checkSsh(host,port) {
  if(!isPrivateIPv4(host))throw Error('A private IPv4 address is required for the selected TV.');
  return {port,reachable:await probe(host,port),checkedAt:new Date().toISOString()};
}
export const checkHomebrewSsh=host=>checkSsh(host,22);
export const checkDeveloperSsh=host=>checkSsh(host,9922);

export function runAuditProcess(host,root,timeoutMs=65000,signal,dataRoot=root) {
  if(!isPrivateIPv4(host)) return Promise.reject(Error('Only private IPv4 TV addresses are allowed'));
  if(signal?.aborted)return Promise.reject(new TaskCancelled());
  return new Promise((ok,fail)=>{
    const env=process.versions.electron?{...process.env,ELECTRON_RUN_AS_NODE:'1'}:process.env;
    const child=spawn(process.execPath,[resolve(root,'audit.mjs'),host],{cwd:dataRoot,env,stdio:['ignore','pipe','pipe'],shell:false,windowsHide:true});
    let output='',settled=false,killer=null;
    const cleanup=()=>{clearTimeout(timer);if(killer)clearTimeout(killer);signal?.removeEventListener('abort',onAbort);};
    const finish=(error,result)=>{if(settled)return;settled=true;cleanup();error?fail(error):ok(result);};
    const stop=()=>{if(child.exitCode===null){child.kill('SIGTERM');killer=setTimeout(()=>{if(child.exitCode===null)child.kill('SIGKILL');},1400);killer.unref?.();}};
    const onAbort=()=>{stop();};
    let timedOut=false;
    const timer=setTimeout(()=>{timedOut=true;stop();},timeoutMs);
    signal?.addEventListener('abort',onAbort,{once:true});
    for(const stream of [child.stdout,child.stderr]) stream.on('data',chunk=>{output=(output+chunk.toString()).slice(-12000);});
    child.on('error',error=>finish(error));
    child.on('close',code=>signal?.aborted?finish(new TaskCancelled()):timedOut?finish(Error('Audit timed out. Check the TV pairing prompt and network connection.')):code===0?finish(null,{output}):finish(Error(`TV audit failed: ${output.slice(-1300) || 'process exited '+code}`)));
    if(signal?.aborted)onAbort();
  });
}
