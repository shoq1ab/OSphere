/* Adult app library and native LG settings shortcuts. Keep the TV runtime ES5-compatible. */
(function(){
 'use strict';
 function adult(){return !window.OSphereProfiles||window.OSphereProfiles.adult();}
 if(!adult())return;

 function element(id){return document.getElementById(id);}
 var layout=window.OSPHERE_LAYOUT||{};
 var snapshot=window.OSPHERE_APP_INVENTORY;
 var appSnapshot=snapshot&&Array.isArray(snapshot.apps)?snapshot:null;
 var inputsOverlay=element('tv-inputs-overlay'),inputChoices=element('tv-input-choices');
 var inputsStatus=element('tv-inputs-status'),nativeInputs=element('tv-inputs-native'),refreshInputsButton=element('tv-inputs-refresh');
 var inputReturn='',inputSession=0,inputLoading=false,inputLaunch=null;
 var appsOverlay=element('os-tv-apps-overlay'),settingsOverlay=element('tv-settings-overlay');
 var appChoices=element('os-tv-app-choices'),appToolbar=element('tv-app-toolbar');
 var appsTitle=element('os-tv-apps-title'),browsePanel=element('tv-app-browse');
 var searchPanel=element('tv-search-panel'),searchKeys=element('tv-search-keys');
 var orderPanel=element('tv-favorites-panel'),orderList=element('tv-favorites-list');
 var morePanel=element('tv-app-more-panel'),moreButton=element('tv-app-more');
 var edit=element('tv-app-edit'),reorder=element('tv-app-order');
 var favoritesStore=window.OSphereFavorites;
 var query='',editing=false,selectedFavorite='',appButtons=[];
 var settingChoices=element('tv-setting-choices'),settingToolbar=element('tv-settings-toolbar');
 var appStatus=element('tv-app-status'),settingsFeedback=element('tv-settings-feedback');
 var refreshButton=element('tv-app-refresh'),settingsButton=element('tv-settings-open');
 var networkIcon=element('tv-network-indicator'),networkStatus=element('tv-network-status');
 var appearance=element('appearance-open'),easyApps=element('tv-app-library-header');
 var appService='luna://com.webos.applicationManager';
 var homeChooser='luna://org.webosbrew.homechooser.service';
 var view='',returnFocus=null,returnToApps=false,fetching=false,lastRefresh=0,lastNetworkCheck=0;
 var settingsHint=settingsFeedback.textContent;
 var settingsId='com.palm.app.settings';
 var allowedTargets={all:null,picture:'picture',sound:'sound',network:'network'};
 var favorites=(layout.tiles||[]).map(function(tile){return {id:tile.appId,title:tile.label};});
 var apps=null,appsById=null,appRows=Object.create(null);
 var source=appSnapshot?'Last saved TV scan':'Saved shortcuts';
 var live=false;

 function normalizeApps(list,requireVisible){
  if(!Array.isArray(list))return [];
  var seen=Object.create(null);
  return list.filter(function(app){
   if(!app||typeof app.id!=='string'||!/^[a-zA-Z0-9._-]{2,110}$/.test(app.id)||
      app.id==='com.afs.oledlauncher'||app.visible===false||(requireVisible&&app.visible!==true)||
      app.lptype==='bookmark'||seen[app.id])return false;
   seen[app.id]=true;
   return true;
  }).map(function(app){
   var title=String(app.title||app.id).trim().slice(0,84)||app.id;
   return {id:app.id,title:title,searchTitle:title.toLowerCase()};
  }).sort(function(a,b){return a.title.localeCompare(b.title)||a.id.localeCompare(b.id);});
 }

 // These calls use the platform's app bridge and never send inventory off the TV.
 function readTV(service,method,done){
  var Bridge=window.WebOSServiceBridge||window.PalmServiceBridge;
  if(!Bridge&&typeof PalmServiceBridge!=='undefined')Bridge=PalmServiceBridge;
  if(window.OSPHERE_PREVIEW||!adult()||(!Bridge&&!(window.webOS&&window.webOS.service))){done(null);return;}
  var request=null,finished=false,timer=setTimeout(function(){complete(null);},6000);
  function complete(reply){
   if(finished)return;
   finished=true;clearTimeout(timer);
   if(request&&typeof request.cancel==='function'){try{request.cancel();}catch(error){}}
   done(reply&&reply.returnValue===true?reply:null);
  }
  try{
   if(Bridge){
    request=new Bridge();
    request.onservicecallback=function(message){
     var reply;
     try{reply=JSON.parse(message);}catch(error){reply=null;}
     complete(reply);
    };
    request.call(service+'/'+method,'{}');
   }else{
    request=window.webOS.service.request(service,{method:method,parameters:{},onSuccess:complete,onFailure:function(){complete(null);}});
   }
  }catch(error){complete(null);}
 }

 function replaceApps(list,requireVisible){
  apps=normalizeApps(list,requireVisible);
  appsById=Object.create(null);
  apps.forEach(function(app){appsById[app.id]=app;});
 }
 function ensureApps(){
  if(apps===null)replaceApps(appSnapshot?appSnapshot.apps:favorites,false);
 }
 function find(id){ensureApps();return appsById[id]||null;}
 function mediaApp(provider){
  if(provider!=='plex'&&provider!=='emby')return null;
  var known=provider==='plex'?find('cdp-30')||find('com.plexapp.plex'):find('emby')||find('com.emby.emby');
  if(known)return known;
  var matches=apps.filter(function(app){
   var title=app.searchTitle;
   return title===provider||(provider==='plex'&&title.indexOf('plex:')===0);
  });
  return matches.length===1?matches[0]:null;
 }
 function appMatches(){
  ensureApps();
  var needle=query.trim().toLowerCase();
  if(!needle)return apps;
  return apps.filter(function(app){return app.searchTitle.indexOf(needle)>=0;});
 }
 function statusText(total){
  if(total===undefined)total=appMatches().length;
  var term=query.trim(),count=total+(total===1?' app':' apps');
  var text=term?(total?count:'No apps')+' matching “'+term+'”':source+' · '+count;
  if(editing)text+=' · Select an app to pin or unpin it.';
  if(fetching)return text+' · Checking the TV…';
  if(!term&&!live&&appSnapshot&&appSnapshot.scannedAt){
   var date=new Date(appSnapshot.scannedAt);
   if(!isNaN(date.getTime()))text+=' · '+date.toLocaleDateString();
  }
  if(!live&&!appSnapshot&&!window.OSPHERE_PREVIEW)text+=' · Scan this TV in Local Control to include its installed apps.';
  return text;
 }
 function createAppButton(app){
  var button=document.createElement('button');
  button.type='button';button.className='tv-library-app';button.setAttribute('data-app-id',app.id);
  button.title=app.title;
  button.appendChild(window.OSphereAppIcons.paint(button,app.id,app.title,false,false,true));
  button.appendChild(document.createElement('span'));
  button.onclick=launchFromLibrary;
  return button;
 }
 function paintApps(){
  var active=document.activeElement,matches=appMatches();
  var oldId=appChoices.contains(active)?active.getAttribute('data-app-id'):null;
  appStatus.textContent=statusText(matches.length);
  Object.keys(appRows).forEach(function(id){
   var row=appRows[id],app=find(id);
   if(app&&app.title===row.title)return;
   window.OSphereAppIcons.release(row);
   appChoices.removeChild(row);
   delete appRows[id];
  });
  var restore=null,cursor=appChoices.firstElementChild;
  appButtons=[];
  for(var i=0;i<matches.length;i++){
   var app=matches[i],button=appRows[app.id];
   if(!button)button=appRows[app.id]=createAppButton(app);
   updateAppLabel(button,app);
   if(button!==cursor)appChoices.insertBefore(button,cursor);
   cursor=button.nextElementSibling;
   if(button.hidden)button.hidden=false;
   appButtons.push(button);
   if(oldId===app.id)restore=button;
  }
  while(cursor){
   if(!cursor.hidden)cursor.hidden=true;
   cursor=cursor.nextElementSibling;
  }
  appChoices.hidden=!matches.length;
  if(oldId&&view==='apps'&&(!restore||restore!==document.activeElement)){
   (restore||appButtons[0]||element('tv-app-search')).focus();
  }
 }
 function updateAppLabel(button,app){
  var pinned=editing&&favoritesStore.has(app.id);
  if(editing){
   var pressed=String(pinned),description=(pinned?'Unpin ':'Pin ')+app.title;
   if(button.getAttribute('aria-pressed')!==pressed)button.setAttribute('aria-pressed',pressed);
   if(button.getAttribute('aria-label')!==description)button.setAttribute('aria-label',description);
  }else if(button.hasAttribute('aria-pressed')){
   button.removeAttribute('aria-pressed');
   button.removeAttribute('aria-label');
  }
  var title=app.title+(pinned?' · Pinned':'');
  if(button.lastChild.textContent!==title)button.lastChild.textContent=title;
 }
 function launchFromLibrary(){
  if(!adult()||view!=='apps')return;
  var id=this.getAttribute('data-app-id');
  var app=find(id);
  if(!app)return;
  if(editing){
   var message=favoritesStore.toggle(app);
   updateAppLabel(this,app);
   if(message)appStatus.textContent=message;
   else appStatus.textContent=statusText();
   return;
  }
  window.OSphereLaunchApp(id,function(message,failed){
   appStatus.textContent=failed?'Unable to open this app. Try More → Refresh apps.':message;
  },function(){
   if(view==='apps')closeView();
   if(window.OSphereModern)window.OSphereModern.trackApp(id);
  });
 }
 function refreshApps(){
  if(fetching||!adult()||window.OSPHERE_PREVIEW)return;
  fetching=true;lastRefresh=Date.now();
  if(view==='apps')appStatus.textContent=statusText();
  function complete(list,requiresVisibility){
   fetching=false;
   if(!adult())return;
   if(Array.isArray(list)){
    replaceApps(list,requiresVisibility);
    source='Installed on this TV';live=true;
    if(view==='apps')paintApps();
    if(window.OSphereModern)window.OSphereModern.refreshRecentApps();
   }else{
    if(live)source='Last app list from this TV';
    appStatus.textContent=statusText()+(appSnapshot||live?' · Live app list unavailable.':'');
   }
  }
  function nativeList(){
   readTV(appService,'listLaunchPoints',function(reply){complete(reply&&reply.launchPoints,false);});
  }
  if(layout.liveHomeChooserApps!==true){nativeList();return;}
  readTV(homeChooser,'getInfo',function(info){
   if(!info||info.root!==true||info.permitted!==true||!(info.apiVersion>=1)){nativeList();return;}
   var useLaunchPoints=info.apiVersion>=2;
   readTV(homeChooser,useLaunchPoints?'listLaunchPoints':'listApps',function(reply){
    var list=reply&&(useLaunchPoints?reply.launchPoints:reply.apps);
    if(Array.isArray(list)&&(useLaunchPoints||!list.length||list.some(function(app){return app&&typeof app.visible==='boolean';})))complete(list,!useLaunchPoints);
    else nativeList();
   });
  });
 }

 // Reuse the verified port number to select the corresponding native HDMI app.
 function inputRecords(list,isLive){
  var ports=Object.create(null);
  (Array.isArray(list)?list:[]).forEach(function(record){
   if(!record)return;
   var id=isLive?record.inputId:record.id,match=typeof id==='string'&&/^HDMI_([1-9][0-9]?)$/.exec(id);
   if(!match||ports[id])return;
   var appId='com.webos.app.hdmi'+match[1];
   if(isLive&&record.id!==appId)return;
   var text=isLive?record.label:record.name;
   var name=typeof text==='string'?text.trim().slice(0,60):'';
   var params=record.params,isDeviceId=isLive&&params&&params.id==='uniqueId'&&typeof params.value==='string'&&/^[0-9]{1,32}$/.test(params.value);
   ports[id]={id:id,port:Number(match[1]),appId:appId,name:name||'HDMI '+match[1],
    connected:record.connected,active:isLive&&record.activate===true,signal:isLive?record.signal:null,
    params:isDeviceId?{id:'uniqueId',value:params.value}:null};
  });
  return Object.keys(ports).map(function(id){return ports[id];}).sort(function(a,b){return a.port-b.port;});
 }
 var savedInputs=snapshot&&Array.isArray(snapshot.inputs)?inputRecords(snapshot.inputs,false):null;
 var scanDate=snapshot&&snapshot.scannedAt?new Date(snapshot.scannedAt):null;
 function paintInputs(inputs,liveSource){
  var active=document.activeElement;
  var oldId=inputChoices.contains(active)?active.getAttribute('data-input-id'):null;
  var restore=null;
  inputChoices.textContent='';
  (inputs||[]).forEach(function(input){
   var button=document.createElement('button'),label=document.createElement('span'),name=document.createElement('strong'),status=document.createElement('small');
   var icon=document.createElement('img');icon.src='icons/hdmi.svg';icon.alt='';
   var port='HDMI '+input.port;
   name.textContent=input.name===port?port:port+' · '+input.name;
   var state=input.connected===true?'Device connected':input.connected===false?'No device detected':'Connection unknown';
   if(input.signal===true)state='Signal detected';
   if(input.signal===false&&input.connected===true)state='Device connected · No signal';
   status.textContent=(input.active?'Active · ':'')+state;
   button.type='button';button.setAttribute('data-input-id',input.id);
   label.appendChild(name);label.appendChild(status);
   button.appendChild(icon);button.appendChild(label);inputChoices.appendChild(button);
   button.onclick=function(){switchInput(input.appId,input.params);};
   if(input.id===oldId)restore=button;
  });
  var date=scanDate&&!isNaN(scanDate.getTime())?' · '+scanDate.toLocaleDateString():'';
  if(liveSource)inputsStatus.textContent=inputs.length?'Live HDMI status from this TV.':'This TV reported no HDMI inputs.';
  else if(savedInputs)inputsStatus.textContent=inputs.length?'Last saved TV scan'+date+'.':'The last scan reported no HDMI inputs.';
  else inputsStatus.textContent='Scan this TV in Local Control and rebuild to add its HDMI ports. You can also open LG Inputs.';
  if(oldId)(restore||nativeInputs).focus();
 }
 function refreshInputs(){
  if(view!=='inputs'||!adult()||window.OSPHERE_PREVIEW||layout.liveHomeChooserApps!==true||inputLoading||inputLaunch)return;
  inputLoading=true;
  var requested=inputSession;
  inputsStatus.textContent='Checking HDMI inputs on the TV…';
  function current(){return view==='inputs'&&inputSession===requested&&adult();}
  function complete(reply){
   if(!current())return;
   inputLoading=false;
   var launchStatus=inputLaunch&&inputsStatus.textContent;
   if(reply&&Array.isArray(reply.inputs))paintInputs(inputRecords(reply.inputs,true),true);
   else{
    paintInputs(savedInputs,false);
    inputsStatus.textContent='Live status unavailable. '+inputsStatus.textContent;
   }
   if(launchStatus)inputsStatus.textContent=launchStatus;
  }
  readTV(homeChooser,'getInfo',function(reply){
   if(!current())return;
   if(reply&&reply.root===true&&reply.permitted===true&&reply.apiVersion>=2)readTV(homeChooser,'listInputs',complete);
   else complete(null);
  });
 }
 function switchInput(id,params,alternate){
  if(view!=='inputs'||!adult()||inputLaunch)return;
  if(window.OSPHERE_PREVIEW){inputsStatus.textContent='Preview mode. Input switching is disabled.';return;}
  var request={};
  inputLaunch=request;
  inputsStatus.textContent='Opening input…';
  function current(){return inputLaunch===request&&view==='inputs'&&adult();}
  request.timer=setTimeout(function(){
   if(!current())return;
   inputLaunch=null;
   inputsStatus.textContent='The TV did not confirm the switch. Press Inputs on your LG remote if needed.';
  },5000);
  function failed(message,didFail){
   if(!didFail||!current())return;
   clearTimeout(request.timer);inputLaunch=null;
   if(alternate)switchInput(alternate,null);
   else inputsStatus.textContent='Could not open this input. Try Open LG Inputs or use the Inputs button on your remote.';
  }
  window.OSphereLaunchApp(id,failed,function(){
   if(!current())return;
   inputReturn='';closeAll();
  },params);
 }
 function openInputs(){
  if((view&&view!=='more'&&view!=='settings')||modalBlocked())return;
  inputReturn=view;
  if(!view)returnFocus=document.activeElement;
  appsOverlay.hidden=true;settingsOverlay.hidden=true;
  view='inputs';inputsOverlay.hidden=false;
  refreshInputsButton.hidden=window.OSPHERE_PREVIEW||layout.liveHomeChooserApps!==true;
  paintInputs(savedInputs,false);
  (inputChoices.firstElementChild||nativeInputs).focus();
  refreshInputs();
 }
 function modalBlocked(){
  var pair=element('jf-pair-overlay');
  var profiles=element('profiles-setup');
  return !adult()||(pair&&pair.style.display==='flex')||(profiles&&!profiles.hidden)||
   document.body.classList.contains('appearance-active')||!element('jf-details-overlay').hidden||
   (window.OSphereMediaSources&&window.OSphereMediaSources.isOpen());
 }
 function showAppsView(next){
  view=next;
  browsePanel.hidden=next!=='apps';
  searchPanel.hidden=next!=='search';
  orderPanel.hidden=next!=='order';
  morePanel.hidden=next!=='more';
  appsOverlay.classList.toggle('tv-app-more-open',next==='more');
  var titles={search:'Search apps',order:'Reorder favorites',more:'More app actions'};
  appsTitle.textContent=titles[next]||(editing?'Edit favorites':'All Apps');
  if(next==='apps')paintApps();
 }
 function showAppOverlay(){
  returnFocus=document.activeElement;query='';editing=false;
  updateEditButton();
  appsOverlay.hidden=false;
 }
 function openApps(){
  if(view||modalBlocked())return;
  showAppOverlay();
  showAppsView('apps');
  (appButtons[0]||element('tv-app-search')).focus();
  if(Date.now()-lastRefresh>15000)refreshApps();
 }
 function closeView(){
  if(view==='inputs'){
   inputSession++;inputLoading=false;
   if(inputLaunch){clearTimeout(inputLaunch.timer);inputLaunch=null;}
   inputsOverlay.hidden=true;
   var previousView=inputReturn;inputReturn='';
   if(previousView){
    view=previousView;
    if(view==='more'){appsOverlay.hidden=false;element('tv-app-inputs').focus();}
    else{settingsOverlay.hidden=false;element('tv-settings-inputs').focus();}
    return;
   }
  }
  if(view==='search'||view==='order'||view==='more'){
   var previous=view;
   showAppsView('apps');
   if(previous==='search')(appButtons[0]||element('tv-app-search')).focus();
   else (previous==='order'?reorder:moreButton).focus();
   return;
  }
  if(view==='settings'&&returnToApps){
   settingsOverlay.hidden=true;appsOverlay.hidden=false;
   returnToApps=false;
   showAppsView('more');element('tv-app-settings').focus();
   return;
  }
  appsOverlay.hidden=true;settingsOverlay.hidden=true;view='';
  if(returnFocus)returnFocus.focus();
  returnFocus=null;
 }
 function updateEditButton(){
  edit.setAttribute('aria-pressed',String(editing));
  edit.textContent=editing?'Done editing':'Edit favorites';
  reorder.hidden=!editing;
 }
 function setQuery(value){
  query=value.slice(0,48);
  element('tv-search-query').textContent=query?'Search for “'+query+'”':'Enter an app name';
 }
 function showSearch(){
  if(!searchKeys.firstChild){
   'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789 '.split('').forEach(function(letter){
    var button=document.createElement('button');
    button.type='button';button.textContent=letter===' '?'Space':letter;
    button.onclick=function(){if(view==='search'&&adult())setQuery(query+letter);};
    searchKeys.appendChild(button);
   });
  }
  showAppsView('search');setQuery(query);searchKeys.firstChild.focus();
 }
 function openSearch(){
  if(view==='apps'&&adult())showSearch();
 }
 function searchFromHome(){
  if(view||modalBlocked())return;
  showAppOverlay();
  showSearch();
  if(Date.now()-lastRefresh>15000)refreshApps();
 }
 function paintOrder(message){
  var list=favoritesStore.list(),active=document.activeElement;
  var oldId=orderList.contains(active)?active.getAttribute('data-app-id'):null;
  var at=list.map(function(tile){return tile.appId;}).indexOf(selectedFavorite),selected=null,restore=null;
  if(at<0&&list.length){at=0;selectedFavorite=list[0].appId;}
  orderList.textContent='';
  list.forEach(function(tile,index){
   var button=document.createElement('button');
   button.type='button';button.setAttribute('data-app-id',tile.appId);
   button.setAttribute('aria-pressed',String(index===at));
   button.textContent=(index+1)+'. '+tile.label;
   button.onclick=function(){
    if(view!=='order'||!adult())return;
    selectedFavorite=tile.appId;
    paintOrder();
    var tools=visibleButtons(element('tv-favorites-toolbar'));
    if(tools.length)tools[0].focus();
   };
   orderList.appendChild(button);
   if(tile.appId===oldId)restore=button;
   if(index===at)selected=button;
  });
  element('tv-favorite-earlier').disabled=at<=0;
  element('tv-favorite-later').disabled=at<0||at>=list.length-1;
  element('tv-favorite-remove').disabled=list.length<=1;
  element('tv-favorites-status').textContent=message||(at>=0?list[at].label+' · '+(at+1)+' of '+list.length:'Select a favorite to change its position.');
  if(oldId||(active&&active.disabled))(restore||selected||element('tv-favorite-back')).focus();
 }
 function editOrder(action){
  if(view!=='order'||!adult())return;
  var message=action();
  paintOrder(message);
 }
 function closeAll(){
  returnToApps=false;
  closeView();
 }
 function openSettings(){
  if((view&&view!=='more')||modalBlocked())return;
  returnToApps=view==='more';
  if(returnToApps)appsOverlay.hidden=true;
  else returnFocus=document.activeElement;
  view='settings';settingsOverlay.hidden=false;
  settingsFeedback.textContent=settingsHint;
  var jellyfin=element('jf-pair'),jellyfinButton=element('tv-settings-jellyfin');
  jellyfinButton.hidden=!jellyfin;
  element('tv-settings-media-sources').hidden=!!window.OSPHERE_APP_ONLY;
  if(jellyfin)jellyfinButton.textContent=jellyfin.textContent;
  settingChoices.firstElementChild.focus();
  checkNetwork();
 }
 function networkState(state,text){
  networkIcon.setAttribute('data-state',state);
  settingsButton.setAttribute('aria-label','TV Settings · '+text);
  settingsButton.title=text;
  networkStatus.textContent=text;
 }
 function checkNetwork(){
  if(window.OSPHERE_APP_ONLY&&view!=='settings')return;
  if(!adult()||window.OSPHERE_PREVIEW||document.hidden||Date.now()-lastNetworkCheck<5000)return;
  lastNetworkCheck=Date.now();
  readTV('luna://com.palm.connectionmanager','getStatus',function(reply){
   if(window.OSphereStartup)window.OSphereStartup.mark('network-checked');
   if(!adult())return;
   if(!reply||typeof reply.isInternetConnectionAvailable!=='boolean'){
    networkState('unknown','TV network status unavailable');return;
   }
   var wired=reply.wired&&reply.wired.state==='connected';
   var wifi=reply.wifi&&reply.wifi.state==='connected';
   if(reply.isInternetConnectionAvailable)networkState('online',wired?'Ethernet connected':wifi?'Wi-Fi connected':'TV online');
   else if(wired||wifi)networkState('limited',wired?'Ethernet connected · No internet':'Wi-Fi connected · No internet');
   else if(reply.wired&&reply.wired.state==='disconnected'&&reply.wifi&&reply.wifi.state==='disconnected')networkState('offline','TV network disconnected');
   else networkState('limited','TV internet unavailable');
  });
 }
 function launchSetting(){
  if(!adult()||view!=='settings')return;
  var key=this.getAttribute('data-tv-setting');
  if(!Object.prototype.hasOwnProperty.call(allowedTargets,key))return;
  var target=allowedTargets[key],label=this.textContent;
  window.OSphereLaunchApp(settingsId,function(message,failed){
   settingsFeedback.textContent=failed?'LG settings could not open. Press Settings on your LG remote.':message;
  },function(){
   settingsFeedback.textContent='Requested '+label+'. If this page stays open, press Settings on your LG remote.';
  },target?{target:target}:null);
 }
 function visibleButtons(host){
  return Array.prototype.slice.call(host.querySelectorAll('button:not([hidden]):not([disabled])'));
 }
 function handleModalKey(event){
  if(!view)return;
  var key=event.key;
  if(!key||key==='Unidentified')key={8:'Backspace',9:'Tab',27:'Escape',37:'ArrowLeft',38:'ArrowUp',39:'ArrowRight',40:'ArrowDown',461:'GoBack'}[event.keyCode]||'';
  if(view==='search'&&adult()&&event.keyCode!==461&&!event.ctrlKey&&!event.altKey&&!event.metaKey){
   if(key==='Backspace'||key.length===1){
    event.preventDefault();event.stopImmediatePropagation();
    setQuery(key==='Backspace'?query.slice(0,-1):query+key);return;
   }
  }
  var back=key==='Escape'||key==='Backspace'||key==='GoBack'||event.keyCode===461;
  if(!back&&key!=='Tab'&&key.indexOf('Arrow')!==0)return;
  event.preventDefault();event.stopImmediatePropagation();
  if(back){closeView();return;}
  var groups={
   apps:[appToolbar,appChoices,4],
   settings:[settingToolbar,settingChoices,2],
   inputs:[element('tv-inputs-toolbar'),inputChoices,2],
   search:[element('tv-search-toolbar'),searchKeys,8],
   order:[element('tv-favorites-toolbar'),orderList,1],
   more:[element('tv-app-more-toolbar'),element('tv-app-more-choices'),1]
  };
  var group=groups[view],toolbar=visibleButtons(group[0]),grid=view==='apps'?appButtons:visibleButtons(group[1]);
  var columns=group[2],focused=document.activeElement,target=null;
  if(key==='Tab'){
   var all=toolbar.concat(grid),at=all.indexOf(focused),direction=event.shiftKey?-1:1;
   target=all[(at+direction+all.length)%all.length];
  }else{
   var index=grid.indexOf(focused),tool=toolbar.indexOf(focused);
   if(tool>=0){
    if(key==='ArrowLeft')target=toolbar[tool-1];
    if(key==='ArrowRight')target=toolbar[tool+1];
    if(key==='ArrowDown')target=grid[Math.min(tool,grid.length-1)];
   }else if(index>=0){
    if(key==='ArrowUp')target=index>=columns?grid[index-columns]:toolbar[Math.min(index,toolbar.length-1)];
    if(key==='ArrowDown')target=grid[index+columns]||grid[Math.min(index+columns,grid.length-1)];
    if(key==='ArrowLeft'&&index%columns!==0)target=grid[index-1];
    if(key==='ArrowRight'&&index%columns!==columns-1)target=grid[index+1];
   }else target=toolbar[0]||grid[0];
  }
  if(target)target.focus();
 }

 element('os-tv-apps').onclick=openApps;
 easyApps.hidden=!document.body.classList.contains('theme-easy-read');
 easyApps.onclick=openApps;
 settingsButton.onclick=openSettings;
 element('tv-app-settings').onclick=openSettings;
 element('tv-app-inputs').onclick=openInputs;
 element('tv-settings-inputs').onclick=openInputs;
 element('tv-inputs-close').onclick=closeView;
 refreshInputsButton.onclick=refreshInputs;
 nativeInputs.onclick=function(){switchInput('com.webos.app.inputpicker',null,'com.webos.app.inputmgr');};
 element('tv-app-search').onclick=openSearch;
 element('tv-search-done').onclick=closeView;
 element('tv-search-delete').onclick=function(){setQuery(query.slice(0,-1));};
 element('tv-search-clear').onclick=function(){setQuery('');};
 edit.onclick=function(){
  if(view!=='apps'||!adult())return;
  editing=!editing;updateEditButton();showAppsView('apps');
 };
 reorder.onclick=function(){
  if(view!=='apps'||!editing||!adult())return;
  selectedFavorite='';
  showAppsView('order');paintOrder();
  (orderList.firstElementChild||element('tv-favorite-back')).focus();
 };
 element('tv-favorite-earlier').onclick=function(){editOrder(function(){return favoritesStore.move(selectedFavorite,-1);});};
 element('tv-favorite-later').onclick=function(){editOrder(function(){return favoritesStore.move(selectedFavorite,1);});};
 element('tv-favorite-remove').onclick=function(){
  editOrder(function(){return favoritesStore.toggle({id:selectedFavorite});});
 };
 element('tv-favorite-reset').onclick=function(){
  editOrder(function(){return favoritesStore.reset();});
 };
 element('tv-favorite-back').onclick=closeView;
 element('tv-app-close').onclick=closeView;
 moreButton.onclick=function(){
  if(view!=='apps'||!adult())return;
  showAppsView('more');
  element('tv-app-more-back').focus();
 };
 element('tv-app-more-back').onclick=closeView;
 element('tv-settings-close').onclick=closeView;
 refreshButton.hidden=!!window.OSPHERE_PREVIEW;
 refreshButton.onclick=function(){
  closeView();
  refreshApps();
 };
 visibleButtons(settingChoices).forEach(function(button){
  if(button.hasAttribute('data-tv-setting'))button.onclick=launchSetting;
 });
 element('tv-settings-appearance').onclick=function(){
  if(!adult())return;
  var trigger=returnFocus||settingsButton;
  closeAll();trigger.focus();appearance.click();
 };
 element('tv-settings-media-sources').onclick=function(){
  var runtime=window.OSphereMediaRuntime,button=this;
  if(!adult()||view!=='settings'||!runtime||button.disabled)return;
  button.disabled=true;
  runtime.sources().then(function(){
   button.disabled=false;
   if(!adult()||view!=='settings')return;
   var trigger=returnFocus||settingsButton;
   closeAll();window.OSphereMediaSources.open(trigger);
  }).catch(function(){
   button.disabled=false;
   if(view==='settings'){settingsFeedback.textContent='Could not open media sources. Try again.';button.focus();}
  });
 };
 element('tv-settings-jellyfin').onclick=function(){
  if(!adult())return;
  var pair=element('jf-pair');if(!pair)return;
  closeAll();pair.click();
 };
 document.addEventListener('keydown',handleModalKey,true);
 if(!window.OSPHERE_PREVIEW){
  // Once per return to the launcher, after it is back on screen.
  if(window.OSphereStartup&&window.OSphereStartup.onReturn)window.OSphereStartup.onReturn(checkNetwork);
  else document.addEventListener('visibilitychange',function(){if(!document.hidden)checkNetwork();});
  window.addEventListener('online',checkNetwork);
  window.addEventListener('offline',checkNetwork);
  // The network indicator is not needed for the first frame; ask the TV after it.
  setTimeout(checkNetwork,1200);
 }
 window.OSphereAppLibrary={openApps:openApps,searchApps:searchFromHome,openInputs:openInputs,find:find,mediaApp:mediaApp};
})();
