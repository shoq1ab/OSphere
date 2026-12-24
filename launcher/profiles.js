/* Start at a profile picker before running the Adult launcher. Adult access
 * verifies the published PIN offline and carries only a one-use reload grant. */
(function () {
 'use strict';
 var layout=window.OSPHERE_LAYOUT||{},config=layout.profiles;
 var headerButton=document.getElementById('profiles-kids');

 // The embedded design preview exercises the layout with launching and
 // Jellyfin networking disabled. The installed launcher still opens the picker.
 if(config&&config.enabled===true&&window.OSPHERE_PREVIEW&&window.OSPHERE_EMBEDDED_PREVIEW&&window.OSPHERE_PREVIEW_DESIGN){
  bindHeader(function(){window.parent.OSphereHomeStudio.previewProfilePicker();});
  return;
 }

 function bindHeader(action){
  var appearance=document.getElementById('appearance-open');
  headerButton.hidden=false;
  headerButton.onclick=action;
  document.addEventListener('keydown',function(event){
   if(window.OSPHERE_APP_ONLY||document.body.classList.contains('theme-easy-read'))return;
   var focused=document.activeElement,target=null;
   var reference=document.body.classList.contains('os-reference');
   var adjacent=reference?document.getElementById('tv-settings-open'):appearance;
   if(focused===adjacent&&event.key===(reference?'ArrowRight':'ArrowLeft'))target=headerButton;
   if(focused===headerButton){
    if(event.key===(reference?'ArrowLeft':'ArrowRight'))target=adjacent;
    if(event.key==='ArrowDown')target=document.getElementById('jf-open');
   }
   if(target){event.preventDefault();event.stopImmediatePropagation();target.focus();}
  },true);
 }
 if(!config||config.enabled!==true){
  var setup=document.getElementById('profiles-setup'),closeSetup=document.getElementById('profiles-setup-close');
  var setupReturn=null;
  function close(){setup.hidden=true;(setupReturn||headerButton).focus();}
  closeSetup.onclick=close;
  document.addEventListener('keydown',function(event){
   if(setup.hidden)return;
   var key=event.key||'';
   var back=key==='Escape'||key==='Backspace'||event.keyCode===461;
   if(!back&&key!=='Tab'&&key.indexOf('Arrow')!==0)return;
   event.preventDefault();event.stopImmediatePropagation();
   if(back)close();
  },true);
  bindHeader(function(){setupReturn=document.activeElement;setup.hidden=false;closeSetup.focus();});
  return;
 }
 var scene=document.getElementById('scene'),root=document.documentElement;
 var picker=document.getElementById('profile-picker'),kids=document.getElementById('kids-home');
 var cards=[document.getElementById('profiles-choose-kids'),document.getElementById('profiles-adult')];
 var switchFromKids=document.getElementById('kids-switch');
 var parentZone=document.getElementById('kids-parent'),browse=document.getElementById('kids-browse');
 var kidsJellyfinButton=document.getElementById('kids-jellyfin-setup');
 var recent=document.getElementById('kids-recent'),recentApps=document.getElementById('kids-recent-apps');
 var recentNav=document.getElementById('kids-nav-recent'),pinReturn=null,pinProfile=-1,selectedKid=-1;
 var modal=document.getElementById('profiles-approval'),feedback=document.getElementById('profiles-feedback');
 var pinDisplay=document.getElementById('profiles-pin-display'),cancel=document.getElementById('profiles-cancel');
 var pinHelp=document.getElementById('profiles-pin-help'),pinDialog=modal.querySelector('[role="dialog"]');
 var pinTitle=document.getElementById('profiles-pin-title'),pinEntry=document.getElementById('profiles-pin-entry');
 var recovery=document.getElementById('profiles-pin-recovery'),forgotPin=document.getElementById('profiles-forgot-pin');
 var backToPin=document.getElementById('profiles-back-to-pin');
 var keypad=document.getElementById('profiles-keypad'),unlock=document.getElementById('profiles-unlock');
 var appList=document.getElementById('kids-apps'),status=document.getElementById('kids-status');

 var scope=String(config.deviceScope||''),validScope=/^[a-f0-9]{64}$/.test(scope);
 var grantKey='osphere-profile-handoff-v1:'+scope;
 var recentKey='osphere-kids-recent-v1:'+scope;
 var sessionDuration=30*60*1000,allowed=Array.isArray(config.kidsAppIds)?config.kidsAppIds.slice():[];
 if(config.allowYouTube!==true)allowed=allowed.filter(function(id){return id!=='youtube.leanback.v4';});
 var view='choose',grant=null,pin='',verification=0,busy=false,reloading=false,manageKidsJellyfin=false;
 var entries=Array.isArray(config.entries)?config.entries:[{name:'Kids',type:'kids'},{name:'Adult',type:'adult'}];
 var firstKids=-1,firstAdult=-1;
 var themes={
  'playroom-pop':['Playroom Pop','Play, watch, and discover.'],
  'space-explorer':['Space Explorer Club','Ready for a new adventure?'],
  'bright':['Kids','Find something fun to do.']
 };
 var kidsTheme=Object.prototype.hasOwnProperty.call(themes,config.kidsTheme)?config.kidsTheme:'playroom-pop';
 picker.setAttribute('data-theme',kidsTheme);
 kids.setAttribute('data-theme',kidsTheme);
 cards.forEach(function(card,index){
  var entry=entries[index];
  var isKids=entry.type==='kids';
  if(isKids&&firstKids<0)firstKids=index;
  if(!isKids&&firstAdult<0)firstAdult=index;
  card.setAttribute('data-type',isKids?'kids':'adult');
  var name=profileName(index),typeName=isKids?'Kids':'Adult';
  card.querySelector('.profile-card-name').textContent=name;
  card.querySelector('.profile-card-detail').textContent=(name===typeName?'':typeName+' · ')+(isKids?'Approved apps only':'PIN required');
  if(isKids)card.removeAttribute('aria-haspopup');
  else card.setAttribute('aria-haspopup','dialog');
 });

 function profileName(index){
  var entry=entries[index];
  return String(entry.name||'').trim()||(entry.type==='kids'?'Kids':'Adult');
 }
 function read(store,key){
  try{return JSON.parse(window[store].getItem(key)||'null');}catch(error){return null;}
 }
 function write(store,key,value){
  try{window[store].setItem(key,JSON.stringify(value));return true;}catch(error){return false;}
 }
 function remove(store,key){try{window[store].removeItem(key);}catch(error){}}
 function validGrant(value){
  var now=Date.now();
  return value&&Number.isInteger(value.profile)&&entries[value.profile]&&entries[value.profile].type==='adult'&&
   value.issuedAt<=now&&value.expiresAt>now&&value.expiresAt-value.issuedAt===sessionDuration;
 }
 function adult(){return view==='adult'&&validGrant(grant);}
 function canLaunch(id){return adult()||(view==='kids'&&modal.hidden&&allowed.indexOf(id)>=0);}
 function reloadAdult(){
  if(adult())write('sessionStorage',grantKey,grant);
  window.location.reload();
 }
 function lock(){
  if(reloading)return;
  reloading=true;
  view='choose';grant=null;
  remove('sessionStorage',grantKey);
  hideAdult();showPicker();
  window.location.reload();
 }
 function claimKidsJellyfinAccess(){
  var allowed=view==='kids'&&manageKidsJellyfin;
  manageKidsJellyfin=false;
  return allowed;
 }
 window.OSphereProfiles={adult:adult,kids:function(){return view==='kids';},canLaunch:canLaunch,reloadAdult:reloadAdult,claimKidsJellyfinAccess:claimKidsJellyfinAccess};

 if(validScope&&!window.OSPHERE_PREVIEW){
  grant=read('sessionStorage',grantKey);
  remove('sessionStorage',grantKey);
  if(validGrant(grant))view='adult';
 }
 if(adult()){
  headerButton.textContent=profileName(grant.profile);
  headerButton.title='Switch profile';
  headerButton.setAttribute('data-initial',profileName(grant.profile).charAt(0).toUpperCase());
  headerButton.setAttribute('aria-label','Switch profile. Current profile '+profileName(grant.profile));
  headerButton.removeAttribute('aria-haspopup');
  function checkExpiry(){if(!adult())lock();}
  function expiryTimer(){
   if(!adult()){lock();return;}
   window.setTimeout(expiryTimer,Math.max(0,grant.expiresAt-Date.now()));
  }
  window.OSphereProfiles.keepPlaybackActive=function(){
   if(!adult()||document.hidden)return;
   grant.issuedAt=Date.now();
   grant.expiresAt=grant.issuedAt+sessionDuration;
  };
  expiryTimer();
  window.addEventListener('pageshow',checkExpiry);
  window.addEventListener('focus',checkExpiry);
  document.addEventListener('visibilitychange',function(){if(!document.hidden)checkExpiry();});
  document.addEventListener('keydown',function(event){
   if(!adult()){event.preventDefault();event.stopImmediatePropagation();lock();return;}
  },true);
  bindHeader(lock);
  return;
 }

 hideAdult();
 showPicker();

 function hideAdult(){
  window.OSPHERE_MEDIA=null;
  scene.hidden=true;
  root.classList.add('profile-locked');
 }
 function showPicker(){
  if(window.OSphereKidsJellyfin)window.OSphereKidsJellyfin.leave();
  view='choose';kids.hidden=true;picker.hidden=false;
  if(!window.OSPHERE_EMBEDDED_PREVIEW)(cards[selectedKid]||cards[firstKids]||cards[0]).focus();
  if(window.OSphereStartup)window.OSphereStartup.mark('picker-focusable');
 }
 document.getElementById('kids-greeting').textContent=themes[kidsTheme][1];
 var tiles=(Array.isArray(layout.tiles)?layout.tiles:[]).filter(function(tile){
  return tile&&allowed.indexOf(tile.appId)>=0;
 });
 function makeKidsApp(tile){
  var button=document.createElement('button'),label=document.createElement('span');
  button.type='button';button.className='kids-app';
  button.setAttribute('data-app-id',tile.appId);
  label.textContent=tile.label;
  button.appendChild(window.OSphereAppIcons.paint(button,tile.appId,tile.label,false,true,true));button.appendChild(label);
  button.onclick=function(){
   var profile=selectedKid;
   window.OSphereLaunchApp(tile.appId,function(message){status.textContent=message;},function(){
    status.textContent='';
    rememberApp(profile,tile.appId);
   });
  };
  return button;
 }
 function recentStorageKey(profile){return profile===0?recentKey:recentKey+':'+profile;}
 function recentIds(profile){
  if(!validScope||window.OSPHERE_PREVIEW)return [];
  var history=read('localStorage',recentStorageKey(profile));
  return Array.isArray(history)?history.filter(function(id){return allowed.indexOf(id)>=0;}).slice(0,5):[];
 }
 function renderRecent(){
  var focusedId=recentApps.contains(document.activeElement)&&document.activeElement.getAttribute('data-app-id');
  var restoreFocus=null;
  window.OSphereAppIcons.release(recentApps);
  recentApps.textContent='';
  recentIds(selectedKid).forEach(function(id){
   var tile=tiles.filter(function(item){return item.appId===id;})[0];
   if(!tile)return;
   var button=makeKidsApp(tile);
   recentApps.appendChild(button);
   if(id===focusedId)restoreFocus=button;
  });
  recent.hidden=recentNav.hidden=!recentApps.childElementCount;
  if(focusedId)(restoreFocus||browse).focus();
 }
 function rememberApp(profile,id){
  if(!validScope||window.OSPHERE_PREVIEW)return;
  var ids=recentIds(profile).filter(function(entry){return entry!==id;});
  write('localStorage',recentStorageKey(profile),[id].concat(ids).slice(0,5));
  if(view==='kids'&&selectedKid===profile)renderRecent();
 }
 function renderKidsApps(page){
  window.OSphereAppIcons.release(appList);
  appList.textContent='';
  var hasMore=tiles.length>14;
  var pageSize=hasMore?14:tiles.length;
  tiles.slice(page*pageSize,(page+1)*pageSize).forEach(function(tile){appList.appendChild(makeKidsApp(tile));});
  if(page>0)appendPageButton('Previous Apps',page-1);
  if((page+1)*pageSize<tiles.length)appendPageButton('More Apps',page+1);
 }
 function appendPageButton(label,nextPage){
  var button=document.createElement('button'),icon=document.createElement('span');
  button.type='button';button.className='kids-app kids-more';
  icon.className='kids-pages-icon';icon.setAttribute('aria-hidden','true');
  for(var i=0;i<4;i++)icon.appendChild(document.createElement('i'));
  button.appendChild(icon);button.appendChild(document.createTextNode(label));
  button.onclick=function(){
   if(view!=='kids')return;
   renderKidsApps(nextPage);
   if(appList.firstElementChild)appList.firstElementChild.focus();
  };
  appList.appendChild(button);
 }
 function useKidsPointer(){
  if(!kids.classList.contains('kids-pointer'))kids.classList.add('kids-pointer');
 }
 kids.addEventListener('mousemove',useKidsPointer);
 kids.addEventListener('mousedown',useKidsPointer);
 function showKids(profile,focus){
  selectedKid=profile;
  view='kids';picker.hidden=true;kids.hidden=false;
  kids.classList.remove('kids-pointer');
  var name=profileName(profile);
  document.getElementById('kids-title').textContent='Hi '+name+'!';
  document.getElementById('kids-greeting').textContent='Let’s watch, learn, and explore!';
  document.getElementById('kids-profile-badge').textContent=name==='Kids'?'Kids Profile':name;
  document.getElementById('kids-clock').textContent=layout.showClock===false?'':new Date().toLocaleTimeString([],{hour:'numeric',minute:'2-digit'});
  setKidsCurrent('kids-nav-home');
  parentZone.hidden=firstAdult<0;
  kidsJellyfinButton.hidden=window.OSPHERE_APP_ONLY||config.kidsJellyfin!==true;
  if(window.OSPHERE_APP_ONLY){
   document.getElementById('kids-nav-shows').hidden=true;
   document.getElementById('kids-nav-movies').hidden=true;
   document.getElementById('kids-watch').hidden=true;
  }
  status.textContent='';
  renderKidsApps(0);
  var empty=!appList.childElementCount;
  document.getElementById('kids-empty').hidden=!empty;
  browse.hidden=empty;
  document.getElementById('kids-nav-apps').hidden=empty;
  renderRecent();
  if(window.OSphereKidsJellyfin)window.OSphereKidsJellyfin.enter();
  kids.scrollTop=0;
  if(focus)(appList.firstElementChild||switchFromKids).focus();
 }
 function paintPin(){
  pinDisplay.textContent=pin.length?new Array(pin.length+1).join('●'):'4–12 digits';
  pinDisplay.classList.toggle('has-digits',pin.length>0);
  pinDisplay.setAttribute('aria-label',pin.length+' digits entered');
 }
 function closePin(){
  verification++;busy=false;pin='';paintPin();modal.hidden=true;pinReturn.focus();
 }
 function showPinStep(showRecovery){
  if(modal.hidden)return;
  verification++;busy=false;pin='';paintPin();
  pinEntry.hidden=showRecovery;recovery.hidden=!showRecovery;
  pinTitle.textContent=showRecovery?'Reset household PIN':pinProfile<0?'Household PIN':'Adult PIN';
  pinDialog.setAttribute('aria-describedby',showRecovery?'profiles-recovery-help':'profiles-pin-help');
  feedback.textContent='';
  (showRecovery?backToPin:keypad.hidden?cancel:keypad.querySelector('button')).focus();
 }
 function openPin(profile,returnTo){
  pinProfile=profile;
  pinReturn=returnTo;
  var isKidsSetup=profile<0;
  pinHelp.textContent=isKidsSetup?(window.OSPHERE_PREVIEW?'Set up Kids Jellyfin on the installed TV.':'Enter the household PIN to manage the Jellyfin account for Kids.'):
   (window.OSPHERE_PREVIEW?'Open '+profileName(profile)+' on the installed TV.':'Unlock '+profileName(profile)+' with the keypad or your remote’s number buttons.');
  keypad.hidden=!!window.OSPHERE_PREVIEW;
  modal.hidden=false;
  showPinStep(false);
 }
 function confirmPin(){
  if(busy||modal.hidden||pinEntry.hidden||window.OSPHERE_PREVIEW)return;
  if(!validScope||!config.pinVerifier){feedback.textContent='Save a PIN in Local Control, then build and install this TV’s launcher.';return;}
  if(pin.length<4){feedback.textContent='Enter at least four digits.';return;}
  var candidate=pin,token=++verification;
  pin='';paintPin();busy=true;feedback.textContent='Checking PIN…';
  window.OSphereVerifyAdultPin(candidate,config.pinVerifier,function(error,match){
   if(token!==verification)return;
   busy=false;
   if(error){feedback.textContent='The TV could not verify this PIN. Rebuild the launcher from Local Control.';return;}
   if(!match){
    feedback.textContent='Incorrect PIN. Try again.';
    return;
   }
   if(pinProfile<0){
    if(!window.OSphereKidsJellyfin){feedback.textContent='Kids Jellyfin setup is unavailable. Rebuild this TV’s launcher.';return;}
    closePin();
    manageKidsJellyfin=true;
    window.OSphereKidsJellyfin.manage();
    manageKidsJellyfin=false;
    return;
   }
   var start=Date.now();
   if(!write('sessionStorage',grantKey,{profile:pinProfile,issuedAt:start,expiresAt:start+sessionDuration})){
    feedback.textContent='TV storage is unavailable. Adult cannot be unlocked.';
    return;
   }
   window.location.reload();
  });
 }
 function dial(value){
  if(busy||modal.hidden||pinEntry.hidden||keypad.hidden)return;
  if(value==='unlock'){confirmPin();return;}
  if(value==='delete')pin=pin.slice(0,-1);
  else if(pin.length<12)pin+=value;
  paintPin();feedback.textContent='';
 }

 cards.forEach(function(card,index){
  card.onclick=function(){
   if(entries[index].type==='kids')showKids(index,true);
   else openPin(index,card);
  };
 });
 parentZone.onclick=function(){if(firstAdult>=0)openPin(firstAdult,parentZone);};
 kidsJellyfinButton.onclick=function(){if(view==='kids'&&config.kidsJellyfin===true)openPin(-1,kidsJellyfinButton);};
 switchFromKids.onclick=showPicker;
 function setKidsCurrent(id){
  Array.prototype.forEach.call(kids.querySelectorAll('.kids-nav button[aria-current]'),function(button){button.removeAttribute('aria-current');});
  document.getElementById(id).setAttribute('aria-current','page');
 }
 ['shows','movies'].forEach(function(kind){
  var id='kids-nav-'+kind;
  document.getElementById(id).onclick=function(){
   setKidsCurrent(id);
   if(window.OSphereKidsShelf)window.OSphereKidsShelf.show(kind);
  };
 });
 browse.onclick=document.getElementById('kids-nav-apps').onclick=function(){
  setKidsCurrent('kids-nav-apps');
  if(appList.firstElementChild)appList.firstElementChild.focus();
 };
 recentNav.onclick=function(){if(recentApps.firstElementChild)recentApps.firstElementChild.focus();};
 document.getElementById('kids-nav-home').onclick=function(){
  setKidsCurrent('kids-nav-home');
  if(window.OSphereKidsShelf)window.OSphereKidsShelf.show('resume',false);
  kids.scrollTop=0;
 };
 cancel.onclick=closePin;
 forgotPin.onclick=function(){showPinStep(true);};
 backToPin.onclick=function(){showPinStep(false);};
 if(window.OSPHERE_PREVIEW&&window.OSPHERE_PREVIEW_KIDS&&firstKids>=0)showKids(firstKids,false);

 function visible(group){return Array.prototype.filter.call(group,function(button){return !button.hidden;});}
 function nextKidsButton(key,focused){
  var nav=visible(kids.querySelectorAll('.kids-nav button')).concat(switchFromKids);
  var groups=[{buttons:nav,cols:nav.length},
   {buttons:visible(document.getElementById('kids-watch-cards').children),cols:4},
   {buttons:visible(appList.children),cols:8},
   {buttons:recent.hidden?[]:visible(recentApps.children),cols:8}
  ].filter(function(group){return group.buttons.length;});
  for(var i=0;i<groups.length;i++){
   var group=groups[i],at=group.buttons.indexOf(focused);
   if(at<0)continue;
   var col=at%group.cols,goUp=key==='ArrowUp';
   if(key==='ArrowLeft')return col>0?group.buttons[at-1]:null;
   if(key==='ArrowRight')return col+1<group.cols?group.buttons[at+1]:null;
   var next=group.buttons[at+(goUp?-group.cols:group.cols)];
   if(next)return next;
   var adjacent=groups[i+(goUp?-1:1)];
   if(!adjacent)return null;
   var rowStart=goUp?Math.floor((adjacent.buttons.length-1)/adjacent.cols)*adjacent.cols:0;
   var destination=Math.floor((col+.5)*adjacent.cols/group.cols);
   return adjacent.buttons[Math.min(rowStart+destination,adjacent.buttons.length-1)];
  }
  return appList.firstElementChild||switchFromKids;
 }
 var keys=Array.prototype.slice.call(keypad.querySelectorAll('button'));
 var legacyKeys={8:'Backspace',9:'Tab',13:'Enter',27:'Escape',37:'ArrowLeft',38:'ArrowUp',39:'ArrowRight',40:'ArrowDown',461:'GoBack'};
 function remoteKey(event){
  if(event.key&&event.key!=='Unidentified')return event.key;
  var code=event.keyCode;
  if(code>=48&&code<=57)return String(code-48);
  if(code>=96&&code<=105)return String(code-96);
  return legacyKeys[code]||'';
 }
 function takeKey(event){event.preventDefault();event.stopImmediatePropagation();}
 function pinTarget(key,focused,reverse){
  if(key==='Tab'){
   var tabStops=!recovery.hidden?[cancel,backToPin]:
    keypad.hidden?[cancel,forgotPin]:[cancel].concat(keys,forgotPin);
   var at=tabStops.indexOf(focused),direction=reverse?-1:1;
   if(at<0)return reverse?tabStops[tabStops.length-1]:cancel;
   return tabStops[(at+direction+tabStops.length)%tabStops.length];
  }
  var forward=key==='ArrowDown'||key==='ArrowRight';
  if(!recovery.hidden)return forward?backToPin:cancel;
  if(keypad.hidden)return forward?forgotPin:cancel;
  if(focused===forgotPin)return key==='ArrowUp'?unlock:forgotPin;
  var index=keys.indexOf(focused);
  if(index<0)return key==='ArrowDown'?keys[1]:cancel;
  if(key==='ArrowUp')return keys[index-3]||cancel;
  if(key==='ArrowDown')return keys[index+3]||forgotPin;
  if(key==='ArrowLeft'&&index%3!==0)return keys[index-1];
  if(key==='ArrowRight'&&index%3!==2)return keys[index+1];
  return focused;
 }
 keys.forEach(function(button){button.onclick=function(){dial(button.getAttribute('data-key'));};});
 document.addEventListener('keydown',function(event){
  if(window.OSphereKidsJellyfin&&window.OSphereKidsJellyfin.dialogOpen())return;
  var key=remoteKey(event),back=key==='Escape'||key==='Backspace'||key==='GoBack'||event.keyCode===461;
  var target=null,focused=document.activeElement;
  if(view==='kids'&&(back||key==='Tab'||key==='Enter'||key.indexOf('Arrow')===0)){
   kids.classList.remove('kids-pointer');
  }
  if(!modal.hidden){
   if(back){
    takeKey(event);
    if(!recovery.hidden)showPinStep(false);
    else if(key==='Backspace'&&event.keyCode!==461&&pin.length)dial('delete');
    else closePin();
    return;
   }
   if(/^[0-9]$/.test(key)&&!pinEntry.hidden&&!keypad.hidden){takeKey(event);if(!event.repeat)dial(key);unlock.focus();return;}
   if(key==='Enter'&&(focused===cancel||focused===forgotPin||focused===backToPin||keys.indexOf(focused)>=0)){
    takeKey(event);if(!event.repeat)focused.click();return;
   }
   if(key==='Tab'||key.indexOf('Arrow')===0){
    target=pinTarget(key,focused,event.shiftKey);
   }
  }else if(view==='choose'){
   if(key==='Enter'&&cards.indexOf(focused)>=0){takeKey(event);if(!event.repeat)focused.click();return;}
   if(key==='ArrowLeft')target=cards[0];
   if(key==='ArrowRight')target=cards[1];
   if(key==='ArrowUp'||key==='ArrowDown')target=cards[cards.indexOf(focused)]||cards[firstKids]||cards[0];
  }else{
   if(back){takeKey(event);showPicker();return;}
   if(key.indexOf('Arrow')===0){
    target=nextKidsButton(key,focused);
    if(!target)takeKey(event);
   }
  }
  if(target||back){takeKey(event);if(target)target.focus();}
 },true);
})();
