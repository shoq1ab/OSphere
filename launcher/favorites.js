/* On-TV favorites override the Adult dock. Published shortcuts remain the defaults and Kids policy. */
(function(){
 'use strict';
 function adult(){return !window.OSphereProfiles||window.OSphereProfiles.adult();}
 if(!adult())return;
 var layout=window.OSPHERE_LAYOUT||{};
 var published=normalize(layout.tiles)||[];
 var key=/^[a-f0-9]{64}$/.test(layout.favoriteScope||'')?'osphere-favorites-v1:'+layout.favoriteScope:null;
 var preview=!!window.OSPHERE_PREVIEW;
 var changed=function(){};
 var shortcuts=read()||published;

 function normalize(items){
  if(!Array.isArray(items)||!items.length||items.length>24)return null;
  var seen=Object.create(null),result=[];
  for(var i=0;i<items.length;i++){
   var tile=items[i];
   if(!tile||typeof tile.appId!=='string'||!/^[a-zA-Z0-9._-]{2,110}$/.test(tile.appId)||
      seen[tile.appId]||typeof tile.label!=='string'||!tile.label.trim())return null;
   seen[tile.appId]=true;
   result.push({appId:tile.appId,label:tile.label.trim().slice(0,28),glyph:String(tile.glyph||'▶').slice(0,4),size:tile.size==='wide'?'wide':'normal'});
  }
  return result;
 }
 function read(){
  if(preview||!key)return null;
  try{return normalize(JSON.parse(window.localStorage.getItem(key)||'null'));}catch(error){return null;}
 }
 function save(items,reset){
  if(!adult())return 'Switch to an Adult profile to edit favorites.';
  var next=reset?published:normalize(items);
  if(!next)return 'Choose 1–24 valid favorites.';
  if(!preview){
   if(!key)return 'Rebuild OSphere Home to save on-TV favorites.';
   try{
    if(reset)window.localStorage.removeItem(key);
    else window.localStorage.setItem(key,JSON.stringify(next));
   }catch(error){return 'This TV could not save your favorites.';}
  }
  shortcuts=next;
  changed();
  return '';
 }
 function indexOf(id){
  for(var i=0;i<shortcuts.length;i++)if(shortcuts[i].appId===id)return i;
  return -1;
 }
 function toggle(app){
  var next=shortcuts.slice(),at=indexOf(app.id);
  if(at>=0){
   if(next.length===1)return 'Keep at least one favorite on the dock.';
   next.splice(at,1);
  }else{
   if(next.length===24)return 'The dock holds up to 24 favorites.';
   var defaultTile=published.filter(function(tile){return tile.appId===app.id;})[0];
   next.push(defaultTile||{appId:app.id,label:app.title});
  }
  return save(next,false);
 }
 function move(id,offset){
  var from=indexOf(id),to=from+offset;
  if((offset!==-1&&offset!==1)||from<0||to<0||to>=shortcuts.length)return 'That favorite is already at the end of the list.';
  var next=shortcuts.slice(),item=next.splice(from,1)[0];
  next.splice(to,0,item);
  return save(next,false);
 }
 window.OSphereFavorites={
  list:function(){return shortcuts.slice();},
  has:function(id){return indexOf(id)>=0;},
  toggle:toggle,move:move,reset:function(){return save(null,true);},
  onChange:function(listener){changed=listener;}
 };
})();
