/* Dashboard task cancellation UI, isolated from TV/device management code. */
(function(){
 'use strict';
 var currentTaskId=null;
 var pollInFlight=false;
 var pending=0;
 var timer=null;
 var wake=function(){};
 function byId(id){return document.getElementById(id);}
 function init(deps){
  var api=deps.api,post=deps.post,message=deps.message;
  async function monitor(){
   clearTimeout(timer);
   if(document.hidden||pollInFlight)return;
   pollInFlight=true;
   try{
    var task=await api('/api/task'),bar=byId('task-bar');
    var showing=task.state==='running'||task.state==='cancelling';
    bar.hidden=!showing;
    if(showing){
     currentTaskId=task.id;
     byId('task-title').textContent=task.state==='cancelling'?'Stopping task…':task.label;
     byId('task-description').textContent=task.state==='cancelling'?'Waiting for the active process to finish stopping. Do not start another action yet.':'Started '+new Date(task.startedAt).toLocaleTimeString()+' · You can cancel if this is stuck.';
     byId('task-cancel').disabled=task.state==='cancelling';
     byId('task-cancel').textContent=task.state==='cancelling'?'Cancelling…':'Cancel current task';
    }else{
     if(currentTaskId&&task.id===currentTaskId&&task.state==='cancelled')message('Task cancelled. Your previous scan reports remain available. If an install was interrupted, check the TV before trying again.');
     currentTaskId=null;
    }
   }catch(e){/* Server may be restarting while the dashboard stays open. */}
   finally{
    pollInFlight=false;
    if(!document.hidden)timer=setTimeout(monitor,pending||currentTaskId?1200:15000);
   }
  }
  byId('task-cancel').onclick=async function(){
   if(!currentTaskId)return;
   if(!window.confirm('Stop the current task? Scans will stop; an app installation may already have reached the TV.'))return;
   byId('task-cancel').disabled=true;
   try{await post('/api/task/cancel',{id:currentTaskId,confirm:'CANCEL_TASK'});message('Cancellation requested. Waiting for the process to stop…');}
   catch(e){message('Could not cancel: '+e.message);}
   await monitor();
  };
  wake=monitor;
  document.addEventListener('visibilitychange',monitor);
  void monitor();
 }
 async function track(request){
  pending++;
  try{
   var operation=request();
   void wake();
   return await operation;
  }finally{pending--;void wake();}
 }
 window.OSphereTaskMonitor={init:init,track:track};
})();
