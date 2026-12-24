/* Authenticated Jellyfin video playback using the webOS media element. */
(function(){
 'use strict';
 if(window.OSPHERE_PREVIEW||(window.OSphereProfiles&&!window.OSphereProfiles.adult()))return;
 var formats=window.OSphereJellyfinFormats,controls=window.OSphereJellyfinControls;
 var active=null,ticks=10000000;
 var pendingReports=[],reporting=false;
 var remoteKeys={19:'MediaPause',412:'MediaRewind',413:'MediaStop',415:'MediaPlay',
  417:'MediaFastForward',461:'GoBack',10252:'MediaPlayPause'};
 var legacyKeys={8:'Backspace',9:'Tab',13:'Enter',27:'Escape',37:'ArrowLeft',38:'ArrowUp',
  39:'ArrowRight',40:'ArrowDown'};
 var namedKeys={Pause:'MediaPause',Play:'MediaPlay',Stop:'MediaStop',BrowserBack:'GoBack'};
 var playerHistory={osphereJellyfinPlayer:true};

 function close(){
  if(active&&!active.closing){
   active.closing=true;
   active.pause();
   window.history.back();
  }
 }
 function release(restore){
  var player=active;
  if(!player)return;
  active=null;
  player.dispose(restore);
 }
 window.addEventListener('popstate',function(event){
  if(!active||(event.state&&event.state.osphereJellyfinPlayer))return;
  // webOS may handle the remote Back button through history rather than keydown.
  if(!active.closing&&active.dismissMenu()){
   try{window.history.pushState(playerHistory,'');return;}catch(error){}
  }
  release(true);
 });
 window.addEventListener('pagehide',function(){release(false);});
 var hiddenClose=null;
 document.addEventListener('visibilitychange',function(){
  if(hiddenClose!==null){clearTimeout(hiddenClose);hiddenClose=null;}
  if(!active)return;
  if(document.hidden){
   active.pause();
   // A paused video still holds the TV's decoder and buffers. Close it if the launcher stays in
   // the background, so webOS has less reason to close the launcher; Continue Watching resumes it.
   hiddenClose=setTimeout(function(){hiddenClose=null;if(active&&document.hidden)close();},600000);
  }
  else if(!active.allowed())close();
 });
 window.addEventListener('keydown',function(event){
  if(!active)return;
  var key=remoteKeys[event.keyCode]||event.key;
  if(!key||key==='Unidentified')key=legacyKeys[event.keyCode]||'';
  key=Object.prototype.hasOwnProperty.call(namedKeys,key)?namedKeys[key]:key;
  if(active.key(key,event.shiftKey,event.repeat)){
   event.preventDefault();event.stopImmediatePropagation();
  }
 },true);

 // Keep Jellyfin progress writes ordered across stream changes and quick reopens.
 function sendNext(){
  if(reporting||!pendingReports.length)return;
  var report=pendingReports.shift();
  reporting=true;
  report.request('/Sessions/Playing'+report.path,'POST',report.data,function(error){
   reporting=false;
   report.finish(error);
   sendNext();
  });
 }
 function param(url,key,value){
  var matching=[];
  url.searchParams.forEach(function(_,name){if(name.toLowerCase()===key.toLowerCase())matching.push(name);});
  var previous=matching.length?url.searchParams.get(matching[0]):null;
  if(value!==undefined){
   matching.forEach(function(name){url.searchParams.delete(name);});
   if(value!==null)url.searchParams.set(key,value);
  }
  return previous;
 }
 function safeStream(baseAddress,relative,token,deviceId,sessionId,progressive){
  var base=new URL(baseAddress),prefix=base.pathname.replace(/\/$/,'');
  if(typeof relative!=='string'||!relative||relative.indexOf('\\')>=0)return null;
  var path=relative;
  if(path.charAt(0)==='/'&&path.charAt(1)!=='/'&&prefix&&path.indexOf(prefix+'/')!==0)path=prefix+path;
  var url;
  try{url=new URL(path,baseAddress+'/');}catch(error){return null;}
  var validPath=progressive?/^\/Videos\/[a-z0-9-]+\/stream\.mp4$/i.test(url.pathname.slice(prefix.length)):/\.m3u8$/i.test(url.pathname);
  if(url.origin!==base.origin||url.username||url.password||(prefix&&url.pathname.indexOf(prefix+'/')!==0)||!validPath)return null;
  // Jellyfin can return ApiKey and lower-case encoder flags in its HLS URL.
  param(url,'ApiKey',null);
  param(url,'api_key',token);
  param(url,'DeviceId',deviceId);
  param(url,'PlaySessionId',sessionId);
  return url;
 }
 function namedTrack(track,fallback){
  return track.DisplayTitle||[track.Title,track.Language,track.Codec].filter(Boolean).join(' · ')||fallback;
 }
 function chooseDefault(tracks,index){
  return tracks.filter(function(track){return track.Index===index;})[0]||
   tracks.filter(function(track){return track.IsDefault;})[0]||tracks[0]||null;
 }
 function resumeAt(item){
  var position=Number(item.UserData&&item.UserData.PlaybackPositionTicks)/ticks;
  return isFinite(position)&&position>0?position:0;
 }

 function open(initialItem,options,origin){
  if(active||!formats||!controls||!options.allowed())return;
  origin=origin||document.activeElement;
  try{window.history.pushState(playerHistory,'');}
  catch(error){options.error('Could not open the integrated player.');return;}
  var overlay=document.createElement('section');
  overlay.className='jf-native-player';
  overlay.setAttribute('role','dialog');overlay.setAttribute('aria-modal','true');overlay.tabIndex=-1;
  var video=document.createElement('video');
  video.preload='auto';video.setAttribute('playsinline','');
  overlay.appendChild(video);document.body.appendChild(overlay);
  var item=initialItem,sources=[],source=null,sourceSession='',nextItem=null;
  var audio=null,subtitle=null,audioTracks=[],subtitleTracks=[];
  var quality=formats.qualities[0],attempt=null,run=0,clock=null,progressClock=null;
  var playing=false,ended=false,failed=false,nextRequested=false,holdPaused=false;
  var position=resumeAt(item),startedAt=0,firstFrameAt=0,negotiatedAt=0,openedAt=Date.now();
  var methodLabel='Connecting to Jellyfin',failures=[],reduced=false,alternateSegments=false,progressive=false;
  var seekClock=null,pendingSeek=null,lastDirectSeek=0;
  var recoveryArt='';
  var caption=null,captionUrl='',captionRun=0,captionFailed=false;
  var ui=controls.create(overlay,{
   close:close,toggle:toggle,seek:seek,jump:function(seconds){seek((pendingSeek===null?currentPosition():pendingSeek)+seconds);},
   options:menu,tracks:trackMenu,next:next,retry:function(){start(position);},fromBeginning:function(){start(0);},
   external:function(){
    if(!allowed())return;
    var handoff=item;
    var ticksAt=Math.round(position*ticks);
    close();
    options.openApp(handoff,ticksAt);
   }
  });
  var player=active={
   key:function(key,reverse,repeat){if(!allowed()){close();return true;}return ui.key(key,reverse,repeat);},
   dismissMenu:ui.dismissMenu,
   allowed:options.allowed,pause:function(){video.pause();},
   dispose:function(restore){
    clearTimeout(clock);clearInterval(progressClock);run++;
    clearRecoveryArt();
    retire(true,function(){if(restore&&!active&&options.allowed())options.refresh();});
    ui.remove();
    overlay.parentNode.removeChild(overlay);
    if(restore&&options.allowed()&&origin&&document.body.contains(origin))origin.focus();
   }
  };
  function allowed(){return active===player&&!player.closing&&options.allowed();}
  function itemDuration(){
   return Math.max(0,Number(item.RunTimeTicks||source&&source.RunTimeTicks)/ticks||0);
  }
  function currentPosition(){
   return (attempt?attempt.offset:0)+video.currentTime;
  }
  function duration(){
   var length=isFinite(video.duration)&&video.duration>0?video.duration:0;
   if(attempt&&attempt.progressive)return itemDuration()||(length?attempt.offset+length:0);
   return length||itemDuration();
  }
  function update(){
   ui.state({ready:!!(attempt&&(attempt.positioned||attempt.userStart)&&!failed),playing:playing,ended:ended,
    failed:failed,next:!!nextItem,options:!!source||failed,audio:audioTracks.length>0,
    subtitles:subtitleTracks.length>0,captions:!!subtitle,route:attempt&&attempt.positioned?attempt.label:'',seek:!!(attempt&&attempt.started&&duration()&&!failed)});
   ui.timeline(position,duration());
  }
  function rememberPosition(){
   if(attempt&&attempt.started&&!video.seeking&&!video.error&&video.readyState>=2&&isFinite(video.currentTime))position=currentPosition();
  }
  function report(playingAttempt,path,done){
   var entry={path:path,attempt:playingAttempt,request:options.request,data:{
    ItemId:item.Id,MediaSourceId:playingAttempt.sourceId,PlaySessionId:playingAttempt.session,
    PositionTicks:Math.round(position*ticks),PlayMethod:playingAttempt.mode,IsPaused:video.paused,CanSeek:duration()>0,
    AudioStreamIndex:audio&&audio.Index,SubtitleStreamIndex:subtitle?subtitle.Index:-1
   },finish:function(error){
    if(error&&playingAttempt===attempt&&allowed())ui.status('Jellyfin could not save playback progress.');
    if(done)done();
   }};
   var tail=pendingReports[pendingReports.length-1];
   if(path==='/Progress'&&tail&&tail.attempt===playingAttempt&&tail.path==='/Progress')pendingReports.pop();
   pendingReports.push(entry);
   sendNext();
  }
  function stopEncoding(previous){
   if(!previous||previous.mode==='DirectPlay')return;
   options.request('/Videos/ActiveEncodings?deviceId='+encodeURIComponent(options.deviceId)+
    '&playSessionId='+encodeURIComponent(previous.session),'DELETE',null,function(){});
  }
  function clearCaption(){
   captionRun++;captionFailed=false;
   if(caption){video.removeChild(caption);caption=null;}
   if(captionUrl){URL.revokeObjectURL(captionUrl);captionUrl='';}
  }
  function retire(clear,done){
   var previous=attempt;
   if(!ended)rememberPosition();
   attempt=null;playing=false;
   clearTimeout(clock);clearPendingSeek();
   video.pause();
   if(previous&&previous.started){
    report(previous,'/Stopped',function(){stopEncoding(previous);if(done)done();});
   }else{stopEncoding(previous);if(done)done();}
   clearCaption();
   if(clear&&video.hasAttribute('src')){video.removeAttribute('src');video.load();}
  }
  function setCaption(){
   clearCaption();
   if(!formats.textSubtitle(subtitle)||!attempt)return;
   var version=captionRun,selected=subtitle;
   var path='/Videos/'+encodeURIComponent(item.Id)+'/'+encodeURIComponent(attempt.sourceId)+
    '/Subtitles/'+encodeURIComponent(selected.Index)+'/Stream.vtt';
   if(attempt.offset)path+='?StartPositionTicks='+Math.round(attempt.offset*ticks);
   function current(){return allowed()&&version===captionRun;}
   function unavailable(){
    if(current()){captionFailed=true;ui.status('This subtitle track could not load. Choose another track under Subtitles.');}
   }
   options.subtitle(path,function(error,blob){
    if(!current())return;
    if(error||!blob||!blob.size||blob.size>5000000){unavailable();return;}
    captionUrl=URL.createObjectURL(new Blob([blob],{type:'text/vtt'}));
    caption=document.createElement('track');caption.kind='subtitles';
    caption.label=namedTrack(selected,'Subtitles');caption.default=true;
    caption.onerror=unavailable;
    caption.src=captionUrl;
    video.appendChild(caption);
    if(caption.track)caption.track.mode='showing';
   });
  }
  function clearRecoveryArt(){
   if(!recoveryArt)return;
   URL.revokeObjectURL(recoveryArt);
   recoveryArt='';overlay.style.removeProperty('--jf-recovery-art');
  }
  function problem(reason){
   if(!allowed()||failed)return;
   failed=true;failures.push(reason);
   retire(true);
   ui.status(reason);
   update();
   if(options.backdrop){
    var token=run;
    function current(){return allowed()&&failed&&token===run;}
    options.backdrop(item,current,function(url){
     if(!url)return;
     if(!current()){URL.revokeObjectURL(url);return;}
     recoveryArt=url;overlay.style.setProperty('--jf-recovery-art','url("'+url+'")');
    });
   }
  }
  function watchTimeout(kind,milliseconds,onTimeout){
   clearTimeout(clock);
   clock=setTimeout(function(){(onTimeout||recover)(kind);},milliseconds);
  }
  function recover(reason,mediaError){
   if(!allowed()||failed)return;
   var previous=attempt;
   if(!previous){problem(reason);return;}
   var failure=previous.label+': '+reason;
   if(previous.mode==='Transcode'){
    if(progressive){problem(failure);return;}
    if(previous.target!==null||reason.indexOf('saved position')>=0)progressive=true;
    else if(quality.id==='auto'&&!reduced&&!alternateSegments)reduced=true;
    else if((mediaError===3||mediaError===4)&&!alternateSegments)alternateSegments=true;
    else if(mediaError===3||mediaError===4||!previous.started)progressive=true;
    else{problem(failure);return;}
    failures.push(failure);startStream('');return;
   }
   failures.push(failure);
   var copy=previous.mode==='DirectPlay'&&reason.indexOf('saved position')<0?formats.copyCodec(source):'';
   startStream(copy);
  }
  function play(){
   if(!allowed()||!attempt||!attempt.ready)return;
   var previous=attempt;
   watchTimeout('The stream timed out while starting.',previous.mode==='DirectPlay'?14000:35000);
   var promise=video.play();
   if(promise&&promise.catch)promise.catch(function(error){
    if(!allowed()||attempt!==previous||!video.paused)return;
    if(error&&error.name==='NotAllowedError'){
     clearTimeout(clock);previous.userStart=true;update();
     ui.status('Select Play to continue.');ui.focus();
    }
   });
  }
  function toggle(key){
   if(key==='MediaStop')key='MediaPause';
   if(ended){if(key!=='MediaPause')start(0);return;}
   if(!allowed()||!attempt||!attempt.ready)return;
   if(video.paused||holdPaused){if(key!=='MediaPause'){holdPaused=false;play();}}
   else if(key!=='MediaPlay')video.pause();
  }
  function clearPendingSeek(){
   clearTimeout(seekClock);seekClock=null;pendingSeek=null;
  }
  function inSeekRange(seconds){
   var ranges=video.seekable;
   for(var i=0;i<ranges.length;i++)if(seconds>=ranges.start(i)&&seconds<=ranges.end(i))return true;
   return false;
  }
  function seek(seconds){
   if(!allowed()||!attempt||!attempt.started||!isFinite(seconds)||!duration())return;
   var target=Math.max(0,Math.min(duration(),seconds));
   var playerTime=target-attempt.offset;
   clearPendingSeek();
   if(attempt.progressive&&!inSeekRange(playerTime)){
    // Coalesce remote repeats before opening a new Jellyfin stream.
    var previous=attempt;
    pendingSeek=Math.min(target,Math.max(0,duration()-.25));
    ui.timeline(pendingSeek,duration());
    seekClock=setTimeout(function(){
     if(allowed()&&attempt===previous)startStream('',pendingSeek);
    },240);
    return;
   }
   // Holding fast-forward or an arrow sends a key repeat every few frames. Apply the
   // first press at once, then only the latest target every 240 ms, so the TV's HLS
   // and Direct Play pipelines are not asked to fetch segments for every repeat.
   var now=Date.now();
   if(now-lastDirectSeek>=240){
    lastDirectSeek=now;
    try{video.currentTime=playerTime;}
    catch(error){ui.status('Seeking is unavailable in this stream.');}
    return;
   }
   var current=attempt;
   pendingSeek=target;
   ui.timeline(pendingSeek,duration());
   seekClock=setTimeout(function(){
    var latest=pendingSeek;
    seekClock=null;pendingSeek=null;
    if(!allowed()||attempt!==current||latest===null)return;
    lastDirectSeek=Date.now();
    try{video.currentTime=latest-current.offset;}
    catch(error){ui.status('Seeking is unavailable in this stream.');}
   },240-(now-lastDirectSeek));
  }
  function load(url,mode,session,id,label,offset){
   attempt={mode:mode,session:session,sourceId:id,label:label,offset:offset||0,progressive:offset!==undefined,
    ready:true,positioned:false,started:false,target:null};
   methodLabel=label;
   firstFrameAt=0;ended=false;
   video.src=url;video.load();
   setCaption();
   ui.status('Starting '+label+'…');update();
   watchTimeout('The TV did not receive a playable frame.',mode==='DirectPlay'?12000:35000);
   if(mode!=='DirectPlay')play();
  }
  function startStream(copy,seekTo){
   var token=++run,sourceId=source.Id;
   var burn=subtitle&&!formats.textSubtitle(subtitle)?subtitle:null;
   if(seekTo!==undefined)holdPaused=video.paused;
   retire(true);
   if(seekTo!==undefined)position=seekTo;
   // Jellyfin clamps progressive transcodes to five seconds before EOF.
   // Keep the reported movie position aligned with that server-side seek.
   var end=itemDuration();
   if(progressive&&end>0)position=Math.min(position,Math.max(0,end-5));
   var startTicks=progressive?Math.round(position*ticks):0;
   var selectedQuality=(reduced||progressive)&&quality.id==='auto'?formats.qualities[2]:quality;
   var deviceProfile=progressive?formats.progressiveProfile(selectedQuality,burn):
    formats.hlsProfile(selectedQuality,copy,burn,alternateSegments?'mp4':'ts');
   var conversion=progressive?'Progressive MP4':alternateSegments?'HLS MP4 compatibility':
    reduced?'HLS video conversion · 720p fallback':'HLS video conversion';
   methodLabel=copy?'HLS video copy':conversion;
   var requestedAt=Date.now();
   ui.status(copy?'Preparing original video with compatible audio…':'Preparing compatible video with Jellyfin…');update();
   function unavailable(reason){
    if(copy){failures.push(methodLabel+' · '+reason);startStream('');}
    else if(!progressive){failures.push(methodLabel+' · '+reason);progressive=true;startStream('');}
    else problem(methodLabel+' · '+reason);
   }
   var streamKind=progressive?'progressive MP4':'HLS';
   watchTimeout('Jellyfin did not prepare the '+streamKind+' stream.',12000,unavailable);
   options.request('/Items/'+encodeURIComponent(item.Id)+'/PlaybackInfo','POST',{
    UserId:options.userId,MediaSourceId:sourceId,StartTimeTicks:startTicks,
    AudioStreamIndex:audio&&audio.Index,SubtitleStreamIndex:burn?burn.Index:-1,
    MaxAudioChannels:2,MaxStreamingBitrate:deviceProfile.MaxStreamingBitrate,
    EnableDirectPlay:false,EnableDirectStream:false,EnableTranscoding:true,
    AllowVideoStreamCopy:!!copy,AllowAudioStreamCopy:false,AlwaysBurnInSubtitleWhenTranscoding:!!burn,DeviceProfile:deviceProfile
   },function(error,data,status){
    if(!allowed()||token!==run||failed)return;
    negotiatedAt=Date.now()-requestedAt;
    var media=data&&Array.isArray(data.MediaSources)&&data.MediaSources.filter(function(candidate){
     return candidate.Id===sourceId&&candidate.SupportsTranscoding===true&&candidate.TranscodingUrl;
    })[0];
    if(error||!media||!data.PlaySessionId){
     if(status===401||status===403){problem('Jellyfin denied playback (HTTP '+status+'). Check the account’s playback permissions.');return;}
     unavailable('Jellyfin did not offer '+(copy?'a video-copy stream':'a '+streamKind+' stream')+
      (status&&status>=400?' (HTTP '+status+')':'')+'. Check the server’s transcoding log.');
     return;
    }
    var stream=safeStream(options.serverUrl,media.TranscodingUrl,options.token,options.deviceId,data.PlaySessionId,progressive);
    if(!stream){problem('Jellyfin returned an unexpected '+streamKind+' stream URL.');return;}
    if(progressive){
     var offsetTicks=Number(param(stream,'StartTimeTicks')||0);
     if(offsetTicks!==startTicks||/^true$/i.test(param(stream,'Static')||'')){
      problem('Jellyfin did not provide the requested MP4 start position.');return;
     }
     param(stream,'AllowVideoStreamCopy','false');
     param(stream,'AllowAudioStreamCopy','false');
     load(stream.href,'Transcode',data.PlaySessionId,media.Id,conversion,offsetTicks/ticks);
     return;
    }
    var segmentType=param(stream,'SegmentContainer')||media.TranscodingContainer;
    if(alternateSegments&&String(segmentType||'').toLowerCase()!=='mp4'){
     unavailable('Jellyfin did not offer the requested MP4 HLS segments.');return;
    }
    var explicitCopy=param(stream,'AllowVideoStreamCopy');
    var targetCodecs=param(stream,'VideoCodec');
    var copiesVideo=copy&&!/^false$/i.test(explicitCopy||'')&&
     (!targetCodecs||(targetCodecs.toLowerCase().split(',').indexOf(copy)>=0)||targetCodecs.toLowerCase()==='copy');
    param(stream,'AllowVideoStreamCopy',copiesVideo?'true':'false');
    param(stream,'AllowAudioStreamCopy','false');
    var mode=copiesVideo?'DirectStream':'Transcode';
    var label=copiesVideo?'HLS video copy':conversion;
    load(stream.href,mode,data.PlaySessionId,media.Id,label);
   });
  }
  function selectSource(selected){
   source=selected;
   audioTracks=formats.streams(source,'Audio');subtitleTracks=formats.streams(source,'Subtitle');
   audio=chooseDefault(audioTracks,source.DefaultAudioStreamIndex);
   subtitle=subtitleTracks.filter(function(track){return track.Index===source.DefaultSubtitleStreamIndex;})[0]||
    subtitleTracks.filter(function(track){return track.IsForced;})[0]||null;
  }
  function start(seconds,stayPaused){
   if(!allowed())return;
   var token=++run;
   retire(true);
   position=seconds;holdPaused=!!stayPaused;
   clearRecoveryArt();
   failed=false;ended=false;reduced=false;alternateSegments=false;progressive=false;failures=[];openedAt=Date.now();startedAt=firstFrameAt=negotiatedAt=0;
   ui.status('Checking playback with Jellyfin…');
   update();
   if(source&&sourceSession){route();return;}
   var requestedAt=Date.now();
   watchTimeout('Jellyfin did not return playback information.',12000);
   options.request('/Items/'+encodeURIComponent(item.Id)+'/PlaybackInfo','POST',{
    UserId:options.userId,EnableDirectPlay:true,EnableDirectStream:false,EnableTranscoding:false,
    DeviceProfile:formats.directProfile()
   },function(error,data,status){
    if(!allowed()||token!==run||failed)return;
    if(error||!data||!data.PlaySessionId){
     problem('Could not get playback information'+(status?' (HTTP '+status+')':'')+'. Check the Jellyfin connection.');
     return;
    }
    negotiatedAt=Date.now()-requestedAt;
    sources=(Array.isArray(data.MediaSources)?data.MediaSources:[]).filter(function(media){
     return media&&media.Id&&media.Protocol==='File'&&!media.RequiresOpening&&formats.picture(media);
    });
    if(!sources.length){problem('Jellyfin did not return an accessible video file.');return;}
    sourceSession=data.PlaySessionId;
    var suitable=sources.filter(function(media){
     return formats.direct(media,chooseDefault(formats.streams(media,'Audio'),media.DefaultAudioStreamIndex),video);
    })[0];
    selectSource(suitable||sources[0]);
    route();
   });
  }
  function route(){
   if(quality.id==='compatibility'){progressive=true;startStream('');return;}
   var direct=quality.id==='auto'&&(!subtitle||formats.textSubtitle(subtitle))&&formats.direct(source,audio,video);
   if(direct){
    // A new local session identifier keeps stopped reports independent of retries.
    var session=sourceSession;
    if(attemptedDirect[session]){renegotiateDirect();return;}
    attemptedDirect[session]=true;
    var directUrl=options.serverUrl+'/Videos/'+encodeURIComponent(item.Id)+'/stream.'+direct+'?Static=true'+
     '&MediaSourceId='+encodeURIComponent(source.Id)+'&PlaySessionId='+encodeURIComponent(session)+
     '&DeviceId='+encodeURIComponent(options.deviceId)+'&api_key='+encodeURIComponent(options.token);
    load(directUrl,'DirectPlay',session,source.Id,'Direct Play '+direct.toUpperCase());
    return;
   }
   startStream(quality.id==='auto'&&(!subtitle||formats.textSubtitle(subtitle))?formats.copyCodec(source):'');
  }
  var attemptedDirect=Object.create(null);
  function renegotiateDirect(){
   var token=++run;
   var requestedAt=Date.now();
   watchTimeout('Jellyfin did not prepare a new playback session.',12000);
   options.request('/Items/'+encodeURIComponent(item.Id)+'/PlaybackInfo','POST',{
    UserId:options.userId,MediaSourceId:source.Id,AudioStreamIndex:audio&&audio.Index,
    EnableDirectPlay:true,EnableDirectStream:false,EnableTranscoding:false,DeviceProfile:formats.directProfile()
   },function(error,data){
    if(!allowed()||failed||run!==token)return;
    negotiatedAt=Date.now()-requestedAt;
    if(error||!data||!data.PlaySessionId||attemptedDirect[data.PlaySessionId]){startStream('');return;}
    sourceSession=data.PlaySessionId;
    route();
   });
  }
  function next(){
   if(!allowed()||!nextItem)return;
   var episode=nextItem;
   retire(true);
   item=episode;
   sources=[];source=null;sourceSession='';audio=subtitle=null;audioTracks=[];subtitleTracks=[];
   nextItem=null;nextRequested=false;
   ui.title(item);start(resumeAt(item));
  }
  function lookupNext(){
   if(nextRequested||item.Type!=='Episode'||!item.SeriesId)return;
   var currentItem=item;
   nextRequested=true;
   options.request('/Shows/'+encodeURIComponent(item.SeriesId)+'/Episodes?UserId='+encodeURIComponent(options.userId)+
    '&StartItemId='+encodeURIComponent(item.Id)+'&Limit=2&IsMissing=false&EnableUserData=true','GET',null,function(error,data){
    if(error||!allowed()||item!==currentItem||!data||!Array.isArray(data.Items))return;
    var at=data.Items.findIndex(function(candidate){return candidate.Id===currentItem.Id;});
    var following=at>=0?data.Items[at+1]:null;
    if(following&&following.Id&&following.Type==='Episode'){nextItem=following;update();}
   });
  }
  function group(label,values,selection,title,apply){
   return {label:label,current:title(selection),entries:values.map(function(value){
    return {label:title(value),selected:value===selection,choose:function(){if(allowed()&&value!==selection)apply(value);}};
   })};
  }
  function trackMenu(kind){
   if(kind==='audio'){
    if(!audioTracks.length)return null;
    return group('Audio',audioTracks,audio,function(track){return namedTrack(track,'Audio');},
     function(track){change(function(){audio=track;});});
   }
   if(!subtitleTracks.length)return null;
   return group('Subtitles',[null].concat(subtitleTracks),subtitle,function(track){
    return track?namedTrack(track,'Subtitles')+(formats.textSubtitle(track)?'':' · Burn in'):'Off';
   },function(track){
    if(attempt&&attempt.positioned&&!ended&&!failed&&(!subtitle||formats.textSubtitle(subtitle))&&(!track||formats.textSubtitle(track))){
     subtitle=track;setCaption();update();
     if(attempt.started)report(attempt,'/Progress');
    }else change(function(){subtitle=track;});
   });
  }
  function menu(){
   var groups=[],picture=source&&formats.picture(source);
   if(sources.length>1)groups.push(group('Version',sources,source,function(version){
    return version.Name||formats.container(version).toUpperCase();
   },function(version){change(function(){selectSource(version);});}));
   if(audioTracks.length)groups.push(trackMenu('audio'));
   if(subtitleTracks.length)groups.push(trackMenu('subtitles'));
   groups.push(group('Quality',formats.qualities,quality,function(value){return value.label;},
    function(value){change(function(){quality=value;});}));
   var details=[methodLabel];
   if(picture)details.push('Source · '+formats.container(source).toUpperCase()+' · '+String(picture.Codec||'Unknown').toUpperCase()+
    ' · '+picture.Width+' × '+picture.Height+' · '+formats.range(picture));
   if(audio)details.push('Audio · '+namedTrack(audio,'Selected track')+
    (audio.Codec?' · '+audio.Codec.toUpperCase():'')+(audio.Channels?' · '+audio.Channels+' channels':''));
   details.push('Subtitles · '+(subtitle?namedTrack(subtitle,'Selected track')+
    (formats.textSubtitle(subtitle)?' · Text':' · Burn-in'):'Off'));
   if(video.videoWidth)details.push('Output · '+video.videoWidth+' × '+video.videoHeight);
   if(firstFrameAt)details.push('First frame · '+((firstFrameAt-openedAt)/1000).toFixed(1)+' s');
   if(negotiatedAt)details.push('Jellyfin reply · '+(negotiatedAt/1000).toFixed(1)+' s');
   if(startedAt)details.push('Started playback · '+((startedAt-openedAt)/1000).toFixed(1)+' s');
   return {groups:groups,details:details.concat(failures),restart:position>0?function(){
    if(attempt&&attempt.started&&!attempt.progressive){seek(0);if(video.paused)play();}
    else start(0);
   }:null};
  }
  function change(apply){
   // The stopped event must use the old tracks and playback position.
   var stayPaused=holdPaused||!!(attempt&&attempt.positioned&&video.paused);
   retire(true);
   apply();start(position,stayPaused);
  }

  function showPausedFrame(){
   if(!holdPaused||!attempt||!attempt.positioned||video.readyState<2)return;
   clearTimeout(clock);
   video.pause();
   position=currentPosition();
   if(!captionFailed)ui.status('');
   update();
  }
  function positioned(){
   attempt.positioned=true;
   if(holdPaused)showPausedFrame();
   else if(video.paused)play();
  }
  function positionStream(hasData){
   if(!allowed()||!attempt||!attempt.ready||attempt.positioned||attempt.target!==null)return;
   var goal=position-attempt.offset,end=duration(),itemEnd=itemDuration();
   if(!attempt.progressive&&goal>0&&itemEnd>0&&goal>=itemEnd)goal=0;
   if(goal<.25||Math.abs(video.currentTime-goal)<.25){
    positioned();
    return;
   }
   // Some native HLS implementations expose their seek range only after data arrives.
   if(!hasData&&!inSeekRange(goal))return;
   if(!end||goal>=end){recover('The TV could not find the saved position.');return;}
   attempt.target=goal;
   ui.status('Seeking to your saved position…');
   watchTimeout('The TV could not reach the saved position.',15000);
   video.pause();
   try{video.currentTime=goal;}catch(error){recover('The TV could not reach the saved position.');}
  }
  video.addEventListener('loadedmetadata',function(){positionStream(false);});
  video.addEventListener('loadeddata',function(){
   if(!allowed()||!attempt)return;
   if(!firstFrameAt)firstFrameAt=Date.now();
   positionStream(true);
  });
  video.addEventListener('canplay',function(){if(allowed())showPausedFrame();});
  video.addEventListener('seeked',function(){
   if(!allowed()||!attempt)return;
   if(attempt.target!==null){
    if(Math.abs(video.currentTime-attempt.target)>1){recover('The TV could not reach the saved position.');return;}
    attempt.target=null;positioned();
   }else if(attempt.started){position=currentPosition();report(attempt,'/Progress');}
  });
  video.addEventListener('playing',function(){
   if(!allowed()||!attempt||!attempt.ready){video.pause();return;}
   if(!attempt.positioned)return;
   if(holdPaused){showPausedFrame();return;}
   clearTimeout(clock);
   playing=true;rememberPosition();
   if(!attempt.started)position=currentPosition();
   if(!startedAt)startedAt=Date.now();
   if(!captionFailed)ui.status('');
   if(!attempt.started){attempt.started=true;report(attempt,'');lookupNext();}
   else report(attempt,'/Progress');
   if(options.activity)options.activity();
   update();
  });
  video.addEventListener('timeupdate',function(){
   if(!attempt||!attempt.started||!attempt.positioned||video.seeking)return;
   rememberPosition();
   if(pendingSeek===null)ui.timeline(position,duration());
  });
  video.addEventListener('pause',function(){
   if(!allowed()||!attempt||!attempt.started||video.ended)return;
   clearTimeout(clock);playing=false;
   rememberPosition();report(attempt,'/Progress');update();
  });
  video.addEventListener('waiting',function(){
   if(!allowed()||!attempt||!attempt.started||video.paused)return;
   ui.status('Buffering…');watchTimeout('The stream stopped buffering.',35000);
  });
  video.addEventListener('ended',function(){
   if(!allowed()||!attempt)return;
   if(attempt.progressive&&itemDuration()>currentPosition()+5){
    rememberPosition();problem('The MP4 stream ended before the title finished.');return;
   }
   position=attempt.progressive?currentPosition():duration();ended=true;
   retire(false,function(){if(allowed())options.refresh();});
   ui.status('Playback finished');update();ui.focus();
  });
  video.addEventListener('error',function(){
   if(!allowed()||!attempt||!attempt.ready)return;
   var code=video.error&&video.error.code;
   var error={1:'The media request was aborted.',2:'A network error interrupted the stream.',
    3:'The TV could not decode the stream.',4:'The TV rejected the media format.'};
   var stage=attempt.target!==null?' While seeking to the saved position.':!attempt.started?' Before playback started.':'';
   recover((error[code]||'A media error occurred.')+(code?' (code '+code+')':'')+stage,code);
  });
  progressClock=setInterval(function(){
   if(!allowed()){close();return;}
   if(playing&&attempt&&attempt.started&&!video.paused&&!document.hidden){
    if(options.activity)options.activity();
    rememberPosition();report(attempt,'/Progress');
   }
  },10000);
  ui.title(item);start(position);ui.focus();
 }
 window.OSphereJellyfinPlayer={close:close,open:open,isOpen:function(){return !!active;}};
})();
