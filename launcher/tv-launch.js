/* Use the same webOS launch boundary for both profiles. */
(function () {
 'use strict';
 window.OSphereLaunchApp=function(id,report,onOpened,params){
  if(window.OSphereProfiles&&!window.OSphereProfiles.canLaunch(id)){
   report('This app is unavailable in Kids.',true);return;
  }
  if(window.OSPHERE_PREVIEW){report('Preview mode. App launching is disabled.',false);return;}
  var uri='luna://com.webos.service.applicationmanager/launch';
  var payload={id:id};
  if(params)payload.params=params;
  report('Opening app…',false);
  var Bridge=window.WebOSServiceBridge||window.PalmServiceBridge;
  if(!Bridge&&typeof PalmServiceBridge!=='undefined')Bridge=PalmServiceBridge;
  if(Bridge){
   try{
    var bridge=new Bridge();
    bridge.onservicecallback=function(message){
     try{
      var result=JSON.parse(message);
      if(result.returnValue===false)report('Unable to open app',true);
      else if(result.returnValue===true&&onOpened)onOpened();
     }catch(error){}
    };
    bridge.call(uri,JSON.stringify(payload));
   }catch(error){report('App launch unavailable',true);}
   return;
  }
  if(window.webOS&&window.webOS.service&&typeof window.webOS.service.request==='function'){
   window.webOS.service.request('luna://com.webos.service.applicationmanager',{
    method:'launch',parameters:payload,onSuccess:onOpened,onFailure:function(){report('App launch failed',true);}
   });
   return;
  }
  report('TV app launching unavailable outside webOS',true);
 };
})();
