/** Small filesystem helpers shared by Local Control routes. No HTTP access. */
import {randomUUID} from 'node:crypto';
import {rename,rm,writeFile} from 'node:fs/promises';

// Windows refuses a rename over a file that another handle (an antivirus scan,
// a concurrent reader, the same rename in flight) holds open. Those errors are
// transient, so retry briefly before reporting a failure.
const TRANSIENT_RENAME=new Set(['EPERM','EACCES','EBUSY']);
export async function renameWithRetry(from,to,{attempts=6,delayMs=25}={}){
 for(let attempt=1;;attempt++){
  try{return await rename(from,to);}
  catch(error){
   if(!TRANSIENT_RENAME.has(error.code)||attempt>=attempts)throw error;
   await new Promise(resolve=>setTimeout(resolve,delayMs*attempt));
  }
 }
}

/** Write to a temporary sibling, then move it into place. */
export async function atomicWrite(file,data,{mode=0o600}={}){
 const temp=file+'.tmp-'+randomUUID();
 try{
  await writeFile(temp,data,{mode});
  await renameWithRetry(temp,file);
 }finally{
  await rm(temp,{force:true});
 }
}

/** Run read-modify-write jobs one at a time so concurrent requests cannot lose updates. */
export function createSerialQueue(){
 let tail=Promise.resolve();
 return function serial(job){
  const run=tail.then(job,job);
  tail=run.then(()=>{},()=>{});
  return run;
 };
}
