/* OSphere Home — autonomous Jellyfin updates on LG webOS.
   No Mac companion, listener, API key, or user password in the IPK.
   Jellyfin Quick Connect pairs the TV once; Jellyfin issues an account-scoped token
   retained in this app's localStorage. Compatible with older webOS Chromium. */
(function(){
 'use strict';
 if(window.OSPHERE_APP_ONLY)return;
 var cfg=window.OSPHERE_DIRECT||null;
 var layout=window.OSPHERE_LAYOUT||{};
 if(window.OSPHERE_PREVIEW)return;
 var profiles=window.OSphereProfiles,kidsMode=!!(profiles&&!profiles.adult());
 var kidsScope=layout.profiles&&layout.profiles.kidsJellyfinScope;
 if(kidsMode&&(!layout.profiles||layout.profiles.kidsJellyfin!==true||!/^[a-f0-9]{64}$/.test(kidsScope)))return;
 var heroMode=!kidsMode&&layout.jellyfinHero==='latest'?'latest':'resume';
 var showMediaBanner=kidsMode||layout.jellyfinHero!=='theme';
 var feature=kidsMode?document.querySelector('.kids-hero'):document.getElementById('jellyfin-feature');
 if(!feature)return;
 var kidsActive=false,kidsTitle,kidsGreeting,kidsSource,kidsFallback=null;
 if(kidsMode){
  kidsTitle=document.getElementById('kids-title');
  kidsGreeting=document.getElementById('kids-greeting');
  kidsSource=document.getElementById('kids-hero-source');
 }
 // The packaged address is a convenience for existing installations.
 var adultAddressKey='osphere-jf-server-v1';
 var addressKey=kidsMode?'osphere-jf-kids-server-v1:'+kidsScope:adultAddressKey;
 var liveKey='osphere-jf-live-v1';
 var sessionPrefix=kidsMode?'osphere-jf-kids-session-v1:'+kidsScope+':':'osphere-jf-session-v1:';
 function serverAddress(raw){
  try{
   var parsed=new URL(String(raw||'').trim());
   if((parsed.protocol!=='http:'&&parsed.protocol!=='https:')||!parsed.hostname||
      parsed.username||parsed.password||parsed.search||parsed.hash)return '';
   return parsed.href.replace(/\/+$/,'');
  }catch(e){return '';}
 }
 var base=serverAddress(storeGet(addressKey))||(kidsMode&&serverAddress(storeGet(adultAddressKey)))||serverAddress(cfg&&cfg.serverUrl);
 var key=sessionPrefix+base;
 var deviceKey=kidsMode?'osphere-jf-kids-device-v1:'+kidsScope:'osphere-jf-device-v1';
 var session=null,fetching=false,lastFetch=0,currentBlob=null,generation=0;
 var currentArtworkKey=null,refreshTimer=null;
 var dialogView='',refreshFeedback='',nameLookup=null;
 var activeItem=null,launchPending=false;
 var tvTheme=/layout-osphere-tv|os-reference/.test(document.body.className);
 var heroRequest=0;
 var refreshInterval=180000; // Regular live update, no desktop runtime required.
 function videoItem(item){return item&&item.Id&&
  (item.MediaType==='Video'||item.Type==='Movie'||item.Type==='Episode'||item.Type==='Video')&&!item.IsFolder;}
 function launchJellyfin(){if(window.OSphereLaunchJellyfin)window.OSphereLaunchJellyfin();}
 function status(message){var x=document.getElementById(kidsMode?'kids-status':'status');if(x){x.textContent=message;if(!kidsMode)x.className='status-visible';}}
 function handoffPlayback(item,ticksAt){
  if(launchPending||(window.OSphereProfiles&&!window.OSphereProfiles.adult()))return;
  if(!session||!videoItem(item)){launchJellyfin();return;}
  launchPending=true;
  var currentSession=session,finished=false;
  // The official webOS app does not currently advertise a title deep link.
  // A remote PlayNow request works only when Jellyfin already has a reachable
  // remote-controllable webOS session for this same user. Do not target phones,
  // browsers, or an ambiguous selection of TVs.
  function finish(){if(finished||session!==currentSession||(window.OSphereProfiles&&!window.OSphereProfiles.adult()))return;finished=true;launchPending=false;launchJellyfin();}
  status('Opening Jellyfin…');
  request('/Sessions?activeWithinSeconds=300','GET',null,session.token,null,function(err,sessions){
   if(session!==currentSession||(window.OSphereProfiles&&!window.OSphereProfiles.adult()))return;
   if(err||!Array.isArray(sessions)){finish();return;}
   var matches=sessions.filter(function(s){
    if(!s||!s.Id||!s.UserId||String(s.UserId).toLowerCase()!==String(session.userId).toLowerCase())return false;
    var id=String(s.Client||'')+' '+String(s.DeviceName||'')+' '+String(s.DeviceId||'');
    var tv=/webos|web os|lg tv|lg smart|oled[0-9]/i.test(id);
    return tv&&s.SupportsRemoteControl===true&&s.SupportsMediaControl===true;
   });
   if(matches.length!==1){finish();return;}
   var target=matches[0],startTicks=ticksAt==null?Number(item.UserData&&item.UserData.PlaybackPositionTicks)||0:ticksAt;
   var path='/Sessions/'+encodeURIComponent(target.Id)+'/Playing?playCommand=PlayNow&itemIds='+encodeURIComponent(item.Id);
   if(startTicks>0&&isFinite(startTicks))path+='&startPositionTicks='+encodeURIComponent(Math.floor(startTicks));
   request(path,'POST',null,session.token,null,function(){finish();});
  });
 }
 function adultAccount(){
  return !kidsMode&&(!profiles||profiles.adult())?session:null;
 }
 var mediaAction=0;
 function openMediaRuntime(view,origin,open){
  var runtime=window.OSphereMediaRuntime;
  if(!runtime||!adultAccount())return false;
  var options=integratedOptions(),action=++mediaAction;
  var focused=origin||document.activeElement;
  function current(){
   return mediaAction===action&&options.allowed()&&!document.hidden;
  }
  runtime[view]().then(function(){
   if(current()&&document.activeElement===focused)open(options,focused);
  }).catch(function(){
   if(current())status('Could not open the Jellyfin '+view+'. Try again.');
  });
  return true;
 }
 function openIntegrated(item,origin){
  return !!videoItem(item)&&openMediaRuntime('player',origin,function(options,focused){
   window.OSphereJellyfinPlayer.open(item,options,focused);
  });
 }
 function integratedOptions(){
  var account=adultAccount();
  function allowed(){return adultAccount()===account&&!!account;}
  // A revoked or expired token closes the library and player and asks to
  // reconnect, rather than leaving the user to retry a request that cannot work.
  function signedIn(callback){
   return function(error,data,code){
    if(code===401&&allowed())disconnect(false);
    callback(error,data,code);
   };
  }
  return {
   userId:account.userId,deviceId:deviceId,serverUrl:account.serverUrl,token:account.token,allowed:allowed,
   request:function(path,method,payload,callback){
    request(path,method,payload,account.token,null,signedIn(callback),account.serverUrl);
   },
   subtitle:function(path,callback){request(path,'GET',null,account.token,'blob',signedIn(callback),account.serverUrl);},
   activity:function(){if(allowed()&&profiles&&profiles.keepPlaybackActive)profiles.keepPlaybackActive();},
   backdrop:function(item,current,callback){
    if(!allowed())return;
    loadArtwork(item,960,540,72,500000,current,callback);
   },
   artwork:function(item,callback){
    request('/Items/'+encodeURIComponent(item.Id)+'/Images/Primary?maxWidth=400&maxHeight=250&quality=72&format=Jpg',
     'GET',null,account.token,'blob',signedIn(callback),account.serverUrl);
   },
   refresh:function(){
    refresh(true);
    if(window.OSphereJellyfinLibrary)window.OSphereJellyfinLibrary.refresh();
   },
   openApp:function(item,ticksAt){if(allowed())handoffPlayback(item,ticksAt);},
   error:status
  };
 }
 function browseLibrary(category,origin){
  return openMediaRuntime('library',origin,function(options,focused){
   window.OSphereJellyfinLibrary.open(category,options,openIntegrated,focused);
  });
 }
 function configureHeroAction(item){
  activeItem=videoItem(item)?item:null;
  var button=document.getElementById('jf-open');if(!button)return;
  var featured=activeItem;
  if(browseButton)browseButton.hidden=!session;
  if(featured&&session){
   button.textContent=tvTheme?'Watch Now':'Play in OSphere';
   button.onclick=function(){if(!openIntegrated(featured,this))handoffPlayback(featured);};
  }else if(session){
   button.textContent='Browse Library';
   if(browseButton)browseButton.hidden=true;
   button.onclick=function(){if(!browseLibrary(null,this))launchJellyfin();};
  }else{button.textContent='Open Jellyfin';button.onclick=launchJellyfin;}
 }

 function storeGet(k){try{return window.localStorage.getItem(k);}catch(e){return null;}}
 function storeSet(k,v){try{window.localStorage.setItem(k,v);return true;}catch(e){return false;}}
 function storeRemove(k){try{window.localStorage.removeItem(k);return true;}catch(e){return false;}}
 function savedAccount(key){
  try{return JSON.parse(storeGet(key)||'null');}catch(e){return null;}
 }
 function isAdultAccount(userId){
  var address=serverAddress(storeGet(adultAddressKey))||serverAddress(cfg&&cfg.serverUrl);
  var adultAccount=savedAccount('osphere-jf-session-v1:'+address);
  return !!(adultAccount&&adultAccount.userId&&String(adultAccount.userId).toLowerCase()===String(userId).toLowerCase());
 }
 function restrictedKidsAccount(user,id){
  var policy=user&&user.Id===id&&user.Policy;
  return !!(policy&&policy.IsAdministrator===false&&
   (policy.EnableAllFolders===false||Number.isInteger(policy.MaxParentalRating)||
    (Array.isArray(policy.AllowedTags)&&policy.AllowedTags.length>0)));
 }
 var deviceId=storeGet(deviceKey);
 if(!deviceId){deviceId='osphere-tv-'+String(Math.random()).slice(2)+String(Date.now());storeSet(deviceKey,deviceId);}
 var saved=savedAccount(key);
 if(saved&&saved.token&&saved.userId&&saved.serverUrl===base)session=saved;
 var pairButton=document.getElementById('kids-jellyfin-setup'),browseButton;
 if(!kidsMode){
  var host=feature.querySelector('.jf-actions')||feature;
  pairButton=document.createElement('button');pairButton.id='jf-pair';pairButton.type='button';pairButton.className='jf-pair-action';pairButton.textContent=session?'Jellyfin settings':'Connect Jellyfin';
  if(tvTheme)pairButton.hidden=!!session;
  browseButton=action(host,'Browse Library',function(){browseLibrary(null,this);});
  browseButton.id='jf-browse';
  browseButton.className='jf-pair-action';
  browseButton.hidden=true;
  host.appendChild(pairButton);
 }
 var modal=null,modalCode=null,modalText=null,closeButton=null,againButton=null;
 var pairSecret=null,pairTimer=null,pairAttempt=0,pairBase='',addressInput=null,addressLabel=null;
 var dialogHeading,settingsPane,accountLabel,lastUpdated,refreshMessage,refreshButton,switchButton,disconnectButton,settingsClose;
 var pairingPane,pairingSummary,confirmPane,keepButton,confirmButton;
 function header(token){var h='MediaBrowser Client="OSphere Home", Device="LG webOS TV", DeviceId="'+deviceId+'", Version="0.12.0"';if(token)h+=', Token="'+token+'"';return h;}
 var requestTimeout=9000;
 // Callbacks receive (error,data,status). Status 0 means the server could not be
 // reached (offline, timed out or blocked), so callers can tell it from HTTP errors.
 function request(path,method,payload,token,kind,callback,endpoint){
  var xhr=new XMLHttpRequest();var done=false,started=Date.now();
  try{xhr.open(method||'GET',(endpoint||base)+path,true);xhr.timeout=requestTimeout;if(kind==='blob')xhr.responseType='blob';xhr.setRequestHeader('Authorization',header(token));if(payload!==null&&payload!==undefined)xhr.setRequestHeader('Content-Type','application/json');
   xhr.onreadystatechange=function(){if(xhr.readyState!==4||done)return;done=true;
    // Chromium reports a timeout as readyState 4 with status 0 before ontimeout runs.
    if(xhr.status===0)return callback(Error(Date.now()-started>=requestTimeout-250?'Jellyfin did not answer in time. Check that the server is running.':
     'TV network request blocked or Jellyfin unreachable. Check TV-to-Jellyfin access and cross-origin permissions.'),null,0);
    if(xhr.status<200||xhr.status>=300)return callback(Error('Jellyfin HTTP '+xhr.status),null,xhr.status);
    var data;
    try{data=kind==='blob'?xhr.response:JSON.parse(xhr.responseText||'{}');}
    catch(e){return callback(Error('Invalid Jellyfin response'),null,xhr.status);}
    callback(null,data,xhr.status);
   };
   xhr.onerror=function(){if(!done){done=true;callback(Error('Cannot reach Jellyfin from this TV. Check server address or cross-origin access.'),null,0);}};
   xhr.ontimeout=function(){if(!done){done=true;callback(Error('Jellyfin did not answer in time. Check that the server is running.'),null,0);}};
   xhr.send(payload===null||payload===undefined?null:JSON.stringify(payload));
  }catch(e){if(!done){done=true;callback(Error('Jellyfin request blocked by the TV browser or network'),null,0);}}
 }
 function node(tag,klass,text){
  var el=document.createElement(tag);
  if(klass)el.className=klass;
  if(text)el.textContent=text;
  return el;
 }
 function action(host,text,handler){
  var button=node('button','',text);
  button.type='button';button.onclick=handler;host.appendChild(button);
  return button;
 }
 function createModal(){
  if(modal)return;
  modal=node('div',kidsMode?'jf-pair-overlay jf-kids-pair':'jf-pair-overlay');
  modal.id='jf-pair-overlay';modal.setAttribute('role','dialog');modal.setAttribute('aria-modal','true');
  modal.setAttribute('aria-labelledby','jf-dialog-heading');
  var panel=node('div','jf-pair-panel');
  dialogHeading=node('h2');dialogHeading.id='jf-dialog-heading';panel.appendChild(dialogHeading);

  settingsPane=node('div');
  accountLabel=node('p','jf-current-account');accountLabel.id='jf-current-account';settingsPane.appendChild(accountLabel);
  lastUpdated=node('p','jf-last-updated');settingsPane.appendChild(lastUpdated);
  refreshMessage=node('p','jf-refresh-message');refreshMessage.setAttribute('role','status');settingsPane.appendChild(refreshMessage);
  var settingsActions=node('div','jf-pair-actions jf-settings-actions');
  refreshButton=action(settingsActions,'Refresh now',function(){refresh(true);});
  switchButton=action(settingsActions,'Switch account',beginPair);
  disconnectButton=action(settingsActions,'Disconnect',confirmDisconnect);
  settingsClose=action(settingsActions,'Close',function(){closeModal();});
  settingsPane.appendChild(settingsActions);panel.appendChild(settingsPane);

  pairingPane=node('div');
  pairingSummary=node('p');pairingPane.appendChild(pairingSummary);
  addressLabel=node('label','jf-server-field','Jellyfin server address');
  addressInput=node('input');addressInput.type='url';addressInput.placeholder='http://192.168.1.20:8096';
  addressInput.setAttribute('autocomplete','off');addressInput.setAttribute('autocapitalize','none');addressInput.setAttribute('spellcheck','false');
  addressLabel.appendChild(addressInput);pairingPane.appendChild(addressLabel);
  modalCode=node('strong','jf-pair-code');pairingPane.appendChild(modalCode);
  modalText=node('p','jf-pair-state');modalText.setAttribute('aria-live','polite');pairingPane.appendChild(modalText);
  var pairingActions=node('div','jf-pair-actions');
  closeButton=action(pairingActions,'Cancel',cancelPair);
  againButton=action(pairingActions,'Get pairing code',pairAction);
  pairingPane.appendChild(pairingActions);panel.appendChild(pairingPane);

  confirmPane=node('div');
  confirmPane.appendChild(node('p','',kidsMode?'Kids will return to its theme artwork. This clears the Kids Jellyfin sign-in.':
   'Continue Watching, Recently Added, and this TV’s Jellyfin sign-in will be cleared from OSphere Home.'));
  var confirmActions=node('div','jf-pair-actions');
  keepButton=action(confirmActions,'Keep connected',function(){showSettings(disconnectButton);});
  confirmButton=action(confirmActions,'Disconnect',function(){disconnect(true);});
  confirmPane.appendChild(confirmActions);panel.appendChild(confirmPane);
  modal.appendChild(panel);document.body.appendChild(modal);
 }
 function showView(view,title){
  dialogView=view;
  dialogHeading.textContent=title;
  settingsPane.style.display=view==='settings'?'':'none';
  pairingPane.style.display=view==='pair'?'':'none';
  confirmPane.style.display=view==='disconnect'?'':'none';
  modal.style.display='flex';
 }
 function updateSettings(){
  if(!session||dialogView!=='settings')return;
  accountLabel.textContent=session.userName?'Connected as '+session.userName:'Jellyfin account connected';
  lastUpdated.textContent=session.lastSuccessfulSync?
   'Last successful update: '+new Date(session.lastSuccessfulSync).toLocaleString():'Last successful update: none yet';
  refreshMessage.textContent=refreshFeedback;
  refreshButton.setAttribute('aria-disabled',String(fetching));
 }
 function showSettings(focus){
  stopPair();
  showView('settings',kidsMode?'Kids Jellyfin settings':'Jellyfin settings');
  updateSettings();
  (focus||refreshButton).focus();
  // Older stored pairings may lack a user display name.
  if(!session.userName&&nameLookup!==session){
   var current=session;
   nameLookup=current;
   request('/Users/Me','GET',null,current.token,null,function(error,data){
    if(nameLookup===current)nameLookup=null;
    if(session!==current||error||!data||data.Id!==current.userId||!data.Name)return;
    current.userName=String(data.Name);
    storeSet(key,JSON.stringify(current));updateSettings();
   });
  }
 }
 function confirmDisconnect(){
  showView('disconnect','Disconnect Jellyfin?');
  keepButton.focus();
 }
 function stopPair(){
  pairAttempt++;
  pairSecret=null;
  if(pairTimer){clearTimeout(pairTimer);pairTimer=null;}
 }
 function closeModal(focus){
  dialogView='';stopPair();modal.style.display='none';
  var target=focus||(pairButton.hidden?document.getElementById('os-tv-apps'):pairButton);
  if(target)target.focus();
 }
 function cancelPair(){
  if(session)showSettings(switchButton);
  else closeModal();
 }
 function showAddress(message){
  addressLabel.style.display='';
  modalCode.style.display='none';
  modalText.textContent=message;
  againButton.textContent='Get pairing code';
 }
 function failPair(message){if(dialogView!=='pair')return;stopPair();showAddress(message);againButton.focus();}
 function clearHero(){
  if(!showMediaBanner){
   if(!kidsMode)configureHeroAction(null);
   return;
  }
  heroRequest++;
  currentArtworkKey=null;
  if(kidsMode){
   if(currentBlob){URL.revokeObjectURL(currentBlob);currentBlob=null;}
   feature.classList.remove('kids-media-art','kids-media-portrait','kids-media-title');
   feature.style.removeProperty('--kids-media-artwork');
   if(kidsFallback){
    kidsTitle.textContent=kidsFallback.title;
    kidsGreeting.textContent=kidsFallback.greeting;
    kidsSource.textContent=kidsFallback.source;
   }
   activeItem=null;
   return;
  }
  configureHeroAction(null);
  if(window.OSphereModern){
   window.OSphereModern.updateHeroDetails(false);
   if(tvTheme)window.OSphereModern.setHeroSlides([],null);
  }
  if(currentBlob){URL.revokeObjectURL(currentBlob);currentBlob=null;}
  var art=feature.querySelector('.jf-image');
  if(art)art.style.backgroundImage='';
  feature.className=feature.className.replace(/\s?(has-art|art-ready|poster-art|cinema-title-(?:very-)?long)/g,'');
  document.getElementById('jf-source').textContent='JELLYFIN';
  document.getElementById('jf-title').textContent='Your Jellyfin library';
  document.getElementById('jf-meta').textContent='';
  document.getElementById('jf-overview').textContent='';
 }
 function clearLiveMedia(){
  clearHero();
  if(kidsMode&&window.OSphereKidsShelf)window.OSphereKidsShelf.clear();
  if(window.OSphereModern){
   window.OSphereModern.setLibrary([],'resume');
   window.OSphereModern.setLibrary([],'latest');
  }
 }
 function finishPair(auth){
  if(!auth||!auth.AccessToken||!auth.User||!auth.User.Id){failPair('Jellyfin did not issue a usable account token.');return;}
  var next={serverUrl:pairBase,token:auth.AccessToken,userId:auth.User.Id,userName:String(auth.User.Name||''),pairedAt:Date.now()};
  var nextKey=sessionPrefix+pairBase;
  if((!kidsMode&&!storeSet(liveKey,'1'))||!storeSet(nextKey,JSON.stringify(next))){
   failPair('OSphere could not save this pairing on the TV. Check storage settings and retry.');return;
  }
  if(nextKey!==key){
   if(!storeSet(addressKey,pairBase)){
    storeRemove(nextKey);
    failPair('OSphere could not save this server address on the TV.');return;
   }
   storeRemove(key);
  }else storeSet(addressKey,pairBase);
  generation++;
  fetching=false;lastFetch=0;launchPending=false;refreshFeedback='';
  closeIntegrated();
  base=pairBase;key=nextKey;session=next;
  syncAutoRefresh();
  if(!kidsMode)window.OSPHERE_MEDIA=null;
  clearLiveMedia();
  if(!kidsMode)pairButton.textContent='Jellyfin settings';
  if(tvTheme)pairButton.hidden=true;
  closeModal(kidsMode?pairButton:document.getElementById('jf-open'));
  refresh(true);
 }
 function verifyKidsAccount(auth,attempt){
  if(!auth||!auth.AccessToken||!auth.User||!auth.User.Id){failPair('Jellyfin did not issue a usable account token.');return;}
  if(isAdultAccount(auth.User.Id)){failPair('Choose a separate Kids account in Jellyfin.');return;}
  function check(user){
   if(dialogView!=='pair'||attempt!==pairAttempt)return;
   if(!restrictedKidsAccount(user,auth.User.Id)){
    failPair('Use a non-admin Jellyfin user with library, parental rating, or allowed-tag restrictions.');return;
   }
   finishPair(auth);
  }
  if(auth.User.Policy)check(auth.User);
  else request('/Users/Me','GET',null,auth.AccessToken,null,function(error,user){check(error?null:user);},pairBase);
 }
 function checkPair(){
  if(dialogView!=='pair'||!pairSecret)return;
  var attempt=pairAttempt;
  request('/QuickConnect/Connect?Secret='+encodeURIComponent(pairSecret),'GET',null,null,null,function(err,data){
   if(dialogView!=='pair'||attempt!==pairAttempt)return;
   if(err){failPair('Pairing check failed: '+err.message);return;}
   if(data&&data.Authenticated){
    request('/Users/AuthenticateWithQuickConnect','POST',{Secret:pairSecret},null,null,function(error,auth){
     if(dialogView!=='pair'||attempt!==pairAttempt)return;
     if(error)failPair('Account authorization failed: '+error.message);
     else if(kidsMode)verifyKidsAccount(auth,attempt);
     else finishPair(auth);
    },pairBase);
    return;
   }
   pairTimer=setTimeout(checkPair,5000);
  },pairBase);
 }
 function startPair(){
  stopPair();
  pairBase=serverAddress(addressInput.value);
  if(!pairBase){showAddress('Enter a valid HTTP or HTTPS server address.');addressInput.focus();return;}
  var attempt=pairAttempt;
  addressLabel.style.display='none';
  modalCode.style.display='';modalCode.textContent='Connecting…';
  modalText.textContent='Requesting a one-time code from Jellyfin…';
  againButton.textContent='Edit address';
  closeButton.focus();
  request('/QuickConnect/Initiate','POST',{},null,null,function(err,data){
   if(dialogView!=='pair'||attempt!==pairAttempt)return;
   if(err){failPair('Quick Connect unavailable: '+err.message);return;}
   if(!data||!data.Secret||!data.Code){failPair('Enable Quick Connect on your Jellyfin server and retry.');return;}
   pairSecret=data.Secret;
   modalCode.textContent=String(data.Code);
   modalText.textContent=(kidsMode?'Sign in to the restricted Kids account in Jellyfin on a phone or computer.':'Sign in to the Jellyfin account you want to use on a phone or computer.')+' Open Settings → Quick Connect and enter this code.';
   pairTimer=setTimeout(checkPair,5000);
  },pairBase);
 }
 function pairingView(message){
  showView('pair',kidsMode?(session?'Switch Kids Jellyfin account':'Connect Kids Jellyfin'):(session?'Switch Jellyfin account':'Connect Jellyfin'));
  pairingSummary.textContent=session?'Your current account stays connected until you approve another one.':'Pair this TV using Jellyfin Quick Connect.';
  addressInput.value=base;
  showAddress(message||'Use the full server address, including the port if required.');
 }
 function beginPair(){
  pairingView();
  if(base)startPair();
  else addressInput.focus();
 }
 function openPair(){
  createModal();
  if(session)showSettings();
  else beginPair();
 }
 function pairAction(){
  if(addressLabel.style.display==='none'){
   stopPair();showAddress('Enter a Jellyfin server address.');addressInput.focus();
  }else startPair();
 }
 if(!kidsMode)pairButton.addEventListener('click',openPair);
 document.addEventListener('keydown',function(e){
  if(dialogView){
   var typing=document.activeElement===addressInput;
   var arrow=e.key&&e.key.indexOf('Arrow')===0;
   if(e.key==='Escape'||e.keyCode===461||(e.key==='Backspace'&&!typing)){
    e.preventDefault();e.stopImmediatePropagation();
    if(dialogView==='pair')cancelPair();
    else if(dialogView==='disconnect')showSettings(disconnectButton);
    else closeModal();
    return;
   }
   if(typing&&e.key==='Enter'){e.preventDefault();startPair();return;}
   if(!arrow&&e.key!=='Tab')return;
   if(typing&&arrow&&e.key!=='ArrowDown')return;
   var controls=dialogView==='settings'?[refreshButton,switchButton,disconnectButton,settingsClose]:
    dialogView==='disconnect'?[keepButton,confirmButton]:
    addressLabel.style.display==='none'?[closeButton,againButton]:[addressInput,closeButton,againButton];
   var index=controls.indexOf(document.activeElement),next=index;
   if(e.key==='Tab')next=(index+(e.shiftKey?-1:1)+controls.length)%controls.length;
   else if(dialogView==='settings'){
    if(e.key==='ArrowLeft'&&index%2===1)next=index-1;
    if(e.key==='ArrowRight'&&index%2===0)next=index+1;
    if(e.key==='ArrowUp'&&index>=2)next=index-2;
    if(e.key==='ArrowDown'&&index<2)next=index+2;
   }else if(dialogView==='pair'&&addressLabel.style.display!=='none'){
    if(e.key==='ArrowUp')next=0;
    if(e.key==='ArrowDown'&&typing)next=2;
    if(e.key==='ArrowLeft')next=1;
    if(e.key==='ArrowRight')next=2;
   }else{
    if(e.key==='ArrowLeft')next=0;
    if(e.key==='ArrowRight')next=1;
   }
   e.preventDefault();e.stopImmediatePropagation();
   (controls[next]||controls[0]).focus();
   return;
  }
  if(kidsMode)return;
  var current=document.activeElement,openButton=document.getElementById('jf-open');
  var details=document.getElementById('jf-details'),hasDetails=details&&!details.hidden;
  if(e.key==='ArrowRight'&&((current===openButton&&!hasDetails)||(current===details&&hasDetails))&&!pairButton.hidden&&pairButton.style.display!=='none'){e.preventDefault();pairButton.focus();}
  else if(current===pairButton&&e.key==='ArrowLeft'){e.preventDefault();e.stopImmediatePropagation();(hasDetails?details:openButton).focus();}
 },true);
 function apply(item,artUrl,portrait,kind,token){
  if(token!==generation)return;
  if(kidsMode){
   activeItem=item;
   kidsSource.textContent=kind==='resume'?'Jellyfin · Continue Watching':'Jellyfin · Recently Added';
   kidsTitle.textContent=String(item.Name).slice(0,85);
   kidsGreeting.textContent='';
   feature.classList.add('kids-media-title');
   feature.classList.toggle('kids-media-art',!!artUrl);
   feature.classList.toggle('kids-media-portrait',!!artUrl&&portrait);
   if(artUrl)feature.style.setProperty('--kids-media-artwork','url("'+artUrl+'")');
   else feature.style.removeProperty('--kids-media-artwork');
   if(currentBlob&&currentBlob!==artUrl)URL.revokeObjectURL(currentBlob);
   currentBlob=artUrl||null;
   return;
  }
  configureHeroAction(item);
  document.getElementById('jf-source').textContent=(kind==='resume'?'CONTINUE WATCHING':'RECENTLY ADDED')+' · JELLYFIN';
  document.getElementById('jf-title').textContent=String(item.Name||'Your library').slice(0,110);
  feature.className=feature.className.replace(/\s?cinema-title-(?:very-)?long/g,'');var dynamicTitle=String(item.Name||'Your library');if(dynamicTitle.length>74)feature.className+=' cinema-title-very-long';else if(dynamicTitle.length>48)feature.className+=' cinema-title-long';
  document.getElementById('jf-overview').textContent=String(item.Overview||'').replace(/<[^>]*>/g,'').slice(0,1400);
  if(window.OSphereModern)window.OSphereModern.updateHeroDetails(true);
  document.getElementById('jf-meta').textContent=item.ProductionYear?String(item.ProductionYear):'';
  feature.className=feature.className.replace(/\s?(has-art|art-ready|poster-art)/g,'');
  var art=feature.querySelector('.jf-image');
  if(art){art.style.backgroundImage=artUrl?'url("'+artUrl+'")':'';if(artUrl){feature.className+=' has-art art-ready';if(portrait)feature.className+=' poster-art';}}
  if(currentBlob&&currentBlob!==artUrl){URL.revokeObjectURL(currentBlob);}currentBlob=artUrl||null;
  feature.style.display='flex';if(document.body.className.indexOf('has-media')<0)document.body.className+=' has-media';
 }
 // Prefer artwork belonging to the title, including episode stills. Keep a
 // decoded portrait in reserve while checking for a landscape alternative.
 function artworkKey(item){
  var tags=item.ImageTags||{};
  return JSON.stringify([item.Id,item.Type,item.PrimaryImageAspectRatio,tags.Thumb,tags.Primary,
   item.BackdropImageTags,item.ParentBackdropItemId,item.ParentBackdropImageTags,item.ParentThumbItemId,item.ParentThumbImageTag]);
 }
 function loadArtwork(item,width,height,quality,maxBytes,isCurrent,done){
  var currentSession=session;
  var tags=item.ImageTags||{},candidates=[];
  if(item.BackdropImageTags&&item.BackdropImageTags.length)candidates.push([item.Id,'Backdrop']);
  if(tags.Thumb)candidates.push([item.Id,'Thumb']);
  if(tags.Primary&&(item.Type==='Episode'||item.PrimaryImageAspectRatio>=1.25))candidates.push([item.Id,'Primary']);
  if(item.ParentBackdropItemId&&item.ParentBackdropImageTags&&item.ParentBackdropImageTags.length)candidates.push([item.ParentBackdropItemId,'Backdrop']);
  if(item.ParentThumbItemId&&item.ParentThumbImageTag)candidates.push([item.ParentThumbItemId,'Thumb']);
  if(!candidates.some(function(image){return image[0]===item.Id&&image[1]==='Primary';}))candidates.push([item.Id,'Primary']);

  var portrait=null;
  function active(){return session===currentSession&&isCurrent();}
  function finish(url,isPortrait){
   if(portrait&&portrait!==url)URL.revokeObjectURL(portrait);
   done(url,isPortrait);
  }
  function tryImage(index){
   if(!active()){finish(null,false);return;}
   if(index>=candidates.length){finish(portrait,!!portrait);return;}
   var image=candidates[index];
   var path='/Items/'+encodeURIComponent(image[0])+'/Images/'+image[1]+'?maxWidth='+width+'&maxHeight='+height+'&quality='+quality+'&format=Jpg';
   request(path,'GET',null,currentSession.token,'blob',function(err,blob,code){
    if(!active()){finish(null,false);return;}
    // An unreachable server or a rejected token fails every other candidate too;
    // stop instead of holding a thumbnail slot through several more timeouts.
    if(err&&(code===0||code===401||code===403)){finish(portrait,!!portrait);return;}
    if(err||!blob||!blob.size||blob.size>maxBytes){tryImage(index+1);return;}
    var url;
    try{url=URL.createObjectURL(blob);}catch(e){tryImage(index+1);return;}
    var probe=new Image();
    probe.onload=function(){
     if(!active()){URL.revokeObjectURL(url);finish(null,false);return;}
     var isPortrait=probe.naturalWidth<probe.naturalHeight*1.25;
     if(!isPortrait){finish(url,false);return;}
     if(!portrait)portrait=url;else URL.revokeObjectURL(url);
     tryImage(index+1);
    };
    probe.onerror=function(){URL.revokeObjectURL(url);tryImage(index+1);};
    probe.src=url;
   });
  }
  tryImage(0);
 }
 function isShelfItem(item){return item&&item.Id&&item.Name&&item.IsFolder!==true&&(!item.Type||videoItem(item));}
 function shelfItems(data){
  var items=Array.isArray(data)?data:(data&&Array.isArray(data.Items)?data.Items:[]);
  var seen=[];
  return items.filter(function(item){
   if(!isShelfItem(item)||seen.indexOf(item.Id)>=0)return false;
   seen.push(item.Id);return true;
  });
 }
 function showFromItems(items,kind){
  if(!items.length)return;
  function show(item){
   var token=generation;
   var requestId=++heroRequest;
   function isCurrent(){return token===generation&&requestId===heroRequest;}
   var key=artworkKey(item),portraitClass=kidsMode?'kids-media-portrait':'poster-art';
   if(currentBlob&&currentArtworkKey===key){
    apply(item,currentBlob,feature.classList.contains(portraitClass),kind,token);
    return;
   }
   if(!activeItem||activeItem.Id!==item.Id)apply(item,null,false,kind,token);
   loadArtwork(item,1600,900,80,3000000,isCurrent,function(url,portrait){
    if(!isCurrent())return;
    if(url)currentArtworkKey=key;
    else if(currentBlob&&activeItem&&activeItem.Id===item.Id){
     url=currentBlob;portrait=feature.classList.contains(portraitClass);
    }
    apply(item,url,portrait,kind,token);
   });
  }
  if(tvTheme&&window.OSphereModern)window.OSphereModern.setHeroSlides(items.slice(0,4),show);
  else show(items[0]);
 }
 // Keep thumbnail downloads and decodes from competing with the featured artwork.
 var thumbnailQueue=[],activeThumbnails=0;
 function drainThumbnails(){
  while(activeThumbnails<3&&thumbnailQueue.length){
   var job=thumbnailQueue.shift();
   if(job.account!==session||!job.current()){job.done(null);continue;}
   startThumbnail(job);
  }
 }
 function startThumbnail(job){
  activeThumbnails++;
  loadArtwork(job.item,640,360,74,1000000,job.current,function(url,portrait){
   activeThumbnails--;
   try{job.done(url,portrait);}finally{drainThumbnails();}
  });
 }
 function thumbnail(item,done,isCurrent){
  if(!session){done(null);return;}
  thumbnailQueue.push({item:item,done:done,current:isCurrent,account:session});
  drainThumbnails();
 }
 function libraryPath(kind,limit){
  var userId=encodeURIComponent(session.userId);
  var images='&Fields=Overview,PrimaryImageAspectRatio,DateCreated&EnableImages=true';
  if(kind==='resume')return '/Users/'+userId+'/Items/Resume?Limit='+limit+'&Recursive=true'+images;
  return '/Items/Latest?Limit='+limit+'&UserId='+userId+'&GroupItems=false&IncludeItemTypes=Movie,Episode,Video'+images;
 }
 function publishShelf(items,kind){
  if(kidsMode&&window.OSphereKidsShelf)window.OSphereKidsShelf.set(items,kind,thumbnail,artworkKey);
  else if(window.OSphereModern)window.OSphereModern.setLibrary(items,kind,thumbnail,artworkKey);
 }
 // Last successful shelves, kept per account so the home screen has content
 // when the server is down at launch. Only display fields are stored.
 var shelfCacheKey=(kidsMode?'osphere-jf-kids-shelves-v1:'+kidsScope:'osphere-jf-shelves-v1')+':';
 var cachedFields=['Id','Name','Type','MediaType','IsFolder','SeriesName','SeriesId','ProductionYear','RunTimeTicks','IndexNumber','ParentIndexNumber',
  'PrimaryImageAspectRatio','ImageTags','BackdropImageTags','ParentBackdropItemId','ParentBackdropImageTags','ParentThumbItemId','ParentThumbImageTag','DateCreated'];
 function cacheItem(item){
  var copy={};
  cachedFields.forEach(function(field){if(item[field]!==undefined)copy[field]=item[field];});
  if(typeof item.Overview==='string')copy.Overview=item.Overview.slice(0,400);
  var data=item.UserData;
  if(data)copy.UserData={PlaybackPositionTicks:data.PlaybackPositionTicks,PlayedPercentage:data.PlayedPercentage,Played:data.Played};
  return copy;
 }
 function saveShelves(results){
  if(!session)return;
  storeSet(shelfCacheKey+key,JSON.stringify({userId:session.userId,savedAt:Date.now(),
   resume:(results.resume||[]).slice(0,12).map(cacheItem),latest:(results.latest||[]).slice(0,12).map(cacheItem)}));
 }
 function cachedShelves(){
  if(!session)return null;
  var data;try{data=JSON.parse(storeGet(shelfCacheKey+key)||'null');}catch(e){return null;}
  return data&&data.userId===session.userId&&Array.isArray(data.resume)&&Array.isArray(data.latest)?data:null;
 }
 function showCachedShelves(){
  var data=cachedShelves();if(!data)return false;
  var results={resume:shelfItems(data.resume),latest:shelfItems(data.latest)};
  publishShelf(results.resume,'resume');publishShelf(results.latest,'latest');
  showHero(results);
  return true;
 }
 function showHero(results){
  if(!showMediaBanner)return;
  var other=heroMode==='resume'?'latest':'resume';
  var preferred=results[heroMode],alternate=results[other];
  if(preferred&&preferred.length)showFromItems(preferred,heroMode);
  else if(alternate&&alternate.length)showFromItems(alternate,other);
  // Only an answered request proves the library is empty; a network error keeps what is shown.
  else if(preferred&&alternate)clearHero();
 }
 // While the server is unreachable, retry sooner than the regular interval and
 // back off: 15 s, 30 s, 60 s, 120 s, then the normal 3-minute refresh.
 var failedRefreshes=0,retryTimer=null;
 function scheduleRetry(){
  if(retryTimer!==null)return;
  var delay=Math.min(refreshInterval,15000*Math.pow(2,Math.min(failedRefreshes-1,4)));
  retryTimer=setTimeout(function(){retryTimer=null;refresh(false);},delay);
 }
 var offlineMessage=/^Jellyfin is unreachable\./;
 function clearOfflineStatus(){
  var x=document.getElementById(kidsMode?'kids-status':'status');
  if(x&&offlineMessage.test(x.textContent||'')){x.textContent='';if(!kidsMode)x.className='';}
 }
 function clearRetry(){
  failedRefreshes=0;
  if(retryTimer!==null){clearTimeout(retryTimer);retryTimer=null;}
 }
 function refresh(force){
  if(document.hidden||(kidsMode?!kidsActive:profiles&&!profiles.adult())||!session||fetching||(dialogView&&dialogView!=='settings'))return;
  if(!force&&(Date.now()-lastFetch<12000||
     (window.OSphereJellyfinPlayer&&window.OSphereJellyfinPlayer.isOpen())))return;
  lastFetch=Date.now();fetching=true;var token=++generation;
  refreshFeedback='Updating Continue Watching and Recently Added…';updateSettings();
  var results={},remaining=2,unreachable=0;
  function load(kind){
   request(libraryPath(kind,12),'GET',null,session.token,null,function(err,data,code){
    if(token!==generation)return;
    if(code===401){disconnect(false);return;}
    if(code===0)unreachable++;
    var success=!err&&(Array.isArray(data)||(data&&Array.isArray(data.Items)));
    var items=success?shelfItems(data):null;
    results[kind]=items;
    if(success)publishShelf(items,kind);
    if(--remaining)return;

    fetching=false;
    if(window.OSphereStartup)window.OSphereStartup.mark('jellyfin-ready');
    var resume=results.resume,latest=results.latest;
    if(resume&&latest){
     session.lastSuccessfulSync=Date.now();
     storeSet(key,JSON.stringify(session));
     saveShelves(results);
     if(failedRefreshes)clearOfflineStatus();
     clearRetry();
     refreshFeedback=kidsMode?'Kids Jellyfin artwork is up to date.':'Continue Watching and Recently Added are up to date.';
    }else if(resume)refreshFeedback='Continue Watching updated. Could not refresh Recently Added.';
    else if(latest)refreshFeedback='Recently Added updated. Could not refresh Continue Watching.';
    else refreshFeedback='Could not reach the Jellyfin library. Try refreshing again.';
    if(!resume&&!latest&&unreachable){
     failedRefreshes++;
     status(cachedShelves()?'Jellyfin is unreachable. Showing the last update; retrying automatically.':
      'Jellyfin is unreachable. Retrying automatically.');
     scheduleRetry();
    }
    updateSettings();
    showHero(results);
   });
  }
  function loadLibrary(){
   load(heroMode);
   if(token===generation)load(heroMode==='resume'?'latest':'resume');
  }
  if(!kidsMode){loadLibrary();return;}
  request('/Users/Me','GET',null,session.token,null,function(error,user,code){
   if(token!==generation)return;
   if(code===401){disconnect(false);return;}
   if(error){
    // A network failure is not a policy failure: keep the Kids shelf as it is.
    fetching=false;
    refreshFeedback='Could not check the Kids Jellyfin account. Try refreshing again.';
    if(code===0){failedRefreshes++;status('Jellyfin is unreachable. Retrying automatically.');scheduleRetry();}
    updateSettings();return;
   }
   if(isAdultAccount(session.userId)||!restrictedKidsAccount(user,session.userId)){
    fetching=false;clearLiveMedia();storeRemove(shelfCacheKey+key);
    refreshFeedback='Kids Jellyfin needs a separate account with library, rating, or allowed-tag restrictions.';
    updateSettings();return;
   }
   loadLibrary();
  });
 }
 // TV-only media updates on return and while the launcher is in view.
 function syncAutoRefresh(){
  if(session&&(!kidsMode||kidsActive)&&!document.hidden){
   if(refreshTimer===null)refreshTimer=setInterval(function(){refresh(false);},refreshInterval);
  }else if(refreshTimer!==null){
   clearInterval(refreshTimer);refreshTimer=null;
  }
 }
 if(session&&!kidsMode){setTimeout(function(){refresh(false);},2200);}
 // Refresh once per return to the launcher, after it is back on screen; one Home press can
 // fire several events (see OSphereStartup.onReturn in index.html).
 document.addEventListener('visibilitychange',syncAutoRefresh);
 if(window.OSphereStartup&&window.OSphereStartup.onReturn)window.OSphereStartup.onReturn(function(){refresh(false);});
 else document.addEventListener('visibilitychange',function(){refresh(false);});
 syncAutoRefresh();
 function closeIntegrated(){
  if(kidsMode)return;
  if(window.OSphereJellyfinPlayer)window.OSphereJellyfinPlayer.close();
  if(window.OSphereJellyfinLibrary)window.OSphereJellyfinLibrary.close();
 }
 function disconnect(requested){
  if(!session)return;
  var previous=session;
  if(!storeRemove(key)&&requested){
   refreshFeedback='Could not clear the Jellyfin sign-in from TV storage.';
   showSettings(disconnectButton);return;
  }
  if(!kidsMode)storeSet(liveKey,'1');
  closeIntegrated();
  storeRemove(shelfCacheKey+key);clearRetry();
  session=null;generation++;fetching=false;lastFetch=0;launchPending=false;refreshFeedback='';
  syncAutoRefresh();
  if(!kidsMode){
   window.OSPHERE_MEDIA=null;
   pairButton.textContent='Connect Jellyfin';
  }
  if(tvTheme)pairButton.hidden=false;
  clearLiveMedia();
  if(requested){
   request('/Sessions/Logout','POST',null,previous.token,null,function(){},previous.serverUrl);
   if(dialogView)closeModal();
  }else{
   var message='Jellyfin sign-in expired. Use Quick Connect to reconnect.';
   if(dialogView){stopPair();pairingView(message);againButton.focus();}
   else status(message);
  }
 }
 if(kidsMode){
  window.OSphereKidsJellyfin={
   enter:function(){
    kidsActive=true;
    syncAutoRefresh();
    kidsFallback={title:kidsTitle.textContent,greeting:kidsGreeting.textContent,source:kidsSource.textContent};
    showCachedShelves();
    refresh(true);
   },
   leave:function(){
    kidsActive=false;generation++;fetching=false;clearRetry();
    syncAutoRefresh();
    if(dialogView)closeModal();
    clearLiveMedia();
   },
   manage:function(){
    if(kidsActive&&profiles.claimKidsJellyfinAccess())openPair();
   },
   dialogOpen:function(){return !!dialogView;}
  };
  if(profiles.kids&&profiles.kids())window.OSphereKidsJellyfin.enter();
  return;
 }
 if(session||storeGet(liveKey)==='1'){
  if(session)storeSet(liveKey,'1');
  window.OSPHERE_MEDIA=null;
  clearHero();
  if(showMediaBanner)feature.style.display='flex';
  // Show the last successful shelves at once; the deferred refresh replaces them.
  if(session)showCachedShelves();
 }
 window.OSphereJellyfinTV={refresh:function(){refresh(true);},disconnect:function(){disconnect(true);},
  play:openIntegrated,browse:browseLibrary,connected:function(){return !!adultAccount();}};
})();
