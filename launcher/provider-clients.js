/* Account-scoped Plex and Emby API requests. Compatible with the LG CX web engine. */
(function(){
 'use strict';
 if(window.OSPHERE_APP_ONLY)return;
 var plexCloud='https://plex.tv',plexResources='https://clients.plex.tv';
 var version='0.12.0';
 function token(value){
  return typeof value==='string'&&value.length>0&&value.length<=8192&&!/[\x00-\x20\x7f]/.test(value)?value:null;
 }
 function text(value,limit){
  return typeof value==='string'?value.trim().slice(0,limit):'';
 }
 function baseAddress(value,localHttp){
  try{
   var url=new URL(value);
   if(url.username||url.password||url.search||url.hash||!url.hostname)return '';
   // Keep plain HTTP available for local Emby installations only.
   if(url.protocol!=='https:'&&!(url.protocol==='http:'&&localHttp&&
     /^(?:(?:10\.\d{1,3}|192\.168|172\.(?:1[6-9]|2\d|3[01]))(?:\.\d{1,3}){2}|[a-z0-9.-]+\.local)$/i.test(url.hostname)))return '';
   return url.href.replace(/\/+$/,'');
  }catch(error){return '';}
 }
 function request(base,path,method,headers,body,binary,done){
  var xhr=new XMLHttpRequest(),completed=false,limit=binary?1200000:3000000;
  function finish(value,status){
   if(completed)return;
   completed=true;done(value,status||0);
  }
  try{
   xhr.open(method,base+path,true);
   xhr.timeout=6500;
   if(binary)xhr.responseType='blob';
   else xhr.setRequestHeader('Accept','application/json');
   for(var key in headers)xhr.setRequestHeader(key,headers[key]);
   if(body)xhr.setRequestHeader('Content-Type','application/json');
   xhr.onload=function(){
    var status=xhr.status;
    if(status<200||status>=300){finish(null,status);return;}
    if(binary){
     var blob=xhr.response;
     finish(blob&&blob.size&&blob.size<=limit&&/^image\/(?:jpeg|png|webp)$/i.test(blob.type)?blob:null,status);
    }else{
     var data=null;
     try{if(xhr.responseText.length<=limit)data=JSON.parse(xhr.responseText);}catch(error){}
     finish(data,status);
    }
   };
   xhr.onerror=xhr.ontimeout=function(){finish(null,0);};
   xhr.onprogress=function(event){if(event.loaded>limit){xhr.abort();finish(null,0);}};
   xhr.send(body?JSON.stringify(body):null);
  }catch(error){finish(null,0);}
 }
 function plexHeaders(device,access){
  var headers={'X-Plex-Client-Identifier':device,'X-Plex-Product':'OSphere Home','X-Plex-Version':version};
  if(access)headers['X-Plex-Token']=access;
  return headers;
 }
 function embyHeaders(device,access){
  var headers={'X-Emby-Authorization':'Emby Client="OSphere Home", Device="LG webOS TV", DeviceId="'+device+'", Version="'+version+'"'};
  if(access)headers['X-Emby-Token']=access;
  return headers;
 }
 function plexPin(device,done){
  request(plexCloud,'/api/v2/pins?strong=false','POST',plexHeaders(device),null,false,done);
 }
 function checkPlexPin(device,id,done){
  request(plexCloud,'/api/v2/pins/'+encodeURIComponent(id),'GET',plexHeaders(device),null,false,done);
 }
 function servers(device,access,done){
  request(plexResources,'/api/v2/resources?includeHttps=1&includeRelay=0','GET',plexHeaders(device,access),null,false,function(data,status){
   if(!Array.isArray(data)){done(null,status);return;}
   var list=[];
   data.forEach(function(server){
    if(!server||typeof server.provides!=='string'||server.provides.split(',').indexOf('server')<0)return;
    var access=token(server.accessToken),id=text(server.clientIdentifier,100),name=text(server.name,70);
    if(!access||!id||!name||!Array.isArray(server.connections))return;
    var entries=[];
    server.connections.forEach(function(connection){
     var base=connection&&baseAddress(connection.uri,false);
     if(base&&connection.relay!==true&&!entries.some(function(entry){return entry.base===base;})){
      entries.push({base:base,local:connection.local===true});
     }
    });
    entries.sort(function(a,b){return Number(b.local)-Number(a.local);});
    if(entries.length)list.push({id:id,name:name,token:access,bases:entries.slice(0,4).map(function(entry){return entry.base;})});
   });
   done(list.slice(0,20),status);
  });
 }
 function choosePlex(device,server,isCurrent,done){
  var next=0;
  function tryAddress(){
   if(!isCurrent())return;
   var base=server.bases[next++];
   if(!base){done(null);return;}
   request(base,'/','GET',plexHeaders(device,server.token),null,false,function(data){
    if(!isCurrent())return;
    if(data&&data.MediaContainer&&data.MediaContainer.machineIdentifier===server.id){
     // Keep the other addresses: plex.direct and remote URIs change when the public IP or certificate does.
     done({base:base,token:server.token,name:server.name,account:server.id,bases:server.bases.slice(0,4)});
    }else tryAddress();
   });
  }
  tryAddress();
 }
 function signinEmby(device,address,username,password,done){
  var base=baseAddress(address,true);
  if(!base){done(null,400);return;}
  if(!/\/emby$/i.test(base))base+='/emby';
  request(base,'/Users/AuthenticateByName','POST',embyHeaders(device),{Username:username,Pw:password},false,function(data,status){
   var user=data&&data.User,access=data&&token(data.AccessToken);
   done(user&&access&&/^[a-z0-9-]{1,100}$/i.test(user.Id||'')?
    {base:base,token:access,name:text(user.Name,70)||username,account:user.Id}:null,status);
  });
 }
 function plexPath(path){
  return typeof path==='string'&&/^\/library\/metadata\/\d+\/(?:art|thumb)(?:\/\d+)?$/.test(path)?path:'';
 }
 function plexItems(data){
  var container=data&&data.MediaContainer;
  if(!container)return null;
  var items=container.Metadata;
  if(!Array.isArray(items)&&Array.isArray(container.Hub))items=[].concat.apply([],container.Hub.map(function(hub){return hub&&Array.isArray(hub.Metadata)?hub.Metadata:[];}));
  if(!Array.isArray(items))return container.size===0?[]:null;
  return items.filter(function(item){return item&&/^\d+$/.test(item.ratingKey||'')&&text(item.title,160)&&/^(movie|episode)$/.test(item.type);}).map(function(item){
   var art=plexPath(item.art)||plexPath(item.grandparentArt),thumb=plexPath(item.thumb);
   return {Id:String(item.ratingKey),Name:text(item.title,160),Type:item.type==='movie'?'Movie':'Episode',
    SeriesName:text(item.grandparentTitle,160),IndexNumber:item.index,ParentIndexNumber:item.parentIndex,
    RunTimeTicks:item.duration,UserData:{PlaybackPositionTicks:item.viewOffset,LastPlayedDate:Number(item.lastViewedAt)*1000||0},
    DateCreated:Number(item.addedAt)*1000||0,artwork:art||thumb,portrait:!art&&item.type==='movie'};
  });
 }
 function embyItems(data){
  var items=Array.isArray(data)?data:data&&data.Items;
  if(!Array.isArray(items))return null;
  function image(id,type){return '/Items/'+id+'/Images/'+type+'?maxWidth=800&maxHeight=450&quality=76&format=Jpg';}
  return items.filter(function(item){return item&&/^[a-z0-9-]{1,100}$/i.test(item.Id||'')&&text(item.Name,160)&&
   item.IsFolder!==true&&/^(Movie|Episode|Video)$/.test(item.Type);}).map(function(item){
   var tags=item.ImageTags||{},art='',portrait=false;
   if(item.BackdropImageTags&&item.BackdropImageTags.length)art=image(item.Id,'Backdrop');
   else if(tags.Thumb)art=image(item.Id,'Thumb');
   else if(/^[a-z0-9-]{1,100}$/i.test(item.ParentBackdropItemId||'')&&item.ParentBackdropImageTags&&item.ParentBackdropImageTags.length)art=image(item.ParentBackdropItemId,'Backdrop');
   else if(tags.Primary){art=image(item.Id,'Primary');portrait=item.Type!=='Episode';}
   return {Id:item.Id,Name:text(item.Name,160),Type:item.Type,SeriesName:text(item.SeriesName,160),
    IndexNumber:item.IndexNumber,ParentIndexNumber:item.ParentIndexNumber,RunTimeTicks:item.RunTimeTicks,
    UserData:item.UserData||{},DateCreated:item.DateCreated,artwork:art,portrait:portrait};
  });
 }
 function shelf(provider,device,session,kind,done){
  if(provider==='plex'){
   var headers=plexHeaders(device,session.token),limit='?X-Plex-Container-Start=0&X-Plex-Container-Size=12';
   function parse(data,status){done(plexItems(data),status);}
   request(session.base,(kind==='resume'?'/hubs/continueWatching':'/library/recentlyAdded')+limit,'GET',headers,null,false,function(data,status){
    if(kind==='resume'&&status===404)request(session.base,'/hubs/home/continueWatching'+limit,'GET',headers,null,false,parse);
    else parse(data,status);
   });
  }else{
   var path='/Users/'+encodeURIComponent(session.account)+'/Items/'+(kind==='resume'?'Resume':'Latest');
   var options='?Limit=12&IncludeItemTypes=Movie,Episode,Video&EnableUserData=true&EnableImages=true&Fields=DateCreated';
   request(session.base,path+options+(kind==='resume'?'&Recursive=true':'&GroupItems=false'),'GET',embyHeaders(device,session.token),null,false,
    function(data,status){done(embyItems(data),status);});
  }
 }
 function thumbnail(provider,device,session,item,done,active){
  if(!item.artwork||!active()){done(null);return;}
  var isPlex=provider==='plex';
  var path=isPlex?'/photo/:/transcode?width=800&height=450&minSize=1&url='+encodeURIComponent(item.artwork):item.artwork;
  request(session.base,path,'GET',isPlex?plexHeaders(device,session.token):embyHeaders(device,session.token),null,true,function(blob){
   if(!blob||!active()){done(null);return;}
   var url=null;
   try{url=URL.createObjectURL(blob);}catch(error){}
   done(url,item.portrait);
  });
 }
 window.OSphereProviderClients={plexPin:plexPin,checkPlexPin:checkPlexPin,servers:servers,choosePlex:choosePlex,
  signinEmby:signinEmby,shelf:shelf,thumbnail:thumbnail,baseAddress:baseAddress,token:token};
})();
