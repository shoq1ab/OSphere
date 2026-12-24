// Visual, per-TV launcher editor. Never sends changes to a TV except on explicit install.
(()=>{
 const $=id=>document.getElementById(id);let design=null,owner=null,saved=false,savedRevision=null,savedPinVerifier=null,loading=null,repairPassed=new Set(),snapshot=null,undoStack=[],redoStack=[];
 const tvPreview=$('studio-tv-preview');
 const previewViewport=$('studio-tv-viewport');
 const previewHome=$('design-preview-home');
 new ResizeObserver(() => {
  tvPreview.style.transform='scale('+(previewViewport.clientWidth/1280)+')';
 }).observe(previewViewport);
 let previewTimer, lastTheme, previewView='design';
 let previewVisible=false,previewDirty=true;
 const themeTabs=[...$('design-themes').querySelectorAll('[role="tab"]')];
 const themeChoices=[...$('design-themes').querySelectorAll('[data-theme]')];
 const themeFamily=theme=>theme.startsWith('osphere-minimal')?'minimal':theme.startsWith('osphere-tv')?'tv':'os';
 function showThemeFamily(family){
  for(const tab of themeTabs){
   const selected=tab.dataset.themeFamily===family;
   tab.setAttribute('aria-selected',String(selected));
   tab.tabIndex=selected?0:-1;
   $(tab.getAttribute('aria-controls')).hidden=!selected;
  }
 }
 for(const tab of themeTabs){
  tab.onclick=()=>showThemeFamily(tab.dataset.themeFamily);
  tab.onkeydown=event=>{
   const index=themeTabs.indexOf(tab);
   const direction={ArrowLeft:-1,ArrowRight:1}[event.key];
   const next=event.key==='Home'?themeTabs[0]:event.key==='End'?themeTabs[themeTabs.length-1]:
    direction?themeTabs[(index+direction+themeTabs.length)%themeTabs.length]:null;
   if(!next)return;
   event.preventDefault();
   showThemeFamily(next.dataset.themeFamily);
   next.focus();
  };
 }
 function showLivePreview(tvId){
  clearTimeout(previewTimer);
  previewDirty=true;
  tvPreview.hidden=!tvId;
  previewHome.hidden=!tvId||!design?.profiles?.enabled||previewView==='design';
  if(!tvId){tvPreview.removeAttribute('src');return;}
  if(!previewVisible)return;
  const view=design?.profiles?.enabled?({design:'&design=1',kids:'&kids=1',picker:''}[previewView]):'';
  tvPreview.src='/tv-preview?embed=1&tvId='+encodeURIComponent(tvId)+view;
  previewDirty=false;
 }
 function setPreviewVisible(visible){
  if(visible===previewVisible)return;
  previewVisible=visible;
  if(!visible){clearTimeout(previewTimer);return;}
  if(design&&previewDirty)showLivePreview(owner);
  if(design&&themeFamily(design.theme)!=='minimal')window.OSphereJellyfinStudio.load();
 }
 $('v18-preview-open').onclick=()=>{
  const id=chosen();
  if(id)window.open('/tv-preview?tvId='+encodeURIComponent(id),'osphere-real-tv-preview','width=1280,height=780');
  else $('v18-preview-help').textContent='Choose a TV in Current TV first.';
 };
 previewHome.onclick=()=>{
  previewView='design';
  showLivePreview(owner);
 };
 const setFeedback=s=>$('design-feedback').textContent=s;
 function chosen(){return [...document.querySelector('#active-tv').options].find(o=>o.selected)?.value||'';}
 function currentTv(){return (typeof registeredTvs!=='undefined'?registeredTvs:[]).find(t=>t.id===chosen());}
 async function fetchJson(path,options){const r=await fetch(path,options),j=await r.json();if(!r.ok)throw Error(j.error||'Request failed');return j;}
 const request=(path,data)=>fetchJson(path,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(data)});
 function paintPreview(){if(!design)return;
 clearTimeout(previewTimer);
 previewDirty=true;
 const tvId=owner;
 if(previewVisible)previewTimer=setTimeout(()=>{if(tvId&&owner===tvId&&chosen()===tvId)showLivePreview(tvId);},180);
 if(lastTheme!==design.theme){
  const family=themeFamily(design.theme);
  showThemeFamily(family);
  $('jellyfin-home-panel').hidden=family==='minimal';
  $('profile-kids-jellyfin-settings').hidden=family==='minimal';
  if(previewVisible&&themeFamily(lastTheme||'')==='minimal'&&family!=='minimal')window.OSphereJellyfinStudio.load();
  lastTheme=design.theme;
 }
 for(const choice of themeChoices){
  const selected=choice.dataset.theme===design.theme;
  choice.classList.toggle('selected',selected);
  choice.setAttribute('aria-pressed',String(selected));
 }
 }
 function syncHistory(){
  $('studio-undo').disabled=!undoStack.length;
  $('studio-redo').disabled=!redoStack.length;
 }
 function moveShortcut(from,to){
  if(!Number.isInteger(from)||from<0||from>=design.tiles.length||from===to)return;
  const [tile]=design.tiles.splice(from,1);
  design.tiles.splice(to,0,tile);
  dirty();render();
 }
 const iconUploads=new Set();
 async function normalizeIcon(file){
  const png=[137,80,78,71,13,10,26,10];
  if(file.size<24||file.size>8*1024*1024)throw Error('Choose a PNG file up to 8 MB.');
  const header=new DataView(await file.slice(0,24).arrayBuffer());
  if(png.some((byte,index)=>header.getUint8(index)!==byte)||header.getUint32(8)!==13||header.getUint32(12)!==0x49484452){
   throw Error('Choose a PNG file.');
  }
  const width=header.getUint32(16),height=header.getUint32(20);
  if(!width||!height||width>4096||height>4096)throw Error('Choose a PNG up to 4096 × 4096 pixels.');
  let image;
  try{image=await createImageBitmap(file);}
  catch(error){throw Error('This PNG could not be opened. Try a different file.');}
  try{
   const size=256,canvas=document.createElement('canvas');
   canvas.width=canvas.height=size;
   const ctx=canvas.getContext('2d');
   const scale=size/Math.max(image.width,image.height);
   const w=image.width*scale,h=image.height*scale;
   ctx.drawImage(image,(size-w)/2,(size-h)/2,w,h);
   const pixels=ctx.getImageData(0,0,size,size).data;
   const chunks=[];
   for(let offset=0;offset<pixels.length;offset+=8192){
    chunks.push(String.fromCharCode(...pixels.subarray(offset,offset+8192)));
   }
   return btoa(chunks.join(''));
  }finally{image.close();}
 }
 function setIcon(tile,icon){
  if(icon)tile.icon=icon;
  else delete tile.icon;
  dirty();render();
  const row=$('design-items').children[design.tiles.indexOf(tile)];
  row?.querySelector('[data-icon-upload]')?.focus();
 }
 function iconControls(tile){
  const controls=document.createElement('div');
  controls.className='design-icon-controls';
  const upload=document.createElement('button');
  const reset=document.createElement('button');
  const picker=document.createElement('input');
  picker.type='file';picker.accept='image/png,.png';picker.hidden=true;
  upload.type=reset.type='button';upload.className=reset.className='button';
  upload.dataset.iconUpload='';
  upload.textContent='Upload icon';reset.textContent='Restore default';
  upload.setAttribute('aria-label','Upload icon for '+tile.label);
  reset.setAttribute('aria-label','Restore default icon for '+tile.label);
  const pending=[...iconUploads].some(job=>job.tvId===owner&&job.tile===tile);
  upload.disabled=pending;reset.disabled=pending||!tile.icon;
  upload.onclick=()=>picker.click();
  reset.onclick=()=>setIcon(tile,null);
  picker.onchange=async()=>{
   const file=picker.files[0],tvId=owner;
   picker.value='';
   if(!file||!tvId||tvId!==chosen())return;
   const job={tvId,tile,promise:null};
   const stillEditing=()=>tvId===owner&&tvId===chosen()&&design?.tiles.includes(tile);
   upload.disabled=reset.disabled=true;
   upload.textContent='Uploading…';
   job.promise=(async()=>{
    const pixels=await normalizeIcon(file);
    if(!stillEditing())return;
    const result=await request('/api/launcher-app-icon',{tvId,pixels});
    if(stillEditing()){
     iconUploads.delete(job);
     setIcon(tile,result.icon);
    }
   })();
   iconUploads.add(job);
   try{await job.promise;}
   catch(error){
    iconUploads.delete(job);
    if(stillEditing()){
     if(!controls.isConnected)render();
     setFeedback('Could not upload icon. '+error.message);
    }
   }
   finally{
    iconUploads.delete(job);
    upload.disabled=false;reset.disabled=!tile.icon;
    upload.textContent='Upload icon';
   }
  };
  controls.append(upload,reset,picker);
  return controls;
 }
 async function waitForIcons(tvId){
  await Promise.all([...iconUploads].filter(job=>job.tvId===tvId).map(job=>job.promise));
  if(tvId!==owner||tvId!==chosen())throw Error('The selected TV changed. Try again from Design Home.');
 }
 function render(){
  if(!design)return;
  $('design-live-homechooser').checked=design.liveHomeChooserApps===true;
  $('design-live-homechooser').disabled=false;
  $('design-clock').checked=design.showClock;
  const items=$('design-items');
  items.replaceChildren();
  design.tiles.forEach((tile,index)=>{
   const row=document.createElement('div');
   row.className='design-row';
   row.draggable=true;
   row.ondragstart=event=>{
    event.dataTransfer.effectAllowed='move';
    event.dataTransfer.setData('application/x-osphere-shortcut',tile.appId);
   };
   row.ondragover=event=>{
    if(event.dataTransfer.types.includes('application/x-osphere-shortcut'))event.preventDefault();
   };
   row.ondrop=event=>{
    event.preventDefault();
    const id=event.dataTransfer.getData('application/x-osphere-shortcut');
    moveShortcut(design.tiles.findIndex(app=>app.appId===id),index);
   };
   const label=document.createElement('strong');
   label.textContent=tile.label;
   const mark=document.createElement('span');
   mark.className='studio-app-mark';
   mark.append(window.OSphereAppIcons.paint(mark,tile.appId,tile.label,true,true,false,{icon:tile.icon,tvId:owner}));
   row.append(mark,label);
   for(const [text,delta] of [['↑',-1],['↓',1]]){
    const button=document.createElement('button');
    button.className='button';button.type='button';button.textContent=text;
    button.setAttribute('aria-label','Move '+tile.label+(delta<0?' up':' down'));
    button.disabled=index+delta<0||index+delta>=design.tiles.length;
    button.onclick=()=>{
     moveShortcut(index,index+delta);
     const target=items.children[index+delta];
     const sameDirection=target.querySelectorAll('button')[delta<0?0:1];
     (sameDirection.disabled?target.querySelector('button:enabled'):sameDirection).focus();
    };
    row.append(button);
   }
   const remove=document.createElement('button');
   remove.className='button';remove.type='button';remove.textContent='Remove';
   remove.setAttribute('aria-label','Remove '+tile.label);
   remove.disabled=design.tiles.length===1;
   remove.onclick=()=>{design.tiles.splice(index,1);dirty();render();};
   row.append(remove,iconControls(tile));items.append(row);
  });
  syncHistory();renderProfiles();paintPreview();
 }
 const profileToggle=$('profile-enable');
 const profilePin=$('profile-pin');
 const profileResetPin=$('profile-reset-pin');
 const setPinFeedback=message=>$('profile-feedback').textContent=message;
 const profileConfirm=$('profile-confirm');
 const profileOptions=$('profile-options');
 const profileChoices=$('profile-app-choices');
 const allowYouTube=$('profile-allow-youtube');
 const youtubeAppId='youtube.leanback.v4';
 const kidsJellyfin=$('profile-kids-jellyfin');
 const entryFields=[1,2].map(n=>({name:$('profile-name-'+n),type:$('profile-type-'+n)}));
 const hasProfileType=(profile,type)=>profile?.entries?.some(entry=>entry.type===type);
 const needsProfilePin=profile=>profile?.kidsJellyfin||hasProfileType(profile,'adult');
 kidsJellyfin.onchange=()=>{
  if(!design?.profiles)return;
  design.profiles.kidsJellyfin=kidsJellyfin.checked;
  dirty();
  updateProfileSections();
  paintPreview();
 };
 entryFields.forEach(({name,type},index)=>{
  name.oninput=type.onchange=()=>{
   if(!design?.profiles)return;
   design.profiles.entries[index]={name:name.value,type:type.value};
   previewView='picker';
   dirty();
   updateProfileSections();
   paintPreview();
  };
 });
 const kidsThemes=[...document.querySelectorAll('[name="kids-theme"]')];
 for(const option of kidsThemes){
  option.onchange=()=>{
   if(!design?.profiles||!option.checked)return;
   design.profiles.kidsTheme=option.value;
   dirty();
   previewView='kids';
   paintPreview();
  };
 }
 $('profile-preview-kids').onclick=()=>{
  if(!hasProfileType(design?.profiles,'kids'))return;
  previewView='kids';
  showLivePreview(owner);
  previewViewport.scrollIntoView({block:'center'});
 };
 function previewProfilePicker(){
  if(!design?.profiles?.enabled)return;
  previewView='picker';
  showLivePreview(owner);
  previewViewport.scrollIntoView({block:'center'});
 }
 $('profile-preview-picker').onclick=previewProfilePicker;
 function eligibleKidsId(id,profile){
  const key=id.toLowerCase(),compact=key.replace(/[^a-z0-9]/g,'');
  return !/^(com\.(webos|palm)\.|luna\.)/.test(key)&&
   (!compact.includes('youtube')||compact.includes('youtubekids')||(profile.allowYouTube===true&&id===youtubeAppId));
 }
 allowYouTube.onchange=()=>{
  const profile=design?.profiles;
  if(!profile)return;
  if(allowYouTube.checked)profile.allowYouTube=true;
  else{
   delete profile.allowYouTube;
   profile.kidsAppIds=profile.kidsAppIds.filter(id=>id!==youtubeAppId);
  }
  dirty();renderProfiles();paintPreview();
 };
 function updateProfileSections(){
  $('profile-pin-settings').hidden=!needsProfilePin(design.profiles);
  profileResetPin.hidden=!design.profiles.pinVerifier;
  $('profile-kids-settings').hidden=!hasProfileType(design.profiles,'kids');
 }
 function renderProfiles(){
  const profile=design.profiles;
  profileToggle.checked=profile?.enabled===true;
  profileOptions.hidden=!profileToggle.checked;
  if(!profileToggle.checked)return;
  entryFields.forEach(({name,type},index)=>{
   const entry=profile.entries[index];
   name.value=entry.name;
   type.value=entry.type;
  });
  updateProfileSections();
  allowYouTube.checked=profile.allowYouTube===true;
  kidsJellyfin.checked=profile.kidsJellyfin===true;
  for(const choice of kidsThemes)choice.checked=choice.value===(profile.kidsTheme||'playroom-pop');
  setPinFeedback(profile.pinVerifier?
   'Enter and confirm a new PIN to reset it, then install the new build on this TV.':'Set a PIN with 4–12 digits.');
  const candidates=design.tiles.filter(tile=>eligibleKidsId(tile.appId,profile));
  profileChoices.replaceChildren();
  for(const tile of candidates){
   const label=document.createElement('label');
   const input=document.createElement('input');
   input.type='checkbox';input.checked=profile.kidsAppIds.includes(tile.appId);
   input.onchange=()=>{
    profile.kidsAppIds=input.checked?[...profile.kidsAppIds,tile.appId]:profile.kidsAppIds.filter(id=>id!==tile.appId);
    dirty();paintPreview();
   };
   label.append(input,document.createTextNode(tile.label));
   profileChoices.append(label);
  }
  if(!candidates.length)profileChoices.textContent='Add eligible app shortcuts above to approve them for Kids.';
 }
 profileToggle.onchange=()=>{
  if(!design){profileToggle.checked=false;return;}
  if(profileToggle.checked)design.profiles={
   enabled:true,kidsAppIds:[],kidsTheme:'playroom-pop',
   entries:[{name:'Kids',type:'kids'},{name:'Adult',type:'adult'}],
  };
  else{delete design.profiles;profilePin.value='';profileConfirm.value='';previewView='design';}
  dirty();renderProfiles();paintPreview();
 };
 profilePin.oninput=profileConfirm.oninput=()=>{
  if(!design?.profiles)return;
  saved=false;setFeedback('Save the design or choose Reset PIN and build to update the household PIN.');
  if(typeof built!=='undefined')built=null;
  if(typeof updateInstall==='function')updateInstall();
 };
 function dirty(){if(design.profiles){const retained=new Set(design.tiles.map(tile=>tile.appId));design.profiles.kidsAppIds=design.profiles.kidsAppIds.filter(id=>retained.has(id));}if(snapshot!==null){undoStack.push(snapshot);if(undoStack.length>40)undoStack.shift();redoStack=[];}snapshot=JSON.stringify(design);syncHistory();saved=false;setFeedback('Design changed. Choose Save design before building.');if(typeof built!=='undefined')built=null;if(typeof updateInstall==='function')updateInstall();$('profile-build-feedback').textContent='';}
 function load(){
  const tv=currentTv();
  if(tv&&loading?.id===tv.id)return loading.promise;
  const promise=loadDesign(tv);
  if(tv){
   const started={id:tv.id,promise};
   loading=started;
   promise.finally(()=>{if(loading===started)loading=null;});
  }
  return promise;
 }
 function refreshAppChoices(tv){
  const scan=typeof current!=='undefined'&&current?.host===tv?.host&&current?.appInventoryAvailable?current:null;
  const entries=new Map();
  for(const app of scan?.apps||[]){
   if(app.lptype!=='bookmark'&&app.id!=='com.afs.oledlauncher'&&/^[a-zA-Z0-9._-]{2,110}$/.test(app.id)&&!entries.has(app.id)){
    entries.set(app.id,app.title.trim()||app.id);
   }
  }
  $('design-app-library-status').textContent=scan?entries.size+' apps from the saved TV scan. The next IPK includes this list.':'Scan the selected TV to include its app list in your next build.';
  if(!entries.has('com.webos.app.home'))entries.set('com.webos.app.home','LG Home');
  const picker=$('design-app'),previous=picker.value;
  picker.replaceChildren();
  for(const [id,label] of [...entries].sort((a,b)=>a[1].localeCompare(b[1]))){
   const option=document.createElement('option');option.value=id;option.textContent=label;picker.append(option);
  }
  if(entries.has(previous))picker.value=previous;
 }
 async function loadDesign(tv){if(!tv){owner=null;design=null;savedRevision=null;savedPinVerifier=null;profilePin.value='';profileConfirm.value='';profileOptions.hidden=true;profileToggle.checked=false;$('design-live-homechooser').checked=false;$('design-live-homechooser').disabled=true;refreshAppChoices(null);showLivePreview(null);setFeedback('Add a TV first to design its home screen.');return;}if(owner===tv.id){refreshAppChoices(tv);return;}
 previewView='design';
 owner=tv.id;design=null;savedRevision=null;savedPinVerifier=null;lastTheme=null;$('design-live-homechooser').disabled=true;profilePin.value='';profileConfirm.value='';showLivePreview(null);saved=false;undoStack=[];redoStack=[];snapshot=null;setFeedback('Loading '+tv.name+'…');try{const r=await fetchJson('/api/launcher-layout?tvId='+encodeURIComponent(tv.id));if(owner!==tv.id||chosen()!==tv.id)return;design=r.layout;saved=true;savedRevision=r.layoutRevision;savedPinVerifier=design.profiles?.pinVerifier||null;snapshot=JSON.stringify(design);render();setFeedback('Editing '+tv.name+'. Your design is saved separately for each TV.');
 if(previewVisible&&themeFamily(design.theme)!=='minimal')window.OSphereJellyfinStudio.load();
 refreshAppChoices(tv); }
 catch(e){if(owner===tv.id){owner=null;setFeedback(e.message);}}}
 function checkedPin(profile,required=false){
  if(!needsProfilePin(profile))return '';
  const pin=profilePin.value;
  if((required||!profile.pinVerifier||pin||profileConfirm.value)&&!/^\d{4,12}$/.test(pin)){
   throw Error('Choose a household PIN with 4–12 digits.');
  }
  if(pin!==profileConfirm.value)throw Error('The PINs do not match.');
  return pin;
 }
 async function save(){
  if(!design||!owner)throw Error('Choose a TV first.');
  const tvId=owner;
  await waitForIcons(tvId);
  const layout=design, initial=JSON.stringify(layout);
  const needsPin=needsProfilePin(layout.profiles);
  const pin=checkedPin(layout.profiles);
  const payload=JSON.stringify({tvId,layout,...(pin?{profilePin:pin}:{})});
  const r=await fetchJson('/api/launcher-layout',{method:'PUT',headers:{'content-type':'application/json'},body:payload});
  if(owner!==tvId||chosen()!==tvId)return;
  saved=JSON.stringify(design)===initial&&(!needsPin||profilePin.value===pin&&profileConfirm.value===pin);
  savedRevision=r.layoutRevision;
  savedPinVerifier=r.layout.profiles?.pinVerifier||null;
  if(pin&&design.profiles)design.profiles.pinVerifier=savedPinVerifier;
  if(saved){
   design=r.layout;
   profilePin.value='';profileConfirm.value='';
   snapshot=JSON.stringify(design);renderProfiles();
  }
  if(typeof built!=='undefined')built=null;
  if(typeof updateInstall==='function')updateInstall();
  showLivePreview(tvId);
  window.OSphereLocalControl.refreshTheme();
  setFeedback(saved?'Saved launcher design for '+r.tv+'. Build it when you are ready.':'Preview updated. There are newer unsaved edits.');
 }
 $('design-clock').onchange=e=>{if(!design)return;design.showClock=e.target.checked;dirty();paintPreview();};
 for(const choice of themeChoices)choice.onclick=()=>{
  if(!design)return;
  previewView='design';
  if(design.theme!==choice.dataset.theme){
   design.theme=choice.dataset.theme;
   dirty();
  }
  paintPreview();
 };
 function restoreDesign(history,opposite,feedback){
  if(!history.length||!design)return;
  opposite.push(JSON.stringify(design));
  design=JSON.parse(history.pop());
  // Design history can restore layout edits, but must not restore a replaced PIN.
  if(design.profiles)design.profiles.pinVerifier=savedPinVerifier;
  snapshot=JSON.stringify(design);
  saved=false;built=null;updateInstall();
  previewView='design';
  render();setFeedback(feedback);
 }
 $('studio-undo').onclick=()=>restoreDesign(undoStack,redoStack,'Undid last edit. Save design when ready.');
 $('studio-redo').onclick=()=>restoreDesign(redoStack,undoStack,'Redid edit. Save design when ready.');
 $('design-live-homechooser').onchange=event=>{
  if(!design)return;
  if(event.target.checked)design.liveHomeChooserApps=true;
  else delete design.liveHomeChooserApps;
  dirty();paintPreview();
 };
 $('design-add').onclick=()=>{if(!design)return;const option=$('design-app').selectedOptions[0],id=option?.value;if(!id)return;if(design.tiles.some(t=>t.appId===id)){setFeedback('This app is already on your home screen.');return;}if(design.tiles.length>=24){setFeedback('The maximum is 24 tiles.');return;}design.tiles.push({label:option.textContent.trim().slice(0,28),appId:id,glyph:'▶'});dirty();render();};
 $('design-save').onclick=async()=>{try{await save();}catch(e){setFeedback('Could not save: '+e.message);}};
 function hasSavedDesign(tvId){
  return owner===tvId&&chosen()===tvId&&saved&&!profilePin.value&&!profileConfirm.value;
 }
 function canUseBuild(tvId,revision){
  return hasSavedDesign(tvId)&&typeof revision==='string'&&savedRevision===revision;
 }
 async function prepareBuild(tvId){
  await load();
  if(!design||owner!==tvId||chosen()!==tvId)throw Error('Choose this TV in Design Home and try again.');
  await waitForIcons(tvId);
  if(!hasSavedDesign(tvId))await save();
  if(!canUseBuild(tvId,savedRevision))throw Error('The design changed. Build it again when ready.');
  return savedRevision;
 }
 async function buildFromDesign(feedback){
  try{
   const build=await buildCurrentLauncher();
   feedback('Built '+build.package+' for '+build.tv+'. '+launcherProfileSummary(build)+' Open Install OSphere Home to send it to the TV.');
  }catch(e){feedback('Build failed: '+e.message);}
 }
 $('design-build').onclick=()=>buildFromDesign(setFeedback);
 $('profile-build').onclick=()=>buildFromDesign(message=>$('profile-build-feedback').textContent=message);
 profileResetPin.onclick=async()=>{
  const tvId=owner;
  if(!tvId||tvId!==chosen()||!needsProfilePin(design?.profiles))return;
  try{checkedPin(design.profiles,true);}
  catch(error){setPinFeedback(error.message);(/^\d{4,12}$/.test(profilePin.value)?profileConfirm:profilePin).focus();return;}
  setPinFeedback('Resetting the PIN and building the TV app…');
  try{
   await buildCurrentLauncher();
   if(owner===tvId&&chosen()===tvId)setPinFeedback('New PIN saved. Install the new build on this TV to activate it.');
  }catch(error){
   if(owner===tvId&&chosen()===tvId)setPinFeedback('Could not build the reset package. '+error.message);
  }
 };

 document.querySelector('#active-tv').addEventListener('change',()=>{owner=null;load();repairPassed.clear();$('repair-results').replaceChildren();});
 document.querySelectorAll('[data-tab],[data-go]').forEach(el=>el.addEventListener('click',()=>{if(el.dataset.tab==='home-designer'||el.dataset.go==='home-designer')load();}));
 $('repair-find').onclick=async()=>{const tv=currentTv(),out=$('repair-results');out.replaceChildren();repairPassed.clear();if(!tv){out.textContent='Choose a TV first.';return;}out.textContent='Looking for developer connections for '+tv.name+'…';try{const r=await fetchJson('/api/developer-repair?tvId='+encodeURIComponent(tv.id));out.replaceChildren();if(r.error||!r.aliases.length){out.textContent=r.error||'No matching connections yet. Follow the Developer Mode setup guide.';return;}
 for(const entry of r.aliases){const row=document.createElement('div');row.className='repair-result';const label=document.createElement('div');const strong=document.createElement('strong');strong.textContent=entry.alias;const detail=document.createElement('small');detail.textContent=entry.saved?' · Saved connection':' · Found on this TV';label.append(strong,detail);const status=document.createElement('span');status.textContent='Not tested';const test=document.createElement('button');test.className='button';test.textContent='Test';const saveBtn=document.createElement('button');saveBtn.className='button primary';saveBtn.textContent='Use this connection';saveBtn.disabled=true;
 test.onclick=async()=>{test.disabled=true;status.textContent='Testing…';try{const x=await request('/api/developer-repair/test',{tvId:tv.id,alias:entry.alias});status.textContent=x.verified?'✓ Connection works':'Connection failed';saveBtn.disabled=!x.verified;}catch(e){status.textContent=e.message;}finally{test.disabled=false;}};
 saveBtn.onclick=async()=>{try{await request('/api/developer-repair/save',{tvId:tv.id,alias:entry.alias});status.textContent='✓ Saved';await (typeof syncRegisteredTvs==='function'?syncRegisteredTvs():Promise.resolve());await (typeof refreshInstallTarget==='function'?refreshInstallTarget():Promise.resolve());out.prepend(document.createTextNode('Working connection saved. You can now install your app.'));}catch(e){status.textContent=e.message;}};
 row.append(label,status,test,saveBtn);out.append(row);}
 }catch(e){out.textContent=e.message;}};
 window.OSphereHomeStudio={
  load,setPreviewVisible,previewProfilePicker,refreshAppChoices:()=>refreshAppChoices(currentTv()),prepareBuild,canUseBuild,
  previewLayout:tvId=>owner===tvId&&chosen()===tvId?JSON.parse(JSON.stringify(design)):null,
  getDesign:()=>design,
  edit:fn=>{if(!design)return;fn(design);dirty();render();}
 };
})();
