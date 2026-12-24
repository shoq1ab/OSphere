/* Load optional local media assets after the launcher shell is ready. */
(function(){
 'use strict';
 if(window.OSPHERE_APP_ONLY)return;
 var preview=!!window.OSPHERE_PREVIEW;
 var runtimeUrl=new URL(document.currentScript.src);
 var profiles=window.OSphereProfiles;
 function assetUrl(name){
  var url=new URL(name,runtimeUrl);
  url.search=runtimeUrl.search;
  return url.href;
 }
 var loaded=Object.create(null);
 function asset(name,stylesheet){
  if(loaded[name])return loaded[name];
  loaded[name]=new Promise(function(resolve,reject){
   var element=document.createElement(stylesheet?'link':'script');
   if(stylesheet){element.rel='stylesheet';element.href=assetUrl(name);}
   else element.src=assetUrl(name);
   element.onload=resolve;
   element.onerror=function(){element.parentNode.removeChild(element);reject(Error('Could not load '+name));};
   document.head.appendChild(element);
  }).catch(function(error){delete loaded[name];throw error;});
  return loaded[name];
 }
 function sources(){
  return asset('provider-clients.js').then(function(){return asset('media-sources.js');});
 }
 function report(){
  var status=document.getElementById('status');
  if(status&&!profiles){status.textContent='Media features could not load.';status.className='status-visible';}
 }
 function hasMediaSource(){
  try{return !!(localStorage.getItem('osphere-media-source-v1:plex')||localStorage.getItem('osphere-media-source-v1:emby'));}
  catch(error){return false;}
 }
 window.OSphereMediaRuntime={
  sources:sources,
  player:function(){
   return Promise.all([asset('jellyfin-player.css',true),asset('jellyfin-formats.js'),asset('jellyfin-controls.js')])
    .then(function(){return asset('jellyfin-player.js');});
  },
  library:function(){return Promise.all([asset('jellyfin-library.css',true),asset('jellyfin-library.js')]);}
 };
 // Start optional media only after the first frame is on screen, so parsing these
 // scripts and building their controls never delays the first focusable tile.
 function afterFirstFrame(fn){
  var start=function(){setTimeout(fn,0);};
  if(window.requestAnimationFrame)window.requestAnimationFrame(start);else start();
 }
 afterFirstFrame(function(){
  if(!profiles||profiles.adult()){
   if(!preview)asset('direct-jellyfin.js').catch(report);
   if(!preview&&hasMediaSource())sources().catch(report);
  }else{
   asset('kids-shelf.js').then(function(){
    var config=(window.OSPHERE_LAYOUT||{}).profiles;
    if(!preview&&config&&config.kidsJellyfin) return asset('direct-jellyfin.js');
   }).catch(report);
  }
 });
})();
