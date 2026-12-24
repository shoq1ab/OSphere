/* Remote and pointer controls for the integrated Jellyfin player. */
(function(){
 'use strict';
 var hideDelay=5500;
 var icons={
  back:'M19 12H5m6-6-6 6 6 6',
  play:'m9 5 11 7-11 7z',
  pause:'M9 5v14m6-14v14',
  replay:'M5 11a7 7 0 1 1 2 6m-2-6V6m0 5h5',
  audio:'M3 9h4l5-4v14l-5-4H3zm12 0a4 4 0 0 1 0 6m3-9a8 8 0 0 1 0 12',
  subtitles:'M4 5h16a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1zm3 6h3m4 0h3M7 15h10',
  options:'M4 6h16M4 12h16M4 18h16M8 4v4m8 2v4m-6 2v4'
 };
 function addIcon(parent,name){
  var namespace='http://www.w3.org/2000/svg';
  var svg=document.createElementNS(namespace,'svg'),path=document.createElementNS(namespace,'path');
  svg.setAttribute('viewBox','0 0 24 24');
  svg.setAttribute('aria-hidden','true');svg.setAttribute('focusable','false');
  path.setAttribute('d',icons[name]);svg.appendChild(path);
  parent.insertBefore(svg,parent.firstChild);
  return path;
 }
 function node(parent,tag,className,text){
  var el=document.createElement(tag);
  if(className)el.className=className;
  if(text)el.textContent=text;
  parent.appendChild(el);
  return el;
 }
 function time(seconds){
  var total=Math.max(0,Math.floor(seconds||0));
  var hours=Math.floor(total/3600),minutes=Math.floor(total/60)%60,rest=total%60;
  return (hours?hours+':':'')+(hours&&minutes<10?'0':'')+minutes+':'+(rest<10?'0':'')+rest;
 }
 function create(overlay,actions){
  function button(parent,label,handler){
   var el=node(parent,'button','',label);
   el.type='button';el.onclick=handler;
   return el;
  }
  var heading=node(overlay,'div','jf-player-heading');
  var back=button(heading,'Back',actions.close);
  back.className='jf-player-exit';
  addIcon(back,'back');
  var titleGroup=node(heading,'div','jf-player-title');
  var title=node(titleGroup,'h2');
  var episode=node(titleGroup,'p');
  var route=node(heading,'span','jf-player-route');
  route.hidden=true;
  var feedback=node(overlay,'div','jf-player-feedback');
  feedback.hidden=true;
  var problemTitle=node(feedback,'h3','','Playback interrupted');
  problemTitle.hidden=true;
  var message=node(feedback,'p','jf-player-status');
  message.setAttribute('role','status');
  var resume=node(feedback,'p','jf-player-resume');
  resume.hidden=true;
  var recovery=node(feedback,'div','jf-player-recovery');
  recovery.hidden=true;
  var retry=button(recovery,'Retry',actions.retry);
  retry.className='jf-player-primary';
  addIcon(retry,'replay');
  var fromBeginning=button(recovery,'Play from beginning',function(){actions.fromBeginning();});
  fromBeginning.hidden=true;
  var recoveryOptions=button(recovery,'Playback options',function(){openSettings(recoveryOptions);});
  var external=button(recovery,'Open Jellyfin app',actions.external);
  var panel=node(overlay,'div','jf-native-controls');
  var timeline=node(panel,'div','jf-player-timeline');
  var elapsed=node(timeline,'span','','0:00');
  var slider=node(timeline,'input');
  slider.type='range';slider.min='0';slider.max='1';slider.value='0';
  slider.setAttribute('aria-label','Playback position');
  var total=node(timeline,'span','','0:00');
  var row=node(panel,'div','jf-player-actions');
  var transport=node(row,'div','jf-player-transport');
  var tools=node(row,'div','jf-player-tools');
  var rewind=button(transport,'−10 s',function(){actions.jump(-10);});
  rewind.setAttribute('aria-label','Back 10 seconds');
  var toggle=button(transport,'',function(){actions.toggle();});
  toggle.className='jf-player-primary';
  var toggleIcon=addIcon(toggle,'play');
  var toggleLabel=node(toggle,'span','','Play');
  var forward=button(transport,'+10 s',function(){actions.jump(10);});
  forward.setAttribute('aria-label','Forward 10 seconds');
  var audio=button(tools,'Audio',function(){showTracks('audio',audio);});
  addIcon(audio,'audio');
  var subtitles=button(tools,'Subtitles',function(){showTracks('subtitles',subtitles);});
  subtitles.className='jf-caption-action';
  addIcon(subtitles,'subtitles');
  var settings=button(tools,'',function(){openSettings(settings);});
  settings.setAttribute('aria-label','Playback options');
  addIcon(settings,'options');
  node(settings,'span','','Options');
  var next=button(tools,'Next episode',actions.next);
  var playbackButtons=[back,rewind,toggle,forward,audio,subtitles,settings,next];
  var recoveryButtons=[back,retry,fromBeginning,recoveryOptions,external];
  var menu=node(overlay,'div','jf-player-menu');
  menu.id='jf-playback-menu';
  menu.setAttribute('role','group');menu.setAttribute('aria-label','Playback options');menu.hidden=true;
  [audio,subtitles,settings,recoveryOptions].forEach(function(control){
   control.setAttribute('aria-expanded','false');
   control.setAttribute('aria-controls',menu.id);
  });
  var timer=null,idleAt=0,idle=false,canHide=false,scrubbing=false,menuButtons=[],menuTrigger=null,lastPercent='',failed=false;
  var lastSecond=-1,lastDuration=-1,lastTimelineFailure=false;
  function activeButtons(){
   return (failed?recoveryButtons:playbackButtons).filter(function(button){return !button.hidden&&!button.disabled;});
  }
  function focusTransport(){(failed?retry:toggle.disabled?overlay:toggle).focus();}
  function openSettings(trigger){openFrom(trigger);showOptions(actions.options());}
  function hideWhenIdle(){
   var remaining=idleAt-Date.now();
   if(remaining>0){timer=setTimeout(hideWhenIdle,remaining);return;}
   timer=null;
   idle=true;overlay.classList.add('jf-player-idle');
  }
  function visibility(){
   if(idle){idle=false;overlay.classList.remove('jf-player-idle');}
   if(canHide&&menu.hidden){
    idleAt=Date.now()+hideDelay;
    if(timer===null)timer=setTimeout(hideWhenIdle,hideDelay);
   }else if(timer!==null){clearTimeout(timer);timer=null;}
  }
  function status(text){
   if(message.textContent!==text)message.textContent=text;
   feedback.hidden=!failed&&!text;
  }
  function openFrom(trigger){
   if(menuTrigger)menuTrigger.setAttribute('aria-expanded','false');
   menuTrigger=trigger;
   trigger.setAttribute('aria-expanded','true');
  }
  function closeMenu(){
   if(menu.hidden)return false;
   menu.hidden=true;menu.textContent='';
   menuTrigger.setAttribute('aria-expanded','false');
   if(menuTrigger.disabled||(panel.hidden&&panel.contains(menuTrigger))||(recovery.hidden&&recovery.contains(menuTrigger)))focusTransport();
   else menuTrigger.focus();
   menuTrigger=null;
   visibility();
   return true;
  }
  function resetMenu(label){
   menu.textContent='';
   var top=node(menu,'div','jf-player-menu-header');
   node(top,'h3','',label);
   menuButtons=[];
   menu.hidden=false;
  }
  function option(label,handler){
   var el=button(menu,label,handler);
   menuButtons.push(el);
   return el;
  }
  function openGroup(group,onBack){
   resetMenu(group.label);
   var selected=null;
   group.entries.forEach(function(entry){
    var el=option(entry.label,function(){closeMenu();entry.choose();});
    if(entry.selected){el.setAttribute('aria-current','true');selected=el;}
   });
   if(onBack)option('Back to playback options',onBack);
   else option('Close',closeMenu);
   visibility();(selected||menuButtons[0]).focus();
  }
  function showTracks(kind,trigger){
   var group=actions.tracks(kind);
   if(!group)return;
   openFrom(trigger);openGroup(group);
  }
  function showOptions(model){
   function backToOptions(){showOptions(actions.options());}
   resetMenu('Playback options');
   model.groups.forEach(function(group){
    option(group.label+' · '+group.current,function(){openGroup(group,backToOptions);});
   });
   if(model.restart)option('Start over',function(){closeMenu();model.restart();});
   option('Playback details',function(){
    resetMenu('Playback details');
    model.details.forEach(function(line){node(menu,'p','',line);});
    option('Back to playback options',backToOptions).focus();
   });
   option('Close',closeMenu);
   visibility();menuButtons[0].focus();
  }
  function paintProgress(){
   var percent=(Number(slider.value)*100/Number(slider.max)).toFixed(2)+'%';
   if(lastPercent===percent)return;
   lastPercent=percent;slider.style.setProperty('--jf-progress',percent);
  }
  slider.oninput=function(){
   scrubbing=true;lastSecond=-1;elapsed.textContent=time(Number(slider.value));paintProgress();visibility();
  };
  slider.onchange=function(){scrubbing=false;actions.seek(Number(slider.value));};
  slider.onblur=function(){scrubbing=false;};
  overlay.addEventListener(window.PointerEvent?'pointermove':'mousemove',visibility);
  overlay.addEventListener('click',visibility);
  return {
   show:visibility,
   dismissMenu:closeMenu,
   remove:function(){clearTimeout(timer);},
   status:status,
   title:function(item){
    title.textContent=item.Name||'Jellyfin playback';
    episode.textContent=item.SeriesName?item.SeriesName+
     (item.ParentIndexNumber!=null?' · S'+item.ParentIndexNumber:'')+(item.IndexNumber!=null?' E'+item.IndexNumber:''):'';
    overlay.setAttribute('aria-label',title.textContent);
   },
   state:function(state){
    var previous=document.activeElement;
    var failureChanged=failed!==state.failed;
    failed=state.failed;canHide=state.playing;
    overlay.classList.toggle('jf-player-failed',failed);
    problemTitle.hidden=recovery.hidden=!failed;
    panel.hidden=failed;
    status(message.textContent);
    if(route.textContent!==state.route)route.textContent=state.route;
    route.hidden=!state.route;
    var icon=state.ended?'replay':state.playing?'pause':'play';
    var label=icon.charAt(0).toUpperCase()+icon.slice(1);
    if(toggleLabel.textContent!==label){
     toggleLabel.textContent=label;toggleIcon.setAttribute('d',icons[icon]);
    }
    toggle.disabled=!state.ready&&!state.ended;
    next.hidden=!state.next;
    settings.disabled=!state.options;
    audio.disabled=!state.audio;subtitles.disabled=!state.subtitles;
    overlay.classList.toggle('jf-player-has-captions',state.captions);
    slider.disabled=rewind.disabled=forward.disabled=!state.seek;
    if(!menu.hidden&&(failureChanged||menuTrigger.disabled))closeMenu();
    if(failureChanged||previous===overlay||previous&&(previous.disabled||previous.hidden))focusTransport();
    visibility();
   },
   focus:focusTransport,
   timeline:function(position,duration){
    if(scrubbing)return;
    var now=Math.max(0,Math.floor(position||0));
    if(now===lastSecond&&duration===lastDuration&&failed===lastTimelineFailure)return;
    lastSecond=now;lastDuration=duration;lastTimelineFailure=failed;
    var limit=duration>0?Math.max(1,Math.ceil(duration)):1;
    if(Number(slider.max)!==limit)slider.max=String(limit);
    var value=String(Math.min(now,limit));
    if(slider.value!==value)slider.value=value;
    paintProgress();
    var label=time(now),length=time(duration);
    resume.hidden=fromBeginning.hidden=!failed||now===0;
    if(!resume.hidden)resume.textContent='Resume at '+label;
    if(elapsed.textContent!==label)elapsed.textContent=label;
    if(total.textContent!==length)total.textContent=length;
    if(slider.getAttribute('aria-valuetext')!==label)slider.setAttribute('aria-valuetext',label);
   },
   key:function(key,reverse,repeat){
    if(key==='Escape'||key==='GoBack'||key==='Backspace'){
     if(!repeat&&!closeMenu())actions.close();
     return true;
    }
    if(key==='MediaPlayPause'||key==='MediaPlay'||key==='MediaPause'||key==='MediaStop'){
     visibility();if(!repeat)actions.toggle(key);return true;
    }
    if(key==='MediaRewind'||key==='MediaFastForward'){
     visibility();actions.jump(key==='MediaRewind'?-10:10);return true;
    }
    if(key==='MediaTrackNext'){actions.next();return true;}
    var arrow=/^Arrow/.test(key);
    if(!arrow&&key!=='Enter'&&key!=='Tab'&&key!==' ')return false;
    var wasHidden=overlay.classList.contains('jf-player-idle');
    visibility();
    if(wasHidden){focusTransport();return true;}
    var focused=document.activeElement;
    if(repeat&&(key==='Enter'||key===' '))return true;
    if(!menu.hidden){
     if(!arrow&&key!=='Tab')return false;
     var menuIndex=menuButtons.indexOf(focused);
     var step=reverse||key==='ArrowLeft'||key==='ArrowUp'?-1:1;
     menuButtons[(menuIndex+step+menuButtons.length)%menuButtons.length].focus();
     return true;
    }
    if(focused===slider&&(key==='ArrowLeft'||key==='ArrowRight')){
     actions.jump(key==='ArrowLeft'?-10:10);return true;
    }
    var visible=activeButtons(),stops=failed||slider.disabled?visible:[slider].concat(visible);
    if(key==='Tab'){
     var current=stops.indexOf(focused);
     stops[(current+(reverse?-1:1)+stops.length)%stops.length].focus();return true;
    }
    if(key==='ArrowUp'&&!failed&&!slider.disabled){slider.focus();return true;}
    if(key==='ArrowDown'&&focused===slider){(toggle.disabled?visible[0]:toggle).focus();return true;}
    if(key==='ArrowLeft'||key==='ArrowRight'){
     var index=visible.indexOf(focused)+(key==='ArrowLeft'?-1:1);
     visible[Math.max(0,Math.min(visible.length-1,index))].focus();return true;
    }
    return arrow;
   }
  };
 }
 window.OSphereJellyfinControls={create:create};
})();
