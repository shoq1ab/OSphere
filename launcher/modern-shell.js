/* OSphere - Modern TV shell. ES5 syntax: LG CX / older Chromium safe.
 * No remote code, dummy installed apps, or invented Jellyfin media.
 */
(function () {
 'use strict';
 if(window.OSphereProfiles&&!window.OSphereProfiles.adult())return;
 if(window.OSPHERE_APP_ONLY){appOnlyHome();return;}
 var body=document.body;
 var rail=Array.prototype.slice.call(document.querySelectorAll('.os-rail-action'));
 var hero=document.getElementById('jellyfin-feature');
 var heroButton=document.getElementById('jf-open');
 var detailsButton=document.getElementById('jf-details');
 var detailsOverlay=document.getElementById('jf-details-overlay');
 var detailsClose=document.getElementById('jf-details-close');
 var heroTitle=document.getElementById('jf-title');
 var heroYear=document.getElementById('jf-meta');
 var heroOverview=document.getElementById('jf-overview');
 var dock=document.getElementById('grid');
 var firstApp=function(){return dock.firstElementChild;};
 var tvTheme=body.classList.contains('layout-osphere-tv');
 var easyRead=body.classList.contains('theme-easy-read');
 var reference=body.classList.contains('os-reference'),wideTheme=tvTheme||reference;
 var library={},genre='',settings=document.getElementById('tv-settings-open'),appearance=document.getElementById('appearance-open');
 if(reference)rail=rail.filter(function(button){
  return button.getAttribute('data-nav')!=='search';
 });
 else rail=rail.filter(function(button){return !button.classList.contains('reference-only');});
 if(reference)document.querySelector('#os-recommended h3').textContent='My Library';
 var tvApps=document.getElementById('os-tv-apps');
 var heroPager=document.getElementById('os-tv-hero-pager');
 var currentSlideId=null;
 var historyKey='osphere-recent-apps-v1';
 var history=[];

 if(easyRead){
  var content=document.getElementById('home-content'),appShelf=document.getElementById('apps-dock');
  appShelf.querySelector('.row-title').textContent='Apps';
  content.insertBefore(appShelf,content.firstChild);
  content.appendChild(hero);
  content.appendChild(document.getElementById('osphere-rails'));
 }

 function cacheRead(){try {var raw=JSON.parse(localStorage.getItem(historyKey)||'[]');return Array.isArray(raw)?raw:[];}catch(e){return [];}}
 history=cacheRead();
 function dockTile(id){
  var tiles=dock.children;
  for(var i=0;i<tiles.length;i++)if(tiles[i].getAttribute('data-app-id')===id)return tiles[i];
  return null;
 }
 function notify(s){var status=document.getElementById('status');if(status){status.textContent=s;status.className='status-visible';}}
 function jellyfin(){if(window.OSphereLaunchJellyfin)window.OSphereLaunchJellyfin();else notify('Open Jellyfin from the app dock.');}
 var providerNames={jellyfin:'Jellyfin',plex:'Plex',emby:'Emby'};
 function openMediaCard(){
  var provider=this.getAttribute('data-provider');
  if(provider==='jellyfin'){
   if(!window.OSphereJellyfinTV||!window.OSphereJellyfinTV.play(this.osphereMediaItem,this))jellyfin();
   return;
  }
  var app=window.OSphereAppLibrary.mediaApp(provider);
  if(!app){notify('Install '+providerNames[provider]+' on this TV, then refresh All Apps or scan and rebuild.');return;}
  window.OSphereLaunchApp(app.id,notify,function(){trackApp(app.id);});
 }
 function navAction(v,origin){
  if(v==='settings'){(reference?settings:document.getElementById('appearance-open')).click();return;}
  if(v==='profiles'){document.getElementById('profiles-kids').click();return;}
  if((v==='media'||v==='movies'||v==='shows')&&window.OSphereJellyfinTV&&window.OSphereJellyfinTV.browse(v,origin))return;
  if(v==='media'){jellyfin();return;}
  if(v==='inputs'){window.OSphereAppLibrary.openInputs();return;}
  if(v==='apps'){window.OSphereAppLibrary.openApps();return;}
  if(v==='search'){window.OSphereAppLibrary.searchApps();return;}
  if(reference){
   genre=v==='shows'?'Episode':v==='movies'?'Movie':'';
   rail.forEach(function(button){button.classList.toggle('os-rail-current',button.getAttribute('data-nav')===v);});
   document.querySelector('#os-recommended h3').textContent=v==='shows'?'Shows':v==='movies'?'Movies':'My Library';
   if(genre||library.latest)paintLibrary('latest');
   if(genre&&document.querySelector('#os-recent-media-cards .os-media-card')){
    document.querySelector('#os-recent-media-cards .os-media-card').focus();return;
   }
  }
  if(v==='home'&&heroButton)heroButton.focus();
 }
 for(var r=0;r<rail.length;r++)rail[r].onclick=(function(x){return function(){navAction(x.getAttribute('data-nav'),x);};})(rail[r]);
 // A fallback is a real navigation path to Jellyfin, not a fake video player.
 // Do not disable the hero when Quick Connect or artwork are unavailable.
 if(hero&&hero.style.display==='none'){
  hero.style.display='flex';body.className+=' has-media';
  var heading=document.getElementById('jf-source'),title=document.getElementById('jf-title'),overview=document.getElementById('jf-overview');
  if(heading)heading.textContent=easyRead?'Jellyfin':'WELCOME TO OSPHERE';
  if(title)title.textContent=easyRead?'Your media library':'Your TV. A better view.';
  if(overview)overview.textContent=easyRead?'Open Jellyfin to browse your movies and shows.':'Your apps and your Jellyfin library, beautifully together.';
  if(heroButton&&(!window.OSphereJellyfinTV||!window.OSphereJellyfinTV.connected()))heroButton.onclick=jellyfin;
 }
 if(wideTheme){
  tvApps.hidden=false;
  if(reference){tvApps.appendChild(document.createTextNode('All Apps'));}

  detailsButton.textContent='More Info';
  if(!firstApp()&&!window.OSPHERE_EMBEDDED_PREVIEW)tvApps.focus();
 }
 function setHeroSlides(items,select){
  if(!wideTheme)return;
  var old=document.activeElement,restore=heroPager.contains(old);
  var oldId=restore?old.getAttribute('data-feature-id'):null;
  var previous=currentSlideId;
  heroPager.textContent='';
  heroPager.hidden=items.length<2;
  currentSlideId=items.length?items[0].Id:null;
  for(var i=0;i<items.length;i++){
   if(items[i].Id===previous){currentSlideId=previous;break;}
  }
  function chooseSlide(item){
   currentSlideId=item.Id;
   var dots=heroPager.children;
   for(var d=0;d<dots.length;d++)dots[d].setAttribute('aria-pressed',String(dots[d].getAttribute('data-feature-id')===item.Id));
   select(item);
  }
  var active=null;
  for(var j=0;j<items.length;j++){
   (function(item){
    var dot=document.createElement('button');
    dot.type='button';
    dot.className='os-tv-slide';
    dot.setAttribute('aria-label','Feature '+item.Name);
    dot.setAttribute('data-feature-id',item.Id);
    dot.onclick=function(){chooseSlide(item);};
    heroPager.appendChild(dot);
    if(restore&&item.Id===oldId&&!heroPager.hidden)dot.focus();
    if(item.Id===currentSlideId)active=item;
   })(items[j]);
  }
  if(restore&&!heroPager.contains(document.activeElement))heroButton.focus();
  if(active)chooseSlide(active);
 }
 function updateHeroDetails(available){
  detailsButton.hidden=!available||!heroOverview.textContent.trim();
  if(!available){
   if(!detailsOverlay.hidden){detailsOverlay.hidden=true;heroButton.focus();}
   document.getElementById('jf-details-title').textContent='';
   document.getElementById('jf-details-year').textContent='';
   document.getElementById('jf-details-overview').textContent='';
  }
 }
 function closeDetails(){
  detailsOverlay.hidden=true;
  (detailsButton.hidden?heroButton:detailsButton).focus();
 }
 detailsButton.onclick=function(){
  document.getElementById('jf-details-title').textContent=heroTitle.textContent;
  document.getElementById('jf-details-year').textContent=heroYear.textContent;
  document.getElementById('jf-details-overview').textContent=heroOverview.textContent;
  detailsOverlay.hidden=false;
  detailsClose.focus();
 };
 detailsClose.onclick=closeDetails;
 updateHeroDetails(!!window.OSPHERE_MEDIA);
 function restoreRowFocus(host,previous,attribute,fallback){
  if(!previous)return;
  var id=previous.getAttribute(attribute),buttons=host.querySelectorAll('button');
  for(var i=0;i<buttons.length;i++){
   if(buttons[i].getAttribute(attribute)===id){buttons[i].focus();return;}
  }
  var target=buttons[0]||fallback;
  if(target)target.focus();
 }
 function recentAppButtons(){
  var host=document.getElementById('os-recent-app-list');
  if(!host)return;
  var previous=host.contains(document.activeElement)?document.activeElement:null;
  while(host.firstChild)host.removeChild(host.firstChild);
  var limit=easyRead?3:4;
  var found=0;for(var i=0;i<history.length&&found<limit;i++){
   var id=history[i],tile=dockTile(id),entry=tile?null:window.OSphereAppLibrary.find(id);
   var label=tile?tile.querySelector('.tile-label').textContent:entry&&entry.title;
   if(!label)continue;
   var btn=document.createElement('button');btn.type='button';btn.className='os-recent-app';btn.setAttribute('data-app-id',id);btn.setAttribute('aria-label','Open '+label);
   btn.appendChild(window.OSphereAppIcons.paint(btn,id,label,false,false,false));
   var text=document.createElement('span');text.textContent=label;btn.appendChild(text);
   btn.onclick=function(){
    var appId=this.getAttribute('data-app-id'),shortcut=dockTile(appId);
    if(shortcut)shortcut.click();
    else window.OSphereLaunchApp(appId,notify,function(){trackApp(appId);});
   };
   host.appendChild(btn);found++;
  }if(!found){var hint=document.createElement('span');hint.className='os-recent-hint';hint.textContent='Your recently opened apps will show here.';host.appendChild(hint);}
  restoreRowFocus(host,previous,'data-app-id',firstApp()||heroButton);
 }
 function trackApp(id){if(!id)return;var old=history.indexOf(id);if(old>=0)history.splice(old,1);history.unshift(id);history=history.slice(0,8);try{localStorage.setItem(historyKey,JSON.stringify(history));}catch(e){}recentAppButtons();}
 function makeCard(){
  var card=document.createElement('button');card.type='button';card.className='os-media-card';
  var art=document.createElement('span');art.className='os-media-card-art';
  var label=document.createElement('span');label.className='os-media-card-title';
  card.appendChild(art);card.appendChild(label);card.onclick=openMediaCard;
  return card;
 }
 function updateCardProgress(card,item,kind,provider){
  if(kind!=='resume')return;
  var user=item.UserData||{},percentage=Number(user.PlayedPercentage);
  if(!(percentage>0)&&Number(item.RunTimeTicks)>0)percentage=100*Number(user.PlaybackPositionTicks)/Number(item.RunTimeTicks);
  percentage=isFinite(percentage)?Math.min(100,Math.max(0,percentage)):0;
  var progress=card.querySelector('.os-media-progress');
  if(!percentage){
   if(progress){card.removeChild(progress);card.classList.remove('has-progress');}
   return;
  }
  if(!progress){
   progress=document.createElement('span');progress.className='os-media-progress';
   progress.setAttribute('role','progressbar');progress.setAttribute('aria-label',providerNames[provider]+' watch progress');
   progress.appendChild(document.createElement('span'));
   card.appendChild(progress);card.classList.add('has-progress');
  }
  var percent=String(Math.round(percentage));
  if(progress.getAttribute('aria-valuenow')!==percent){
   progress.setAttribute('aria-valuenow',percent);
   progress.firstChild.style.width=percent+'%';
  }
 }
 function releaseCardArt(url){
  if(url&&url.indexOf('blob:')===0)URL.revokeObjectURL(url);
 }
 function updateCardArt(card,item,loadImage,key){
  if(!loadImage)return;
  if(card.osphereReadyArt===key){card.ospherePendingArt=null;return;}
  if(card.ospherePendingArt&&card.ospherePendingArt.key===key)return;
  var pending={key:key};
  card.ospherePendingArt=pending;
  function current(){return !!card.parentNode&&card.ospherePendingArt===pending;}
  loadImage(item,function(url,portrait){
   if(!current()){releaseCardArt(url);return;}
   card.ospherePendingArt=null;
   if(!url)return;
   if(card.osphereObjectUrl!==url)releaseCardArt(card.osphereObjectUrl);
   card.osphereObjectUrl=url;
   card.osphereReadyArt=key;
   card.firstChild.style.backgroundImage='url("'+url+'")';
   card.classList.add('with-art');card.classList.toggle('poster-card',!!portrait);
  },current);
 }
 function renderItems(list,hostId,kind,showProviders){
  var host=document.getElementById(hostId);
  if(!host)return;
  var previous=host.contains(document.activeElement)?document.activeElement:null;
  var known=Object.create(null),cards=host.querySelectorAll('.os-media-card');
  for(var c=0;c<cards.length;c++)known[cards[c].getAttribute('data-media-id')]=cards[c];
  var items=list.slice(0,easyRead?3:wideTheme?(kind==='resume'?3:5):4);
  for(var i=0;i<items.length;i++){
   var record=items[i],item=record.item,card=known[record.id]||makeCard(),anchor=host.children[i];
   if(card!==anchor)host.insertBefore(card,anchor||null);
   card.setAttribute('data-media-id',record.id);
   card.setAttribute('data-provider',record.provider);
   card.osphereMediaItem=record.provider==='jellyfin'?item:null;
   var integrated=card.osphereMediaItem&&window.OSphereJellyfinTV&&window.OSphereJellyfinTV.connected();
   card.setAttribute('aria-label',integrated?'Play '+item.Name+' in OSphere':
    'Open '+providerNames[record.provider]+' to find '+item.Name);
   var badge=card.querySelector('.os-provider-tag');
   if(showProviders&&!badge){
    badge=document.createElement('span');badge.className='os-provider-tag';
    badge.textContent=providerNames[record.provider];card.appendChild(badge);
   }else if(!showProviders&&badge)card.removeChild(badge);
   var label=card.querySelector('.os-media-card-title');
   var title=item.SeriesName||item.Name,caption='';
   if(reference&&kind==='resume'&&item.SeriesName&&item.ParentIndexNumber>0&&item.IndexNumber>0){
    caption='S'+item.ParentIndexNumber+' E'+item.IndexNumber+'  ·  '+item.Name;
   }
   if(card.osphereTitle!==title||card.osphereCaption!==caption){
    card.osphereTitle=title;card.osphereCaption=caption;
    label.textContent=title;
    if(caption){
     var subtitle=document.createElement('span');subtitle.className='os-media-card-caption';
     subtitle.textContent=caption;label.appendChild(subtitle);
    }
   }
   updateCardProgress(card,item,kind,record.provider);
   var source=record.source;
   updateCardArt(card,item,source.loadImage,source.artKey?source.artKey(item):record.id);
  }
  while(host.children.length>items.length){
   var old=host.lastElementChild;
   releaseCardArt(old.osphereObjectUrl);
   host.removeChild(old);
  }
  if(!items.length){
   var empty=document.createElement('div');
   empty.className='os-empty-media';
   empty.textContent=kind==='resume'?'Nothing in progress yet. Start watching in a connected media app.':'New library additions will appear here.';
   host.appendChild(empty);
  }
  if(document.activeElement!==previous)restoreRowFocus(host,previous,'data-media-id',firstApp()||heroButton);
 }
 // Keep existing cards and artwork while watch positions change.
 function paintLibrary(kind){
  var sources=library[kind]||{},records=[],used=0;
  var showProviders=['plex','emby'].some(function(provider){
   return !!(sources[provider]&&sources[provider].loadImage);
  });
  Object.keys(providerNames).forEach(function(provider){
   var source=sources[provider];
   if(!source)return;
   var count=records.length;
   (source.items||[]).forEach(function(item){
    if(!item||!item.Id||!item.Name||item.IsFolder===true||(reference&&kind==='latest'&&genre&&item.Type!==genre))return;
    var when=kind==='resume'?(item.UserData||{}).LastPlayedDate:item.DateCreated;
    records.push({item:item,provider:provider,source:source,id:provider==='jellyfin'?item.Id:provider+':'+item.Id,
     date:typeof when==='number'?when:Date.parse(when)||0,order:records.length});
   });
   if(records.length>count)used++;
  });
  if(used>1)records.sort(function(a,b){return b.date-a.date||a.order-b.order;});
  renderItems(records,kind==='resume'?'os-continue-cards':'os-recent-media-cards',kind,showProviders);
 }
 function setLibrary(items,kind,loadImage,artKey,provider){
  if(kind!=='resume'&&kind!=='latest')return;
  provider=provider||'jellyfin';
  if(!Object.prototype.hasOwnProperty.call(providerNames,provider))return;
  var sources=library[kind]||(library[kind]={});
  sources[provider]={items:items,loadImage:loadImage,artKey:artKey};
  paintLibrary(kind);
 }
 window.OSphereModern={trackApp:trackApp,refreshRecentApps:recentAppButtons,setLibrary:setLibrary,updateHeroDetails:updateHeroDetails,setHeroSlides:setHeroSlides};
 recentAppButtons();
 if(window.OSPHERE_PREVIEW&&window.OSPHERE_PREVIEW_LIBRARY){
  var demo=window.OSPHERE_PREVIEW_LIBRARY;
  var images=window.OSPHERE_PREVIEW_IMAGES||[];
  var previewImage=function(item,callback){var index=Number(item.DemoIndex)||0;callback(images[index]||null);};
  setLibrary(demo.resume,'resume',previewImage);
  setLibrary(demo.latest,'latest',previewImage);
  if(wideTheme&&demo.featured){
   setHeroSlides(demo.featured,function(item){
    heroTitle.textContent=item.Name;
    heroYear.textContent=item.ProductionYear||'';
    heroOverview.textContent=item.Overview||'';
    hero.querySelector('.jf-image').style.backgroundImage='url("'+images[item.DemoIndex]+'")';
    heroButton.textContent='Watch Now';
    updateHeroDetails(true);
   });
  }
 }
 var navigationRows=null;
 function invalidateNavigation(){navigationRows=null;}
 if(easyRead){
  var scene=document.getElementById('scene');
  if(window.MutationObserver){
   new MutationObserver(invalidateNavigation).observe(scene,{
    subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['hidden','disabled','style']
   });
  }
  if(window.ResizeObserver){
   var resizeNavigation=new ResizeObserver(invalidateNavigation);
   resizeNavigation.observe(document.getElementById('home-content'));
   resizeNavigation.observe(scene.querySelector('header'));
  }
  window.addEventListener('resize',invalidateNavigation);
 }
 function easyReadRows(){
  var selector='#scene .header-tools button, #grid .tile, #scene .input-shortcut, '+
   '#jellyfin-feature .jf-actions button, #osphere-rails button';
  var controls=Array.prototype.map.call(document.querySelectorAll(selector),function(button){
   if(button.disabled||button.hidden)return null;
   var box=button.getBoundingClientRect();
   return box.width&&box.height?{button:button,x:box.left+box.width/2,y:box.top+box.height/2}:null;
  }).filter(Boolean).sort(function(a,b){return a.y-b.y;});
  var rows=[];
  controls.forEach(function(control){
   var row=rows[rows.length-1];
   if(!row||Math.abs(row[0].y-control.y)>=4){row=[];rows.push(row);}
   row.push(control);
  });
  rows.forEach(function(row){row.sort(function(a,b){return a.x-b.x;});});
  return rows;
 }
 function moveEasyRead(event,key){
  var rows=navigationRows||(navigationRows=easyReadRows());
  if(!rows.length)return;
  var focused=document.activeElement,currentRow=-1,currentColumn=-1;
  for(var r=0;r<rows.length&&currentRow<0;r++){
   for(var c=0;c<rows[r].length;c++){
    if(rows[r][c].button===focused){currentRow=r;currentColumn=c;break;}
   }
  }
  event.preventDefault();event.stopImmediatePropagation();
  if(currentRow<0){(firstApp()||rows[0][0].button).focus();return;}
  var current=rows[currentRow],target=null;
  if(key==='ArrowLeft'||key==='ArrowRight'){
   target=current[currentColumn+(key==='ArrowLeft'?-1:1)];
  }else{
   var next=rows[currentRow+(key==='ArrowUp'?-1:1)],x=current[currentColumn].x;
   if(next)target=next.reduce(function(best,control){return Math.abs(control.x-x)<Math.abs(best.x-x)?control:best;});
  }
  if(target&&target.button!==focused)target.button.focus();
 }
 document.addEventListener('keydown',function(ev){
  if(document.body.className.indexOf('appearance-active')>=0||(window.OSphereMediaSources&&window.OSphereMediaSources.isOpen()))return;
  var pair=document.getElementById('jf-pair-overlay');if(pair&&pair.style.display==='flex')return;
  var key=ev.key||'';
  if(!key||key==='Unidentified')key={37:'ArrowLeft',38:'ArrowUp',39:'ArrowRight',40:'ArrowDown'}[ev.keyCode]||key;
  if(!detailsOverlay.hidden){
   if(key==='Escape'||key==='Backspace'||ev.keyCode===461){ev.preventDefault();ev.stopImmediatePropagation();closeDetails();}
   else if(key==='Tab'||key.indexOf('Arrow')===0){ev.preventDefault();ev.stopImmediatePropagation();}
   return;
  }
  if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].indexOf(key)<0)return;
  if(easyRead){moveEasyRead(ev,key);return;}
  var focused=document.activeElement,idx=rail.indexOf(focused);
  var hasDock=dock.contains(focused),inCard=focused&&focused.classList&&focused.classList.contains('os-media-card');
  if((focused===appearance&&key==='ArrowRight')||(focused===settings&&(key==='ArrowLeft'||key==='ArrowDown'))){
   ev.preventDefault();ev.stopImmediatePropagation();
   (focused===appearance?settings:key==='ArrowLeft'&&!reference?appearance:heroButton).focus();return;
  }
  if(idx>=0){ev.preventDefault();ev.stopImmediatePropagation();if(key==='ArrowDown')rail[Math.min(idx+1,rail.length-1)].focus();else if(key==='ArrowUp')rail[Math.max(idx-1,0)].focus();else if(key==='ArrowRight'){if(heroButton)heroButton.focus();}return;}
  var actions=hasDock||inCard||focused===tvApps?[]:[heroButton,detailsButton,document.getElementById('jf-browse'),document.getElementById('jf-pair')].filter(function(button){
   return button&&!button.hidden;
  });
  var actionIndex=actions.indexOf(focused);
  var heroAction=actionIndex>=0;
  if(heroAction&&(key==='ArrowLeft'||key==='ArrowRight')){
   var action=actions[actionIndex+(key==='ArrowLeft'?-1:1)];
   if(action){ev.preventDefault();ev.stopImmediatePropagation();action.focus();return;}
  }
  if(wideTheme){
   if(heroPager.contains(focused)){
    var dots=Array.prototype.slice.call(heroPager.children),atDot=dots.indexOf(focused);
    ev.preventDefault();ev.stopImmediatePropagation();
    if(key==='ArrowUp')(reference?settings:appearance).focus();
    if(key==='ArrowDown')tvApps.focus();
    if(key==='ArrowRight'&&dots[atDot+1])dots[atDot+1].focus();
    if(key==='ArrowLeft')(dots[atDot-1]||actions[actions.length-1]).focus();
    return;
   }
   if(key==='ArrowRight'&&heroAction&&!heroPager.hidden){
    ev.preventDefault();ev.stopImmediatePropagation();(heroPager.querySelector('[aria-pressed="true"]')||heroPager.firstChild).focus();return;
   }
   if(key==='ArrowRight'&&hasDock&&focused===dock.lastElementChild){ev.preventDefault();ev.stopImmediatePropagation();tvApps.focus();return;}
   if(key==='ArrowLeft'&&focused===tvApps&&dock.lastElementChild){ev.preventDefault();ev.stopImmediatePropagation();dock.lastElementChild.focus();return;}
  }
  if(heroAction&&key==='ArrowUp'){ev.preventDefault();ev.stopImmediatePropagation();(reference?settings:appearance).focus();return;}
  if(heroAction&&key==='ArrowDown'){
   ev.preventDefault();ev.stopImmediatePropagation();
   var app=firstApp()||(wideTheme?tvApps:rail[0]);
   if(app)app.focus();
   return;
  }
  if(!tvTheme&&hasDock&&key==='ArrowLeft'&&focused===firstApp()){ev.preventDefault();ev.stopImmediatePropagation();rail[0].focus();return;}
  if((hasDock||focused===tvApps)&&key==='ArrowUp'){ev.preventDefault();ev.stopImmediatePropagation();heroButton.focus();return;}
  if((hasDock||focused===tvApps)&&key==='ArrowDown'){ev.preventDefault();ev.stopImmediatePropagation();var first=document.querySelector('.os-media-card');if(first)first.focus();else if(!tvTheme){var recent=document.querySelector('.os-recent-app');if(recent)recent.focus();}return;}
  if(inCard){
   var shelf=focused.parentNode;
   var cards=Array.prototype.slice.call(shelf.querySelectorAll('.os-media-card'));
   var at=cards.indexOf(focused),target=null;
   var isContinue=shelf.id==='os-continue-cards';
   var otherId=isContinue?'os-recent-media-cards':'os-continue-cards';
   var other=document.getElementById(otherId).querySelectorAll('.os-media-card');
   if(key==='ArrowRight')target=cards[Math.min(at+1,cards.length-1)];
   else if(key==='ArrowLeft')target=cards[Math.max(at-1,0)];
   else if(key==='ArrowUp')target=(!isContinue&&other[Math.min(at,other.length-1)])||firstApp()||(wideTheme?tvApps:heroButton);
   else if(key==='ArrowDown')target=(isContinue&&other[Math.min(at,other.length-1)])||(!tvTheme&&document.querySelector('.os-recent-app'));
   ev.preventDefault();
   ev.stopImmediatePropagation();
   if(target)target.focus();
   return;
  }
  if(!focused||!focused.classList||!focused.classList.contains('os-recent-app'))return;
  var recentApps=Array.prototype.slice.call(document.querySelectorAll('.os-recent-app'));
  var recentIndex=recentApps.indexOf(focused);
  if(recentIndex>=0){
   var target=null;
   if(key==='ArrowLeft')target=recentApps[Math.max(0,recentIndex-1)];
   if(key==='ArrowRight')target=recentApps[Math.min(recentApps.length-1,recentIndex+1)];
   if(key==='ArrowUp')target=document.querySelector('#os-recent-media-cards .os-media-card')||document.querySelector('.os-media-card')||firstApp()||heroButton;
   if(target){
    ev.preventDefault();
    ev.stopImmediatePropagation();
    target.focus();
   }
  }
 },true);

 function appOnlyHome(){
  var scene=document.getElementById('scene');
  var grid=document.getElementById('grid'),dock=document.getElementById('apps-dock');
  var nav=scene.querySelector('.os-rail'),library=window.OSphereAppLibrary;
  var profile=document.getElementById('profiles-kids'),settings=document.getElementById('tv-settings-open');
  var actions={apps:library.openApps,inputs:library.openInputs,profiles:function(){profile.click();},settings:function(){settings.click();}};
  var titles={apps:'All Apps',inputs:'Inputs',profiles:'Profiles',settings:'Settings'};
  dock.appendChild(nav);
  nav.setAttribute('aria-label','Launcher controls');
  grid.setAttribute('aria-label','Favorite apps');
  var utility=Array.prototype.filter.call(nav.querySelectorAll('[data-nav]'),function(button){
   var name=button.getAttribute('data-nav'),action=actions[name];
   button.hidden=!action;
   if(action){
    var label=button.querySelector('.os-rail-label');
    if(!label){label=document.createElement('span');label.className='os-rail-label';button.appendChild(label);}
    label.textContent=titles[name];button.title=titles[name];
    button.setAttribute('aria-label',titles[name]);
    button.onclick=function(){action();};
   }
   return !!action;
  });
  var lastApp=grid.firstElementChild;
  if(!lastApp&&!window.OSPHERE_EMBEDDED_PREVIEW)utility[0].focus();

  // Magic Remote wheel events scroll the same row as the D-pad.
  dock.addEventListener('wheel',function(event){
   if(event.deltaX||!event.deltaY||dock.scrollWidth<=dock.clientWidth)return;
   var unit=event.deltaMode===1?16:event.deltaMode===2?dock.clientWidth:1;
   dock.scrollLeft+=event.deltaY*unit;
   event.preventDefault();
  },{passive:false});
  document.addEventListener('keydown',function(event){
   if(document.body.classList.contains('appearance-active'))return;
   var key=event.key;
   if(!key||key==='Unidentified')key={37:'ArrowLeft',38:'ArrowUp',39:'ArrowRight',40:'ArrowDown'}[event.keyCode];
   if(!key||key.indexOf('Arrow')!==0)return;
   var focused=document.activeElement;
   var control=utility.indexOf(focused),target;
   if(focused.parentNode===grid){
    lastApp=focused;
    if(key==='ArrowLeft')target=focused.previousElementSibling;
    if(key==='ArrowRight')target=focused.nextElementSibling||utility[0];
    if(key==='ArrowDown')target=utility[0];
   }else if(control>=0){
    if(key==='ArrowLeft')target=utility[control-1]||grid.lastElementChild;
    if(key==='ArrowRight')target=utility[control+1];
    if(key==='ArrowUp')target=lastApp&&lastApp.parentNode===grid?lastApp:grid.firstElementChild;
   }else return;
   event.preventDefault();event.stopImmediatePropagation();
   if(target)target.focus();
  },true);
 }
})();
