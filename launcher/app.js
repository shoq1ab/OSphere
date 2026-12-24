(function(){
 if(window.OSphereProfiles&&!window.OSphereProfiles.adult())return;
var cfg=window.OSPHERE_LAYOUT||{};
var body=document.body;
// A TV-side appearance choice overrides the published theme only on this device.
// Read the setting safely; some webOS preview/browser contexts disable storage.
var theme=window.OSphereTheme||'cinematic';
var appOnly=window.OSPHERE_APP_ONLY===true;
var tvTheme=theme.indexOf('osphere-tv')===0;
var easyRead=theme==='easy-read';
var wallpaper=appOnly||theme==='minimal'?'none':theme==='neon'?'midnight':theme==='entertainment'||theme==='retro'?'sunset':'aurora';
var visualSystem=easyRead?'easy-read':appOnly||theme==='minimal'?'oled':theme==='glass'?'ambient':theme==='family'?'family':theme==='neon'||theme==='retro'?'arcade':'cinema';
var typography=theme==='retro'?'retro':theme==='family'||theme==='neon'?'bold':'modern';
var iconFinish=easyRead?'oled':visualSystem==='cinema'?'cinematic':visualSystem==='ambient'?'glass':visualSystem;
body.className=appOnly?'osphere-minimal theme-'+theme+(cfg.showClock===false?' no-clock':''):
 'ui2 visual-'+visualSystem+' '+(easyRead?'':'mode-ambientDock ')+'theme-'+theme+' wallpaper-'+wallpaper+
 (cfg.showClock===false?' no-clock':'')+' type-'+typography+' shape-rounded icon-finish-'+iconFinish+
 ' os-modern'+(tvTheme?' layout-osphere-tv':easyRead?'':' os-reference')+' dock-style-glass dock-pos-center dock-size-regular dock-focus-'+(easyRead?'outline':'glow');
var columns=easyRead?3:4;
body.style.setProperty('--home-columns',String(columns));
document.querySelector('h1').textContent=cfg.title||'Your TV, your way.';
var media=appOnly?null:window.OSPHERE_MEDIA||null;
if(!appOnly&&!window.OSPHERE_PREVIEW){
 try{
  var jfStorage=window.localStorage;
  var pairedServer=jfStorage.getItem('osphere-jf-server-v1');
  if(jfStorage.getItem('osphere-jf-live-v1')==='1'||(pairedServer&&jfStorage.getItem('osphere-jf-session-v1:'+pairedServer))){
   media=null;
   window.OSPHERE_MEDIA=null;
  }
 }catch(storageError){}
}
if(!appOnly&&!media&&window.OSPHERE_DIRECT&&window.OSPHERE_DIRECT.serverUrl&&cfg.jellyfinHero!=='theme'){media={mode:cfg.jellyfinHero,title:'Your Jellyfin library',overview:'Connect Jellyfin on this TV to keep the featured banner up to date.',hasArtwork:false};}
var feature=document.getElementById('jellyfin-feature');
var imageState='not requested';
// Animation is focus-driven only: no background motion or busy GPU effects on OLED TVs.

if(feature&&media&&cfg.jellyfinHero!=='theme'){
 feature.style.display='flex';body.className+=' has-media';imageState='using bundled fallback (no cached artwork)';
 document.getElementById('jf-source').textContent=(media.mode==='resume'?'CONTINUE WATCHING':'RECENTLY ADDED')+' · JELLYFIN';
 document.getElementById('jf-title').textContent=media.title||'Your library';
 var initialTitle=String(media.title||'Your library');if(initialTitle.length>74)feature.className+=' cinema-title-very-long';else if(initialTitle.length>48)feature.className+=' cinema-title-long';
 document.getElementById('jf-overview').textContent=media.overview||'';
 if(media.year)document.getElementById('jf-meta').textContent=String(media.year);
 if(media.hasArtwork){feature.className+=' has-art';
  var heroArt=feature.querySelector('.jf-image');
  if(heroArt){var probe=new Image();probe.onload=function(){if(feature.className.indexOf('has-art')>=0&&feature.className.indexOf('art-ready')<0){feature.className+=' art-ready';if(probe.naturalWidth?probe.naturalWidth<probe.naturalHeight*1.25:media.imageType==='Primary')feature.className+=' poster-art';}imageState='loaded';updateDiagnostics();};probe.onerror=function(){imageState='failed to load';if(feature.className.indexOf('art-ready')<0)feature.className=feature.className.replace(/\s?has-art/g,'');};imageState='loading';probe.src='media-hero.jpg';}else{imageState='artwork element missing';}
 }
}
// Automatic Jellyfin updates are handled inside the launcher by direct-jellyfin.js.
var publishedShortcuts=Array.isArray(cfg.tiles)?cfg.tiles:[];
var favorites=window.OSphereFavorites;
var shortcuts=favorites?favorites.list():publishedShortcuts;
var grid=document.getElementById('grid'),status=document.getElementById('status');
var statusTimer=null;
var diagnostic=null,dockReady=null,lastArrowFrame=null,arrowFramePending=false;
var startupHistoryKey='osphere-startup-history-v1';
function startupMark(name){if(window.OSphereStartup)window.OSphereStartup.mark(name);}
function clockTime(ms){var d=new Date(ms);function two(n){return (n<10?'0':'')+n;}return two(d.getHours())+':'+two(d.getMinutes())+':'+two(d.getSeconds());}
// One line per startup: when the page began loading (wall clock, to compare with
// when Home was pressed) and the milliseconds to each stage after that.
function startupText(){
 var info=window.OSphereStartup&&window.OSphereStartup.summary();if(!info)return '';
 var m=info.marks,parts=[];
 function add(label,key){if(typeof m[key]==='number')parts.push(label+' '+m[key]+' ms');}
 add('paint','first-paint');add('tile','tile-focusable');add('picker','picker-focusable');add('scripts','scripts-done');
 add('load','load');add('Jellyfin','jellyfin-ready');add('sources','sources-ready');add('network','network-checked');
 var launch=info.launch||{type:'',keys:[]};
 var lines=['Started '+(info.navigationStart?clockTime(info.navigationStart):'?')+'  ·  launched by '+(launch.type||'webOS (no launchType)')+
  (launch.keys.length?'  ·  launch parameters: '+launch.keys.join(', '):'')];
 if(parts.length)lines.push(parts.join('  ·  '));
 if(info.relaunchCount){var last=info.relaunches[info.relaunches.length-1];
  lines.push('Home pressed again '+info.relaunchCount+'× without reloading  ·  last '+clockTime(last.at)+(last.type?' ('+last.type+')':''));}
 var history=[];try{history=JSON.parse(window.localStorage.getItem(startupHistoryKey)||'[]');}catch(e){}
 if(Array.isArray(history)&&history.length>1)lines.push('Earlier cold starts (tile ready): '+history.slice(0,-1).slice(-4).map(function(h){return clockTime(h.at)+' '+h.tile+' ms'+(h.type?' '+h.type:'');}).join('  ·  '));
 return lines.join('\n');
}
// Keep the last five cold starts so a slow start after power-on can be compared later.
function saveStartupHistory(){
 var info=window.OSphereStartup&&window.OSphereStartup.summary();if(!info||window.OSPHERE_PREVIEW)return;
 try{
  var history=JSON.parse(window.localStorage.getItem(startupHistoryKey)||'[]');if(!Array.isArray(history))history=[];
  history.push({at:info.navigationStart,tile:info.marks['tile-focusable'],paint:info.marks['first-paint'],load:info.marks.load,type:info.launch?info.launch.type:''});
  window.localStorage.setItem(startupHistoryKey,JSON.stringify(history.slice(-5)));
 }catch(e){}
}
if(window.addEventListener)window.addEventListener('load',function(){setTimeout(saveStartupHistory,4000);});
function updateDiagnostics(){
 if(!diagnostic||diagnostic.style.display!=='block')return;
 var dims=String(window.innerWidth||0)+'×'+String(window.innerHeight||0);
 diagnostic.textContent='OSphere Home 0.12.0  ·  Viewport '+dims+'  ·  Artwork '+imageState+'  ·  '+theme+
  (dockReady===null?'':'  ·  Dock ready '+dockReady+' ms')+(lastArrowFrame===null?'':'  ·  Arrow to frame '+lastArrowFrame+' ms')+
  '\n'+startupText();
}
function showDiagnostics(){
 if(!diagnostic){diagnostic=document.createElement('div');diagnostic.id='osphere-diagnostics';
   diagnostic.setAttribute('aria-live','polite');diagnostic.style.whiteSpace='pre-line';document.body.appendChild(diagnostic);}
 diagnostic.style.display=diagnostic.style.display==='block'?'none':'block';
 lastArrowFrame=null;
 updateDiagnostics();
}
if(window.addEventListener&&window.performance&&window.requestAnimationFrame)window.addEventListener('keydown',function(e){
 if(!diagnostic||diagnostic.style.display!=='block'||arrowFramePending)return;
 if(!/^Arrow/.test(e.key||'')&&(e.keyCode<37||e.keyCode>40))return;
 var start=window.performance.now();
 arrowFramePending=true;
 window.requestAnimationFrame(function(){
  arrowFramePending=false;lastArrowFrame=Math.round(window.performance.now()-start);
  updateDiagnostics();
 });
},true);
var debugZeroCount=0,debugZeroAt=0;
document.addEventListener('keydown',function(e){
 if(e.key==='F9'){showDiagnostics();return;}
 if(e.key==='0'||e.key==='Digit0'){
   if(Date.now()-debugZeroAt>1800)debugZeroCount=0;
   debugZeroAt=Date.now();debugZeroCount++;
   if(debugZeroCount>=3){debugZeroCount=0;showDiagnostics();}
 }
});
function clearStatus(){if(statusTimer){clearTimeout(statusTimer);statusTimer=null;}status.textContent='';status.className='';}
function showStatus(message,isError){clearStatus();status.textContent=message;status.className='status-visible'+(isError?' status-error':'');statusTimer=setTimeout(clearStatus,isError?9000:1800);}
if(!shortcuts.length)showStatus('No shortcuts found. Rebuild and reinstall OSphere Home from your computer.',true);
function artFor(id,glyph){var key=String(id||'').toLowerCase();
 if(key.indexOf('youtube')>=0)return {symbol:'▶',color:'#d42b31',icon:'youtube'};
 if(key.indexOf('jellyfin')>=0)return {symbol:'◆',color:'#7854b9',icon:'jellyfin'};
 if(key.indexOf('moonfin')>=0)return {symbol:'◉',color:'#357faf',icon:'moonfin'};
 if(key.indexOf('netflix')>=0)return {symbol:'N',color:'#ac1d2b',icon:'netflix'};
 if(/(^|\.)apple(?:tv|\.)/.test(key))return {symbol:'TV',color:'#171719',icon:'apple'};
 if(key.indexOf('disney')>=0)return {symbol:'D+',color:'#0a3181',icon:'disney'};
 if(key.indexOf('amazon')>=0)return {symbol:'a',color:'#146b96',icon:'prime'};
 if(key.indexOf('hdmi')>=0)return {symbol:'▣',color:'#405873',icon:'hdmi'};
 if(key.indexOf('home')>=0)return {symbol:'⌂',color:'#2f6d66',icon:'home'};
 if(key.indexOf('spotify')>=0)return {symbol:'♫',color:'#168d51',icon:'spotify'};
 return {symbol:glyph||'▶',color:'#2b5062',icon:'generic'};
}
window.OSphereAppArt=artFor;
function launch(id){
 if(window.OSphereProfiles&&!window.OSphereProfiles.adult())return;
 if(window.OSphereModern&&window.OSphereModern.trackApp)window.OSphereModern.trackApp(id);
 window.OSphereLaunchApp(id,showStatus);
}
var buttons=[];
var lastDockButton=null;
function rememberDockFocus(){
 lastDockButton=this;
 if(body.className.indexOf('focus-on-hero')>=0)body.classList.remove('focus-on-hero');
}
function makeTile(tile){
 var button=document.createElement('button'),a=artFor(tile.appId,tile.glyph);
 button.className='tile tile-brand-'+a.icon;
 button.type='button';if(appOnly)button.title=tile.label;button.setAttribute('aria-label','Open '+tile.label);button.setAttribute('data-app-id',tile.appId);
 var art=document.createElement('span');art.className='art';art.style.setProperty('--art-color',a.color);
 var mark=document.createElement('span');mark.className='app-mark-motion';
 if(window.OSphereAppIcons)mark.appendChild(window.OSphereAppIcons.paint(button,tile.appId,tile.label,false,!easyRead&&theme!=='osphere-minimal-white',true));
 else{
  var img=document.createElement('img');img.className='tile-icon';img.alt='';
  img.src='icons/'+(tvTheme&&['prime','youtube'].indexOf(a.icon)>=0?a.icon+'-tv':a.icon)+'.svg';
  img.onerror=function(){mark.textContent=a.symbol;};mark.appendChild(img);
 }
 art.appendChild(mark);
 var name=document.createElement('span');name.className='tile-label';name.textContent=tile.label;
 button.appendChild(art);button.appendChild(name);
 button.addEventListener('click',function(){launch(tile.appId);});
 button.addEventListener('focus',rememberDockFocus);
 return button;
}
function renderDock(tiles){
 if(window.OSphereAppIcons)window.OSphereAppIcons.release(grid);
 grid.textContent='';
 for(var i=0;i<tiles.length;i++)grid.appendChild(makeTile(tiles[i]));
}
renderDock(shortcuts);
if(window.performance)dockReady=Math.round(window.performance.now());
if(!appOnly)window.OSphereLaunchJellyfin=function(){launch('org.jellyfin.webos');};
if(feature&&feature.style.display!=='none'){var openMedia=document.getElementById('jf-open');if(openMedia){openMedia.onclick=function(){launch('org.jellyfin.webos');};openMedia.addEventListener('focus',function(){if(body.className.indexOf('focus-on-hero')<0)body.className+=' focus-on-hero';});}}
function refreshDockButtons(){
 buttons=Array.prototype.slice.call(grid.querySelectorAll('button'));
 if(buttons.indexOf(lastDockButton)<0)lastDockButton=null;
}
refreshDockButtons();
if(buttons.length){
 if(window.OSPHERE_EMBEDDED_PREVIEW)buttons[0].className+=' studio-preview-focus';
 else buttons[0].focus();
 startupMark('tile-focusable');
 if(shortcuts.length)clearStatus();
}
if(favorites)favorites.onChange(function(){
 renderDock(favorites.list());
 refreshDockButtons();
 if(window.OSphereModern)window.OSphereModern.refreshRecentApps();
});
document.addEventListener('visibilitychange',function(){if(!document.hidden)clearStatus();});
if(window.addEventListener){window.addEventListener('focus',clearStatus);window.addEventListener('pageshow',clearStatus);}
document.addEventListener('keydown',function(e){
 if(easyRead||appOnly)return; // These layouts handle their own grid navigation.
 var featureButton=document.getElementById('jf-open');
 if(featureButton&&document.activeElement===featureButton){if(e.key==='ArrowDown'){e.preventDefault();if(buttons.length)(lastDockButton||buttons[0]).focus();}return;}
 var idx=buttons.indexOf(document.activeElement);if(idx<0)return;
 if(featureButton&&feature&&feature.style.display!=='none'&&e.key==='ArrowUp'&&(body.className.indexOf('mode-ambientDock')>=0||idx<columns)){e.preventDefault();featureButton.focus();return;}var next=idx;if(e.key==='ArrowRight')next=Math.min(idx+1,buttons.length-1);else if(e.key==='ArrowLeft')next=Math.max(idx-1,0);else if(e.key==='ArrowDown')next=Math.min(idx+columns,buttons.length-1);else if(e.key==='ArrowUp')next=Math.max(idx-columns,0);if(body.className.indexOf('mode-ambientDock')>=0){if(e.key==='ArrowDown')next=idx;else if(e.key==='ArrowUp')next=idx;}if(next!==idx){e.preventDefault();buttons[next].focus();}});
if(cfg.showClock!==false){
 var time=document.getElementById('time');
 var timeLabel=time,dateLabel;
 if(appOnly){
  timeLabel=document.createElement('span');timeLabel.className='minimal-time';time.appendChild(timeLabel);
  dateLabel=document.createElement('span');dateLabel.className='minimal-date';time.appendChild(dateLabel);
 }
 var timeFormat=new Intl.DateTimeFormat([],{hour:'numeric',minute:'2-digit'});
 var dateFormat=appOnly?new Intl.DateTimeFormat([],{weekday:'long',month:'long',day:'numeric',year:'numeric'}):null;
 var clock=function(){
  if(document.hidden)return;
  var now=new Date(),label=timeFormat.format(now);
  if(appOnly&&timeFormat.formatToParts){
   label=timeFormat.formatToParts(now).filter(function(part){return part.type!=='dayPeriod';})
    .map(function(part){return part.value;}).join('').trim();
  }
  if(timeLabel.textContent!==label)timeLabel.textContent=label;
  if(dateLabel){
   var date=dateFormat.format(now);
   if(dateLabel.textContent!==date)dateLabel.textContent=date;
  }
 };
 clock();
 if(!window.OSPHERE_EMBEDDED_PREVIEW){
  setInterval(clock,30000);
  document.addEventListener('visibilitychange',clock);
 }
}
})();
