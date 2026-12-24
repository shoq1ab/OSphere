/* Optional Adult media connections. Sessions stay in this TV app's storage. */
(function(){
 'use strict';
 if(window.OSPHERE_APP_ONLY)return;
 function adult(){return !window.OSphereProfiles||window.OSphereProfiles.adult();}
 if(!adult())return;
 function element(id){return document.getElementById(id);}
 var clients=window.OSphereProviderClients,panel=element('media-sources-overlay');
 var home=element('media-sources-list'),plex=element('media-sources-plex'),emby=element('media-sources-emby');
 var flags=['plex','emby'], names={plex:'Plex',emby:'Emby'};
 var state={},view='',anchor=null,attempt=0,pollTimer=null,refreshTimer=null;
 var serverList=element('media-plex-servers'),plexStatus=element('media-plex-status'),code=element('media-plex-code');
 var embyForm=element('media-emby-form'),address=element('media-emby-address'),username=element('media-emby-user');
 var password=element('media-emby-password'),embyStatus=element('media-emby-status'),signIn=element('media-emby-signin');
 var preview=!!window.OSPHERE_PREVIEW,storePrefix='osphere-media-source-v1:';
 function get(key){try{return window.localStorage.getItem(storePrefix+key);}catch(error){return null;}}
 function put(key,value){
  try{if(value===null)window.localStorage.removeItem(storePrefix+key);else window.localStorage.setItem(storePrefix+key,value);return true;}
  catch(error){return false;}
 }
 var device=null;
 function deviceId(){
  if(device)return device;
  var saved=get('device');
  device=/^osphere-[a-z0-9]{8,80}$/.test(saved||'')?saved:'osphere-'+Date.now().toString(36)+Math.random().toString(36).slice(2);
  if(device!==saved)put('device',device);
  return device;
 }
 function loadSession(provider){
  if(preview)return null;
  try{
   var session=JSON.parse(get(provider)||'null');
   if(!session||!clients.token(session.token)||clients.baseAddress(session.base,provider==='emby')!==session.base||
    typeof session.name!=='string'||typeof session.account!=='string')return null;
   if(session.bases!==undefined&&!(Array.isArray(session.bases)&&session.bases.length<=4&&
    session.bases.every(function(base){return clients.baseAddress(base,false)===base;})))delete session.bases;
   return session;
  }catch(error){return null;}
 }
 flags.forEach(function(provider){
  var session=loadSession(provider);
  state[provider]={session:session,pending:null,lastRequest:0,lastUpdated:0,message:session?'Waiting for library update.':'Disconnected.'};
 });
 function paint(){
  flags.forEach(function(provider){
   var entry=state[provider],label=names[provider],session=entry.session;
   element('media-'+provider+'-summary').textContent=preview?'Connect on the TV to populate your shelves.':
    (session?'Connected to '+session.name+'. ':'')+entry.message+
    (entry.lastUpdated?' Last updated '+new Date(entry.lastUpdated).toLocaleTimeString([],{hour:'numeric',minute:'2-digit'})+'.':'');
   var connect=element('media-'+provider+'-connect');
   connect.textContent=session?'Switch '+label+' connection':'Connect '+label;
   connect.hidden=preview;
   element('media-'+provider+'-refresh').hidden=preview||!session;
   element('media-'+provider+'-disconnect').hidden=preview||!session;
  });
 }
 function publish(provider,kind,items,session){
  if(!window.OSphereModern)return;
  var entry=state[provider];
  window.OSphereModern.setLibrary(items,kind,session&&function(item,done,isCurrent){
   clients.thumbnail(provider,deviceId(),session,item,done,function(){return entry.session===session&&adult()&&isCurrent();});
  },function(item){return item.artwork;},provider);
 }
 function clear(provider,message){
  var entry=state[provider];
  entry.session=null;entry.pending=null;entry.lastUpdated=0;entry.lastRequest=0;entry.message=message;
  publish(provider,'resume',[],null);publish(provider,'latest',[],null);
  syncTimer();paint();
 }
 function refresh(provider,force){
  var entry=state[provider],session=entry.session;
  if(preview||!adult()||!session||entry.pending||document.hidden||(!force&&Date.now()-entry.lastRequest<15000))return;
  var pending={left:2,successful:0,unreachable:0};
  entry.pending=pending;entry.lastRequest=Date.now();entry.message='Updating shelves…';paint();
  ['resume','latest'].forEach(function(kind){
   clients.shelf(provider,deviceId(),session,kind,function(items,status){
    if(entry.pending!==pending||entry.session!==session||!adult())return;
    if(status===401){
     put(provider,null);clear(provider,'Sign-in expired. Connect again.');
     notify(names[provider]+' sign-in expired. Reconnect it in Media Sources.');return;
    }
    if(!status)pending.unreachable++;
    if(items){publish(provider,kind,items,session);pending.successful++;}
    if(--pending.left)return;
    entry.pending=null;
    if(window.OSphereStartup)window.OSphereStartup.mark('sources-ready');
    if(pending.successful===2){entry.lastUpdated=Date.now();entry.message='Shelves updated.';}
    else if(pending.successful===1)entry.message='One shelf could not update.';
    else entry.message='Library unavailable. Try refreshing again.';
    paint();
    if(provider==='plex'&&pending.unreachable===2)relocatePlex(session);
   });
  });
 }
 function notify(message){
  var status=element('status');
  if(status){status.textContent=message;status.className='status-visible';}
 }
 // The saved Plex address stopped answering. Try the server's other addresses once
 // and keep the one that still identifies as the same server.
 var relocating=false;
 function relocatePlex(session){
  var entry=state.plex;
  if(relocating||!Array.isArray(session.bases)||session.bases.length<2)return;
  relocating=true;
  function current(){return entry.session===session&&adult();}
  clients.choosePlex(deviceId(),{id:session.account,token:session.token,name:session.name,bases:session.bases},current,function(found){
   relocating=false;
   if(!found||!current()||found.base===session.base)return;
   if(!put('plex',JSON.stringify(found)))return;
   entry.session=found;entry.lastRequest=0;entry.message='Reconnected to '+found.name+'.';
   refresh('plex',true);
  });
 }
 function refreshAll(){
  if(window.OSphereJellyfinPlayer&&window.OSphereJellyfinPlayer.isOpen())return;
  flags.forEach(function(provider){refresh(provider,false);});
 }
 function syncTimer(){
  var enabled=!preview&&!document.hidden&&adult()&&flags.some(function(provider){return !!state[provider].session;});
  if(enabled&&refreshTimer===null)refreshTimer=setInterval(refreshAll,180000);
  if(!enabled&&refreshTimer!==null){clearInterval(refreshTimer);refreshTimer=null;}
 }
 function stopSignIn(){
  attempt++;
  if(pollTimer!==null){clearTimeout(pollTimer);pollTimer=null;}
  serverList.textContent='';code.textContent='';password.value='';username.value='';
  signIn.disabled=false;
 }
 function show(next){
  view=next;home.hidden=next!=='home';plex.hidden=next!=='plex';emby.hidden=next!=='emby';
  if(next==='home')paint();
 }
 function back(){
  if(view==='home'){
   panel.hidden=true;view='';
   if(anchor)anchor.focus();
   anchor=null;
  }else{
   var previous=view;
   stopSignIn();show('home');element('media-'+previous+'-connect').focus();
  }
 }
 function open(trigger){
  if(!adult()||!panel.hidden)return;
  anchor=trigger||document.activeElement;
  panel.hidden=false;show('home');element('media-sources-close').focus();
 }
 function save(provider,session){
  if(!put(provider,JSON.stringify(session)))return false;
  clear(provider,'Waiting for library update.');
  state[provider].session=session;
  stopSignIn();show('home');
  element('media-'+provider+'-refresh').focus();
  syncTimer();refresh(provider,true);
  return true;
 }
 function beginPlex(){
  if(preview||!adult()||view!=='home')return;
  stopSignIn();show('plex');
  plexStatus.textContent='Requesting a linking code…';element('media-plex-back').focus();
  var requested=attempt;
  function current(){return requested===attempt&&view==='plex'&&adult();}
  clients.plexPin(deviceId(),function(pin){
   if(!current())return;
   if(!pin||!/^\d+$/.test(pin.id||'')||!/^[A-Z0-9]{4}$/i.test(pin.code||'')){
    plexStatus.textContent='Plex did not return a linking code. Go back and try again.';return;
   }
   code.textContent=pin.code;
   plexStatus.textContent='Visit plex.tv/link on your phone or computer and enter this code.';
   var expires=Date.now()+1000*Math.min(300,Number(pin.expiresIn)>0?Number(pin.expiresIn):120);
   function wait(){
    if(!current())return;
    if(Date.now()>=expires){code.textContent='';plexStatus.textContent='Code expired. Go back and request a new one.';return;}
    pollTimer=setTimeout(poll,3000);
   }
   function poll(){
    pollTimer=null;
    if(!current())return;
    if(Date.now()>=expires){wait();return;}
    clients.checkPlexPin(deviceId(),pin.id,function(reply,status){
     if(!current())return;
     var access=reply&&clients.token(reply.authToken);
     if(access){
      code.textContent='';plexStatus.textContent='Finding your Plex servers…';
      clients.servers(deviceId(),access,function(servers){
       if(!current())return;
       if(!servers||!servers.length){plexStatus.textContent='No secure Plex server connections were found for this account.';return;}
       plexStatus.textContent='Choose the Plex server for this TV.';
       var checking=false;
       servers.forEach(function(server){
        var button=document.createElement('button');button.type='button';button.textContent=server.name;
        button.onclick=function(){
         if(checking||!current())return;
         checking=true;plexStatus.textContent='Checking '+server.name+'…';
         clients.choosePlex(deviceId(),server,current,function(session){
          if(!current())return;
          checking=false;
          if(!session){plexStatus.textContent='Could not reach this server over HTTPS. Try again or choose another server.';return;}
          if(!save('plex',session))plexStatus.textContent='The TV could not save this connection.';
         });
        };
        serverList.appendChild(button);
       });
       serverList.firstElementChild.focus();
      });
     }else if(status===404||status===410){
      code.textContent='';plexStatus.textContent='Code expired. Go back and request a new one.';
     }else wait();
    });
   }
   wait();
  });
 }
 function beginEmby(){
  if(preview||!adult()||view!=='home')return;
  stopSignIn();show('emby');address.value=state.emby.session?state.emby.session.base:'';
  embyStatus.textContent='Use an account from your Emby server.';address.focus();
 }
 embyForm.onsubmit=function(event){
  event.preventDefault();
  if(preview||view!=='emby'||!adult()||signIn.disabled)return;
  var server=address.value.trim(),user=username.value.trim(),pass=password.value;
  if(!clients.baseAddress(server,true)){embyStatus.textContent='Enter an HTTPS address or a local Emby server address.';address.focus();return;}
  if(!user){embyStatus.textContent='Enter your Emby username.';username.focus();return;}
  var requested=attempt;
  password.value='';signIn.disabled=true;embyStatus.textContent='Signing in…';
  clients.signinEmby(deviceId(),server,user,pass,function(session,status){
   if(requested!==attempt||view!=='emby'||!adult())return;
   signIn.disabled=false;
   if(!session){
    embyStatus.textContent=status===401||status===403?'Sign-in refused. Check your Emby username and password.':'Could not sign in to this Emby server. Check its address and connection.';
    password.focus();return;
   }
   if(!save('emby',session))embyStatus.textContent='The TV could not save this connection.';
  });
 };
 element('media-sources-close').onclick=back;
 element('media-plex-back').onclick=back;
 element('media-emby-back').onclick=back;
 element('media-plex-connect').onclick=beginPlex;
 element('media-emby-connect').onclick=beginEmby;
 flags.forEach(function(provider){
  element('media-'+provider+'-refresh').onclick=function(){if(view==='home')refresh(provider,true);};
  element('media-'+provider+'-disconnect').onclick=function(){
   if(preview||view!=='home'||!adult())return;
   if(!put(provider,null)){state[provider].message='The TV could not remove this connection.';paint();return;}
   clear(provider,'Disconnected.');element('media-'+provider+'-connect').focus();
  };
 });
 document.addEventListener('keydown',function(event){
  if(!view)return;
  var key=event.key||'';
  if(!key||key==='Unidentified')key={8:'Backspace',9:'Tab',27:'Escape',37:'ArrowLeft',38:'ArrowUp',39:'ArrowRight',40:'ArrowDown',461:'GoBack'}[event.keyCode]||'';
  var active=document.activeElement,input=active&&active.tagName==='INPUT',backKey=key==='Escape'||key==='GoBack'||event.keyCode===461||(key==='Backspace'&&!input);
  var horizontal=key==='ArrowLeft'||key==='ArrowRight';
  if(!backKey&&key!=='Tab'&&(key.indexOf('Arrow')!==0||(input&&horizontal)))return;
  event.preventDefault();event.stopImmediatePropagation();
  if(backKey){back();return;}
  var section=view==='home'?home:view==='plex'?plex:emby;
  var controls=[element('media-sources-close')].concat(Array.prototype.slice.call(section.querySelectorAll('button:not([hidden]):not([disabled]),input')));
  var index=controls.indexOf(active),previous=key==='ArrowUp'||key==='ArrowLeft'||(key==='Tab'&&event.shiftKey);
  var next=index+(previous?-1:1);
  controls[(next+controls.length)%controls.length].focus();
 },true);
 if(!preview){
  // Start after the launcher's first paint and Jellyfin's deferred refresh, not while scripts load.
  syncTimer();setTimeout(refreshAll,3000);
  document.addEventListener('visibilitychange',syncTimer);
  // Once per return to the launcher, after it is back on screen.
  if(window.OSphereStartup&&window.OSphereStartup.onReturn)window.OSphereStartup.onReturn(refreshAll);
  else document.addEventListener('visibilitychange',function(){if(!document.hidden)refreshAll();});
 }
 window.OSphereMediaSources={open:open,isOpen:function(){return !panel.hidden;}};
})();
