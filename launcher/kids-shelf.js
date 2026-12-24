/* Playback rows only receive the restricted Kids Jellyfin response or offline demo data. */
(function(){
 'use strict';
 if(window.OSPHERE_APP_ONLY)return;
 var profile=(window.OSPHERE_LAYOUT||{}).profiles;
 if(!profile||!window.OSphereProfiles||window.OSphereProfiles.adult())return;
 var host=document.getElementById('kids-watch-cards'),heading=document.getElementById('kids-watch-title');
 var empty=document.getElementById('kids-watch-empty'),status=document.getElementById('kids-status');
 var rows={},kind='resume',preview=window.OSPHERE_PREVIEW&&window.OSPHERE_PREVIEW_KIDS;
 var approved=Array.isArray(profile.kidsAppIds)?profile.kidsAppIds:[];
 var canShow=profile.kidsJellyfin===true&&approved.indexOf('org.jellyfin.webos')>=0;
 function revoke(url){if(url&&url.indexOf('blob:')===0)URL.revokeObjectURL(url);}
 function progress(item){
  var user=item.UserData||{},value=Number(user.PlayedPercentage);
  if(!(value>0)&&Number(item.RunTimeTicks)>0)value=100*Number(user.PlaybackPositionTicks)/Number(item.RunTimeTicks);
  return isFinite(value)?Math.max(0,Math.min(100,value)):0;
 }
 function create(id){
  var card=document.createElement('button'),title=document.createElement('span');
  var meter=document.createElement('span'),fill=document.createElement('i');
  card.type='button';card.className='kids-watch-card';card.setAttribute('data-media-id',id);
  meter.className='kids-watch-progress';meter.setAttribute('role','progressbar');
  meter.setAttribute('aria-label','Watch progress');meter.appendChild(fill);
  card.appendChild(title);card.appendChild(meter);
  card.onclick=function(){
   if(window.OSphereProfiles.canLaunch('org.jellyfin.webos')){
    window.OSphereLaunchApp('org.jellyfin.webos',function(message){status.textContent=message;});
   }
  };
  return card;
 }
 function artwork(card,item,row){
  if(!row.load)return;
  var key=row.key?row.key(item):item.Id;
  if(card.readyArt===key||(card.pendingArt&&card.pendingArt.key===key))return;
  var pending={key:key};
  card.pendingArt=pending;
  function attached(){return card.parentNode===host&&card.pendingArt===pending;}
  row.load(item,function(url){
   if(!attached()){revoke(url);return;}
   card.pendingArt=null;
   if(!url)return;
   if(card.artUrl!==url)revoke(card.artUrl);
   card.artUrl=url;card.readyArt=key;
   card.style.backgroundImage='linear-gradient(0deg,rgba(9,19,53,.78),transparent 72%),url("'+url+'")';
  },attached);
 }
 function paint(){
  var row=rows[kind==='resume'?'resume':'latest']||{};
  var items=(row.items||[]).filter(function(item){
   return item&&item.Id&&item.Name&&(kind==='resume'||item.Type===(kind==='movies'?'Movie':'Episode'));
  }).slice(0,4);
  var old=Object.create(null);
  Array.prototype.forEach.call(host.children,function(card){old[card.getAttribute('data-media-id')]=card;});
  var focused=host.contains(document.activeElement)?document.activeElement:null;
  items.forEach(function(item,index){
   var card=old[item.Id]||create(item.Id);
   if(host.children[index]!==card)host.insertBefore(card,host.children[index]||null);
   var value=progress(item),meter=card.lastChild;
   card.firstChild.textContent=item.SeriesName||item.Name;
   meter.hidden=!(value>0);meter.setAttribute('aria-valuenow',String(Math.round(value)));
   meter.firstChild.style.width=value+'%';
   artwork(card,item,row);
  });
  while(host.children.length>items.length){
   revoke(host.lastElementChild.artUrl);
   host.removeChild(host.lastElementChild);
  }
  if(focused&&focused.parentNode!==host)(host.firstElementChild||document.getElementById('kids-nav-home')).focus();
  empty.hidden=items.length>0;
  empty.textContent=canShow?(kind==='resume'?'Watch a title in Kids Jellyfin to pick up where you left off.':'Browse more in Kids Jellyfin.'):
   'A grown-up can approve and connect Kids Jellyfin to show what you’re watching.';
 }
 window.OSphereKidsShelf={
  set:function(items,section,load,key){
   if(!canShow)return;
   rows[section]={items:items,load:load,key:key};paint();
  },
  clear:function(){rows={};paint();},
  show:function(section,focus){
   kind=section;
   heading.textContent=kind==='shows'?'Shows':kind==='movies'?'Movies':'Continue Watching';
   paint();
   if(focus!==false&&host.firstElementChild)host.firstElementChild.focus();
  }
 };
 if(preview&&window.OSPHERE_PREVIEW_KIDS_MEDIA){
  rows.resume={items:window.OSPHERE_PREVIEW_KIDS_MEDIA,load:function(item,callback){callback(item.Art);}};
  paint();
 }
})();
