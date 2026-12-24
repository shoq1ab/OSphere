/* Profile-scoped, paginated Jellyfin browsing for the TV remote. */
(function(){
 'use strict';
 if(window.OSPHERE_PREVIEW||(window.OSphereProfiles&&!window.OSphereProfiles.adult()))return;
 var active=null,columns=4,limit=12;
 var legacyKeys={8:'Backspace',9:'Tab',27:'Escape',37:'ArrowLeft',38:'ArrowUp',39:'ArrowRight',40:'ArrowDown',461:'GoBack'};
 function close(){
  var library=active;
  if(!library)return;
  active=null;
  library.clearArt();
  library.dialog.parentNode.removeChild(library.dialog);
  if(library.options.allowed()&&library.origin&&document.body.contains(library.origin))library.origin.focus();
 }
 function element(parent,tag,className,text){
  var node=document.createElement(tag);
  if(className)node.className=className;
  if(text)node.textContent=text;
  parent.appendChild(node);
  return node;
 }
 function button(parent,text,handler){
  var node=element(parent,'button','',text);
  node.type='button';
  node.onclick=handler;
  return node;
 }
 function frame(type,title,parentId){
  return {type:type,title:title,parentId:parentId||'',start:0,selected:null};
 }
 function itemPath(userId,page){
  var params=new URLSearchParams();
  params.set('IncludeItemTypes',page.type);
  params.set('Recursive',page.parentId?'false':'true');
  if(page.parentId)params.set('ParentId',page.parentId);
  params.set('SortBy',page.parentId?'IndexNumber,SortName':'SortName');
  params.set('StartIndex',page.start);
  params.set('Limit',limit);
  params.set('EnableUserData','true');
  params.set('EnableTotalRecordCount','true');
  return '/Users/'+encodeURIComponent(userId)+'/Items?'+params.toString();
 }
 function open(category,options,play,origin){
  if(active||!options.allowed())return;
  var host=element(document.body,'section','jf-library');
  host.setAttribute('role','dialog');
  host.setAttribute('aria-modal','true');
  host.setAttribute('aria-labelledby','jf-library-heading');
  var header=element(host,'div','jf-library-header');
  var title=element(header,'h2','','Jellyfin Library');
  title.id='jf-library-heading';
  var movies=button(header,'Movies',function(){root('Movie');});
  var shows=button(header,'TV Shows',function(){root('Series');});
  var back=button(header,'Back',goBack);
  var grid=element(host,'div','jf-library-grid');
  var notice=element(host,'p','jf-library-status');
  notice.setAttribute('role','status');
  var footer=element(host,'div','jf-library-pages');
  var previous=button(footer,'Previous page',function(){turn(-limit);});
  var pageLabel=element(footer,'span');
  var next=button(footer,'Next page',function(){turn(limit);});
  var library=active={dialog:host,origin:origin||document.activeElement,options:options,clearArt:clearArt};
  var stack=[],art=[],generation=0,keys=[],visibleItems=Object.create(null);
  function clearArt(){
   art.forEach(function(url){URL.revokeObjectURL(url);});
   art=[];
  }
  function root(type){
   stack=[frame(type,type==='Movie'?'Movies':'TV Shows')];
   render(true);
  }
  function goBack(){
   if(stack.length===1){close();return;}
   stack.pop();render(true);
  }
  function turn(delta){
   var page=stack[stack.length-1];
   page.start=Math.max(0,page.start+delta);
   page.selected=null;
   render(true);
  }
  function refresh(){
   if(!options.allowed())return;
   var page=stack[stack.length-1],run=generation;
   options.request(itemPath(options.userId,page),'GET',null,function(error,data){
    if(error||active!==library||run!==generation||!options.allowed()||!data||!Array.isArray(data.Items))return;
    data.Items.slice(0,limit).forEach(function(item){
     if(item&&visibleItems[item.Id])visibleItems[item.Id].UserData=item.UserData;
    });
   });
  }
  library.refresh=refresh;
  function render(restore){
   if(!options.allowed()){close();return;}
   var page=stack[stack.length-1],run=++generation;
   function current(){return active===library&&run===generation&&options.allowed();}
   title.textContent=page.title+' · Jellyfin';
   movies.setAttribute('aria-pressed',String(stack[0].type==='Movie'));
   shows.setAttribute('aria-pressed',String(stack[0].type==='Series'));
   notice.textContent='Loading…';
   previous.disabled=next.disabled=true;
   pageLabel.textContent='';
   clearArt();
   grid.textContent='';
   keys=[];
   visibleItems=Object.create(null);
   if(restore||document.activeElement===previous||document.activeElement===next)back.focus();
   options.request(itemPath(options.userId,page),'GET',null,function(error,data){
    if(!current())return;
    if(error||!data||!Array.isArray(data.Items)){
     notice.textContent='Could not load this library page.';
     previous.disabled=page.start===0;
     // Retry in place, so a dropped request does not send the viewer back to the start.
     var retry=button(grid,'Try again',function(){if(current())render(true);});
     keys=[retry];
     if(document.activeElement===back||!grid.contains(document.activeElement))retry.focus();
     return;
    }
    var items=data.Items.slice(0,limit);
    previous.disabled=page.start===0;
    var total=Number(data.TotalRecordCount);
    next.disabled=isFinite(total)?page.start+items.length>=total:items.length<limit;
    pageLabel.textContent='Page '+(Math.floor(page.start/limit)+1);
    notice.textContent=items.length?'':'Nothing to show here.';
    var selected=null;
    items.forEach(function(item){
     if(!item||!item.Id||!item.Name||item.Type!==page.type)return;
     var card=button(grid,'',function(){
      if(!current())return;
      page.selected=item.Id;
      if(page.type==='Series'||page.type==='Season'){
       stack.push(frame(page.type==='Series'?'Season':'Episode',item.Name,item.Id));
       render(true);
      }else play(item,card);
     });
     visibleItems[item.Id]=item;
     card.setAttribute('data-id',item.Id);
     var picture=element(card,'img','jf-library-art');
     picture.alt='';
     picture.hidden=true;
     element(card,'span','jf-library-name',item.Name);
     keys.push(card);
     if(item.Id===page.selected)selected=card;
     if(item.ImageTags&&item.ImageTags.Primary)options.artwork(item,function(err,blob){
      if(err||!current()||!blob||!(blob.size>0&&blob.size<=1000000))return;
      var url=URL.createObjectURL(blob);
      art.push(url);
      picture.src=url;
      picture.hidden=false;
     });
    });
    if(restore&&document.activeElement===back)(selected||keys[0]||back).focus();
   });
  }
  library.move=function(key,reverse){
   var focus=document.activeElement,head=[movies,shows,back];
   var foot=[previous,next].filter(function(node){return !node.disabled;});
   var all=head.concat(keys,foot),index=all.indexOf(focus);
   if(key==='Tab')return all[(index+(reverse?-1:1)+all.length)%all.length];
   var card=keys.indexOf(focus);
   if(key==='ArrowLeft'||key==='ArrowRight'){
    var step=key==='ArrowLeft'?-1:1;
    var row=card>=0?keys:head.indexOf(focus)>=0?head:foot;
    return row[row.indexOf(focus)+step]||focus;
   }
   if(key==='ArrowUp'){
    if(card>=columns)return keys[card-columns];
    if(card>=0)return head[Math.min(card,head.length-1)];
    if(foot.indexOf(focus)>=0)return keys[keys.length-1]||back;
    return focus;
   }
   if(card>=0)return keys[card+columns]||foot[0]||focus;
   return keys[0]||foot[0]||focus;
  };
  library.back=goBack;
  root(category==='shows'?'Series':'Movie');
 }
 window.addEventListener('keydown',function(event){
  if(!active||(window.OSphereJellyfinPlayer&&window.OSphereJellyfinPlayer.isOpen()))return;
  var key=event.key;
  if(!key||key==='Unidentified')key=legacyKeys[event.keyCode];
  var back=key==='GoBack'||key==='Escape'||key==='Backspace'||event.keyCode===461;
  if(!back&&key!=='Tab'&&(!key||key.indexOf('Arrow')!==0))return;
  event.preventDefault();
  event.stopImmediatePropagation();
  if(!active.options.allowed())close();
  else if(back)active.back();
  else active.move(key,event.shiftKey).focus();
 },true);
 window.OSphereJellyfinLibrary={open:open,close:close,refresh:function(){if(active)active.refresh();}};
})();
