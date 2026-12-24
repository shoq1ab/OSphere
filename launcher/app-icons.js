/* App icons use a packaged override, a catalog icon, or the bundled grid symbol. */
(function(){
 'use strict';
 var marks=[
  ['alexa',/^com\.(?:webos|palm)\.app\.(?:amazon[._-]?)?alexa |^amazon\.alexa |\s(?:lg |amazon )?alexa$/,null,'#113b5b','#267ca3'],
  ['lg-gaming-portal',/^com\.webos\.app\.(?:gamingportal|gameportal|gamecenter) |\b(?:lg )?gam(?:ing|e)[ ._-]*portal\b/,null,'#251b51','#594d9d'],
  ['osphere-media-test',/^com\.afs\.ospheremediatest |\bosphere[ ._-]*media[ ._-]*test\b/,null,'#161f46','#4362b4'],
  ['sports-alert',/^com\.webos\.app\.sports[._-]?alerts? |\bsports[ ._-]*alerts?\b/,null,'#513817','#975d34'],
  ['osphere',/^com\.afs\.oledlauncher |\bosphere home\b/,null,'#101b38','#365fbd'],
  ['settings',/^com\.(?:palm|webos)\.app\.settings |\b(?:tv settings|all settings|quick settings)\b/,null,'#203046','#465b7b'],
  ['live-tv',/^com\.webos\.app\.livetv |\slive[ ._-]*tv$/,null,'#551d42','#ae3c72'],
  ['media-player',/^com\.webos\.app\.(?:photovideo|smartshare|mediaplayer) |\b(?:media player|photos?\s*(?:&|and)\s*videos?)\b/,null,'#0b424f','#147d91'],
  ['music-player',/^com\.webos\.app\.music |\b(?:music player|my music)\b/,null,'#571b56','#a53a8d'],
  ['screen-share',/^com\.webos\.app\.(?:screenshare|miracast) |\b(?:screen[ ._-]*share|miracast)\b/,null,'#16465e','#2e7a9a'],
  ['home-dashboard',/^com\.webos\.app\.(?:thinq|dashboard|homeconnect) |\b(?:home dashboard|home hub|lg thinq)\b/,null,'#153e39','#327b68'],
  ['airplay',/\b(?:airplay|air play)\b/,null,'#182e51','#476ca4'],
  ['multi-view',/\bmulti[ ._-]*view\b/,null,'#292b66','#5b5ab4'],
  ['tv-guide',/^com\.webos\.app\.tvguide |\b(?:tv guide|program(?:me)? guide)\b/,null,'#50391b','#95632d'],
  ['user-guide',/^com\.webos\.app\.tvuserguide |\b(?:user guide|user manual)\b/,null,'#263765','#5468b1'],
  ['homebrew',/^org\.webosbrew\.hbchannel |\bhomebrew[ ._-]*channel\b/,null,'#0d3649','#2d6c87'],
  ['home-chooser',/^org\.webosbrew\.homechooser |\bhome[ ._-]*chooser\b/,null,'#184458','#3e8290'],
  ['moonlight',/\bmoonlight\b/,null,'#25354f','#596686'],
  ['steam-link',/\bsteam[ ._-]*link\b/,null,'#1a3d62','#3473aa'],
  ['retroarch',/\bretroarch\b/,null,'#312245','#684a84'],
  ['kodi',/\bkodi\b|^org\.xbmc\.kodi /,null,'#07375a','#1979a7'],
  ['smartone',/\bsmart[ ._-]*one\b|\bsmartoneiptv\b/,null,'#45244c','#854778'],
  ['ss-iptv',/\bss[ ._-]*iptv\b/,null,'#153e5b','#246f96'],
  ['iptv-smarters',/\b(?:iptv[ ._-]*smarters|smarters[ ._-]*player)\b/,null,'#1b413d','#328a72'],
  ['duplexplay',/\bduplex[ ._-]*(?:play|iptv)\b/,null,'#4c2e24','#9a6146'],
  ['ottplayer',/\bott[ ._-]*player\b/,null,'#183b3b','#397c77'],
  ['stremio',/\bstremio\b/,null,'#302058','#654da1'],
  ['tiktok',/\btik[ ._-]*tok\b/,null,'#111726','#34405a'],
  ['web-video-caster',/\bweb[ ._-]*video[ ._-]*(?:caster|cast)\b|^com\.instantbits\.cast\./,null,'#4e3223','#926042'],
  ['fandango',/\b(?:fandango|vudu)\b/,null,'#512b24','#a05c36'],
  ['kanopy',/\bkanopy\b/,null,'#512a23','#b85c3c'],
  ['hoopla',/\bhoopla\b/,null,'#182d61','#416dba'],
  ['vevo',/\bvevo\b/,null,'#4d1c30','#a03c53'],
  ['tunein',/\btune[ ._-]*in\b/,null,'#0c4146','#27848a'],
  ['siriusxm',/\bsirius[ ._-]*xm\b/,null,'#25295c','#505dc1'],
  ['qobuz',/\bqobuz\b/,null,'#1a356c','#3a73ba'],
  ['filmzie',/\bfilmzie\b/,null,'#54243e','#934e68'],
  ['amc-plus',/\bamc(?:plus|[ ._-]*\+|[ ._-]plus\b)/,null,'#27372b','#506953'],
  ['angel',/\bangel studios\b|^com\.angelstudios\.|\sangel$/,null,'#51361d','#947640'],

  ['youtube-kids',/youtube[\W_]*kids|youtubekids/,null,'#e8e6fd','#fbf4ff','#181429'],
  ['youtube-music',/youtube[\W_]*music/],['youtube',/youtube/,'youtube.svg','#d7deee','#fff','#121826'],
  ['netflix',/netflix/,'netflix.svg','#09090e','#2a2432'],
  ['prime',/prime[\s._-]*video|^amazon |amazon.*video/,'prime.svg','#0043c2','#149ffa'],
  ['disney',/disneyplus|disney\s*\+|disney plus/,'disney.svg','#001134','#0068c9'],
  ['applemusic',/apple[. _-]*music|music\.apple/],['apple',/appletv|apple tv/,'apple.svg','#080b12','#303642'],
  ['jellyfin',/jellyfin/,'jellyfin.svg','#10102b','#34235a'],['moonfin',/moonfin/,'moonfin.svg'],
  ['spotifykids',/spotify[\W_]*kids/,null,'#006448','#1bb978'],['spotify',/spotify/,'spotify.svg','#07241d','#154737'],
  ['hulu',/hulu/,null,'#00131b','#133a48'],['max',/hbo[ ._-]*max|(?:^|[ ._-])max(?:$|[ ._-])/,null,'#040f95','#1474ff'],
  ['paramount',/paramount|cbsallaccess/,null,'#0037b6','#069ff8'],['crunchyroll',/crunchyroll/,null,'#bd4104','#ff9c18'],
  ['pbskids',/pbs[\W_]*kids/,null,'#398907','#92cf15'],['pbs',/\bpbs\b/,null,'#19386d','#3f70b1'],['nick',/nickelodeon|(?:^|[ ._-])nick(?:$|[ ._-])/,null,'#bf3503','#ff9626'],
  ['peacock',/peacock/],['tubi',/tubi/],['roku',/roku/],['pluto',/pluto/],['espn',/espn/],
  ['dazn',/dazn/],['fubo',/fubo/],['sling',/sling/],['plex',/^cdp-30 |plex/],['emby',/emby/],
  ['lgchannels',/lg[ ._-]*channels|channelplus|lgchannels/,null,'#3b1c47','#864a79'],
  ['lgstore',/lg[ ._-]*store|content store|com\.webos\.app\.discovery/,null,'#451d36','#98436d'],
  ['discovery',/discoveryplus|discovery\s*\+|discovery plus/],['britbox',/britbox/],['itvx',/itvx|itv hub/],
  ['bbc',/iplayer/],['now',/now\.tv|now tv|nowtv/],['rakuten',/rakuten/],['justwatch',/justwatch/],
  ['deezer',/deezer/],['pandora',/pandora/],['tidal',/tidal/],['twitch',/twitch/],['kick',/\bkick\b/],
  ['vimeo',/vimeo/],['dailymotion',/dailymotion/],['mlb',/\bmlb\b/],['nba',/\bnba\b/],['nfl',/\bnfl\b/],['mls',/\bmls\b/],
  ['shahid',/shahid/],['starz',/starz/],['mubi',/\bmubi\b/],['acorn',/acorn/],['crave',/\bcrave\b/],
  ['stan',/\bstan\b/],['binge',/\bbinge\b/],['kayo',/kayo/],['viaplay',/viaplay/],['canal',/canalplus|canal\+/],
  ['joyn',/joyn/],['rtl',/rtlplus|rtl\+/],['ard',/ardmediathek|ard mediathek/],['zdf',/\bzdf\b/],['arte',/\barte\b/],
  ['molotov',/molotov/],['videoland',/videoland/],['movistar',/movistar/],['atres',/atresplayer/],['rtve',/rtve/],
  ['mediaset',/mediaset/],['raiplay',/raiplay|rai play/],['viki',/\bviki\b/],['viu',/\bviu\b/],['bilibili',/bilibili/],
  ['directv',/directv/],['xfinity',/xfinity/],['spectrum',/spectrum/],['philo',/\bphilo\b/],['haystack',/haystack/],
  ['newsmax',/newsmax/],['weather',/accuweather|weather channel/],['browser',/\.browser|web browser/,null,'#152a58','#395c9f'],
  ['gallery',/\.(?:art)?gallery|\s(?:lg |art )?gallery$/,null,'#292750','#624ca0'],['geforce',/geforce/],['xbox',/xbox/],['amazonmusic',/amazon[. _-]*music/],
  ['iheartradio',/iheart[ ._-]*radio/],['audible',/audible/],['hdmi',/\.hdmi|^hdmi|^com\.webos\.app\.input(?:picker|mgr) |\b(?:tv inputs|lg inputs)\b/,'hdmi.svg'],['home',/^com\.webos\.app\.home |\blg home$/,'home.svg']
 ];
 var palette=[['#132142','#415695'],['#211343','#683ab1'],['#062f3b','#157b8a'],['#3a1835','#9b4274'],['#172e2a','#427d65'],['#302536','#77618f']];
 var cache=Object.create(null);
 var observer,customIcons;
 function lookup(id,title){
  var name=String(title||id||'App').trim(),key=String(id||'').toLowerCase()+' '+name.toLowerCase();
  if(cache[key])return cache[key];
  var hash=0,i,found=null;
  for(i=0;i<key.length;i++)hash=(hash*31+key.charCodeAt(i))>>>0;
  for(i=0;i<marks.length;i++)if(marks[i][1].test(key)){found=marks[i];break;}
  var colors=palette[hash%palette.length];
  var result={id:found?found[0]:'custom',legacy:found&&found[2]||null,
   asset:found?(found[2]?null:found[0]+'.png'):'app-grid.png',bottom:found&&found[3]||colors[0],
   top:found&&found[4]||colors[1],ink:found&&found[5]||'#fff'};
  cache[key]=result;
  return result;
 }
 function customPath(id,desktop,override){
  var ref,tvId;
  if(desktop){ref=override&&override.icon;tvId=override&&override.tvId;}
  else{
   if(!customIcons){
    customIcons=Object.create(null);
    ((window.OSPHERE_LAYOUT||{}).tiles||[]).forEach(function(tile){
     if(tile.icon)customIcons[tile.appId]=tile.icon;
    });
   }
   ref=customIcons[id];
  }
  if(typeof ref!=='string'||!/^[a-f0-9]{64}$/.test(ref))return '';
  if(desktop||window.OSPHERE_PREVIEW){
   if(!desktop)tvId=new URLSearchParams(window.location.search).get('tvId');
   return tvId?'/api/launcher-app-icon?tvId='+encodeURIComponent(tvId)+'&icon='+ref:'';
  }
  return 'custom-app-icons/'+ref.slice(0,32)+'.png';
 }
 function paint(node,id,title,desktop,wide,defer,override){
  var brand=lookup(id,title);
  node.style.setProperty('--badge-top',brand.top);
  node.style.setProperty('--badge-bottom',brand.bottom);
  node.style.setProperty('--badge-ink',brand.ink);
  node.setAttribute('data-brand',brand.id);
  var badge=document.createElement('span');
  badge.className='app-badge';badge.setAttribute('aria-hidden','true');
  var custom=customPath(id,desktop,override);
  var catalogPath=desktop?'/app-badges/':'app-icons/';
  var generic=catalogPath+'app-grid.png';
  var img=document.createElement('img');
  img.alt='';img.className='tile-icon';img.decoding='async';
  var asset=brand.legacy;
  if(wide&&brand.id==='prime')asset='prime-tv.svg';
  if(wide&&brand.id==='youtube')asset='youtube-tv.svg';
  var builtIn=asset?(desktop?'/launcher-icons/':'icons/')+asset:catalogPath+brand.asset;
  var src=custom||builtIn;
  if(custom)img.setAttribute('data-custom-app-icon','');
  img.onerror=function(){
   if(custom){
    custom='';
    img.removeAttribute('data-custom-app-icon');
    img.src=builtIn;
   }else if(img.getAttribute('src')!==generic)img.src=generic;
   else badge.textContent='▦';
  };
  badge.appendChild(img);
  if(defer&&window.IntersectionObserver){
   if(!observer)observer=new IntersectionObserver(function(entries){
    entries.forEach(function(entry){
     if(entry.isIntersecting){observer.unobserve(entry.target);entry.target.src=entry.target.getAttribute('data-badge-src');}
    });
   },{rootMargin:'70px'});
   img.setAttribute('data-badge-src',src);observer.observe(img);
  }else img.src=src;
  return badge;
 }
 function release(host){
  if(observer)Array.prototype.forEach.call(host.querySelectorAll('[data-badge-src]'),function(image){observer.unobserve(image);});
 }
 window.OSphereAppIcons={lookup:lookup,paint:paint,release:release};
})();
