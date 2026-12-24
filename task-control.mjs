import {AsyncLocalStorage} from 'node:async_hooks';
import {randomUUID} from 'node:crypto';

const context=new AsyncLocalStorage();
let active=null;
let previous=null;
export class TaskCancelled extends Error {constructor(){super('Operation cancelled by user');this.name='AbortError';this.code='TASK_CANCELLED';}}
export const currentSignal=()=>context.getStore()?.signal;
export function taskSnapshot(){
 const t=active||previous;
 return t?{id:t.id,type:t.type,label:t.label,startedAt:t.startedAt,finishedAt:t.finishedAt||null,state:t.state,cancellable:t.state==='running'||t.state==='cancelling',note:t.note||null}:{state:'idle',cancellable:false};
}
export function cancelTask(id){
 if(!active)return {accepted:false,error:'No running task to cancel',status:taskSnapshot()};
 if(id!==active.id)return {accepted:false,error:'Task has changed. Refresh its status before cancelling.',status:taskSnapshot()};
 if(active.state!=='cancelling'){
  active.state='cancelling';active.note='Stopping this task; waiting for the current process to exit.';
  active.controller.abort(new TaskCancelled());
 }
 return {accepted:true,status:taskSnapshot()};
}
export async function runTask(type,label,fn){
 if(active)throw Object.assign(new Error('Another task is active. Use Cancel current task if it is stuck.'),{code:'TASK_BUSY'});
 const task={id:randomUUID(),type,label,startedAt:new Date().toISOString(),state:'running',controller:new AbortController()};
 active=task;
 try{
  const result=await context.run({signal:task.controller.signal},()=>fn(task.controller.signal,task));
  if(task.controller.signal.aborted)throw new TaskCancelled();
  task.state='completed';return result;
 }catch(e){task.state=task.controller.signal.aborted?'cancelled':'failed';task.note=task.state==='cancelled'?'The operation was stopped. If an installation had begun, check the TV before retrying.':String(e.message).slice(0,200);throw task.state==='cancelled'?new TaskCancelled():e;
 }finally{task.finishedAt=new Date().toISOString();previous={...task,controller:undefined};if(active===task)active=null;}
}
export function throwIfCancelled(signal=currentSignal()) {if(signal?.aborted)throw new TaskCancelled();}
