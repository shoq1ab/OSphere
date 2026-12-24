const $=id=>document.getElementById(id);let current=null,selected=new Set(),built=null,cli=false,buildBusy=false,installBusy=false;let activeTvId='';let registeredTvs=[];const homeConnectionByTv=new Map();
let launcherConnectionKey='';
let homebrewSshCheck=null,developerCheck=null;
const make=(tag,txt,cls)=>{const e=document.createElement(tag);if(txt!==undefined)e.textContent=txt;if(cls)e.className=cls;return e;};
// Server errors may carry a plain-language fix (friendly-errors.mjs); show its first step with the message.
async function api(url,opt){const r=await fetch(url,opt),json=await r.json();if(!r.ok)throw Object.assign(Error((json.error||'Request failed')+(json.help?.steps?.[0]?' — '+json.help.steps[0]:'')),{help:json.help||null});return json;}
const monitoredTasks=new Set(['/api/audit','/api/audit-all','/api/build-launcher','/api/install-launcher','/api/ipk/install','/api/homebrew/open','/api/launcher/pair-developer','/api/launcher/check-installed']);
function post(path,payload={}){
 const request=()=>api(path,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(payload)});
 return monitoredTasks.has(path)?window.OSphereTaskMonitor.track(request):request();
}
function message(text){$('toast').textContent=text;}
function initTaskControls(){ window.OSphereTaskMonitor.init({api,post,message}); }

function tab(name, {focus = false} = {}){
 const titles={
  overview:['Overview','Manage your TVs and customize OSphere Home.'],
  command:['All TVs & History','Check connections and compare saved scans.'],
  optimization:['Privacy Settings','Review optional changes for your TV.'],
  manage:['My TVs','Add and manage your televisions.'],
  apps:['Installed Apps','Browse the apps found during your last scan.'],
  apphub:['App Hub & Setup','Set up Developer Mode and install webOS apps.'],
  install:['Install OSphere Home','Send your saved design to the selected TV.'],
  'setup-wizard':['Set up & install','Get OSphere Home onto your TV, one checked step at a time.'],
  'home-designer':['Design Home','Customize your TV’s shortcuts and appearance.']
 };
 if(!titles[name])return;
 document.querySelectorAll('.section').forEach(e=>e.classList.toggle('active',e.id===name));
 document.querySelectorAll('.nav').forEach(e=>{
  const active=e.dataset.tab===name;
  e.classList.toggle('active',active);
  if(active)e.setAttribute('aria-current','page');
  else e.removeAttribute('aria-current');
 });
 $('title').textContent=titles[name][0];
 $('subtitle').textContent=titles[name][1];
 if(name==='apps')renderApps();
 if(name==='install'){updateInstall();loadInstallInfo().catch(e=>message(e.message));}
 else syncHomebrewReadiness();
 if(name==='optimization')loadOptimizationTvs().catch(e=>message(e.message));
 if(name==='command')refreshCommandCenter().catch(e=>message(e.message));
 if(name==='apphub')openAppHub?.().catch(e=>message(e.message));
 if(name==='setup-wizard')window.OSphereSetupWizard?.open();
 window.OSphereHomeStudio?.setPreviewVisible(name==='home-designer');
 if(focus)$('title').focus();
}
function render(){if(!current)return;const identity=$('identity');identity.replaceChildren();for(const [k,v] of [['Model',current.model],['System',current.webos],['Firmware',current.firmware],['Last audit',current.scannedAt]]){const p=make('p');p.append(make('strong',k+': '),document.createTextNode(v||'Unknown'));identity.append(p);}const stats=$('stats');stats.replaceChildren();for(const [n,v] of [['Visible apps',current.apps.length],['Removable',current.apps.filter(a=>a.removable&&!a.systemApp).length],['Protected',current.apps.filter(a=>a.systemApp||!a.removable).length]]){const d=make('div',undefined,'stat');d.append(make('strong',String(v)),make('small',n));stats.append(d);}const input=$('inputs');input.replaceChildren();for(const i of current.inputs||[]){const status=i.connected===true?'Connected during scan':i.connected===false?'No device detected during scan':'Connection status unavailable';input.append(make('p',i.name+' · '+status));}if(!input.childElementCount)input.append(make('p',current.inputInventoryAvailable?'This scan reported no HDMI ports.':'The latest scan did not include HDMI inputs.','muted'));selected.clear();if($('apps').classList.contains('active'))renderApps();else updateSelection();}
let renderedAppReport=null,inventoryRows=[];
function cacheInventory(){
 const icons=window.OSphereAppIcons,list=$('appslist');
 if(icons)icons.release(list);
 const fragment=document.createDocumentFragment();
 const ordered=current.apps.slice().sort((a,b)=>
  Number(a.systemApp||!a.removable)-Number(b.systemApp||!b.removable)||a.title.localeCompare(b.title));
 inventoryRows=ordered.map(app=>{
  const row=make('div',undefined,'app'),box=make('input');
  box.type='checkbox';box.disabled=app.systemApp||!app.removable;
  box.setAttribute('aria-label','Select '+app.title);
  box.onchange=()=>{box.checked?selected.add(app.id):selected.delete(app.id);updateSelection();};
  row.append(box);
  if(icons){
   const mark=make('span',undefined,'inventory-app-mark');
   mark.append(icons.paint(mark,app.id,app.title,true,false,true));
   row.append(mark);
  }
  const details=make('div',undefined,'main');
  details.append(make('b',app.title),make('small',app.id));
  row.append(details,make('span',box.disabled?'Protected':'Removable','pill'));
  fragment.append(row);
  return {row,box,id:app.id,searchText:(app.title+' '+app.id).toLowerCase()};
 });
 list.replaceChildren(fragment);
 renderedAppReport=current;
}
function renderApps(){
 if(!current)return;
 if(renderedAppReport!==current)cacheInventory();
 const term=$('search').value.toLowerCase().trim();
 let count=0;
 for(const entry of inventoryRows){
  const visible=entry.searchText.includes(term);
  if(entry.row.hidden===visible)entry.row.hidden=!visible;
  const checked=selected.has(entry.id);
  if(entry.box.checked!==checked)entry.box.checked=checked;
  if(visible)count++;
 }
 $('appcount').textContent=count+' visible';
 updateSelection();
}
function updateSelection(){$('selection').textContent=selected.size+' apps selected';$('plan').disabled=!selected.size;}
function syncLocalAppearance() {
 const tv=getActiveTv();
 $('active-tv').disabled=!tv;
 $('add-another-tv').textContent=tv?'Add TV':'Add first TV';
 window.OSphereLocalControl.refreshTheme();
 updateInstall();
}
function clearAudit(text){
 current=null;
 selected.clear();
 $('identity').replaceChildren(make('p',text,'muted'));
 $('stats').replaceChildren();
 $('inputs').replaceChildren();
 const inventory=$('appslist');
 if(window.OSphereAppIcons)window.OSphereAppIcons.release(inventory);
 inventory.replaceChildren();
 renderedAppReport=null;inventoryRows=[];
 $('appcount').textContent='No scan';
 $('output').hidden=true;
 updateSelection();
}
async function load(){
 const report=$('report').value;
 const scan=await api('/api/report?name='+encodeURIComponent(report));
 if($('report').value!==report)return;
 current=scan;
 const match=registeredTvs.find(tv=>tv.host===current.host);
 if(match&&match.id!==activeTvId){
  activeTvId=match.id;
  $('active-tv').value=match.id;
  sessionStorage.setItem('osphere.activeTvId',match.id);
  syncDeveloperSetupSelection();
  syncLocalAppearance();
  if($('apphub').classList.contains('active'))refreshInstallTarget().catch(e=>message(e.message));
  window.OSphereHomeStudio?.load();
 }
 render();
 window.OSphereHomeStudio?.refreshAppChoices();
 if(current.host)$('tvhost').value=current.host;
 restoreHomeConnection();
}
function showConnection(text,state='') {const box=$('connectionstatus');box.textContent=text;box.className='connection-status'+(state?' '+state:'');}
// The badge reports the evidence actually observed: open ports are NOT pairing proof.
function showHomeConnection(kind,title,details='',checkedAt=null){
 const box=$('connectionstatus');box.replaceChildren();box.className='connection-status status-card '+kind;
 const lead=make('div',undefined,'status-lead');const dot=make('span',undefined,'status-dot');dot.setAttribute('aria-hidden','true');
 lead.append(dot,make('strong',title));box.append(lead);
 if(details)box.append(make('span',details,'status-detail'));
 if(checkedAt){const stamp=new Date(checkedAt);if(!Number.isNaN(stamp.getTime()))box.append(make('small','Checked '+stamp.toLocaleString(), 'status-time'));}
 const tv=getActiveTv();if(tv)homeConnectionByTv.set(tv.id,{kind,title,details,checkedAt});
}
function restoreHomeConnection(){const tv=getActiveTv(),saved=tv&&homeConnectionByTv.get(tv.id);
 if(saved)showHomeConnection(saved.kind,saved.title,saved.details,saved.checkedAt);
 else showHomeConnection('unknown','Not checked yet','Select Check connection to test whether this TV is reachable.');
}
async function syncRegisteredTvs(preferredHost=''){
 await loadActiveTvList(preferredHost);
 renderTvList();
 const tv=getActiveTv();
 $('tvhost').value=tv?.host||'';
 await reloadReportOptions();
 restoreHomeConnection();
 if($('apphub').classList.contains('active'))await refreshInstallTarget();
 if($('optimization').classList.contains('active'))await loadOptimizationTvs();
 window.OSphereHomeStudio?.load();
}

function validHost(host){const parts=host.trim().split('.');if(parts.length!==4||parts.some(p=>!/^\d{1,3}$/.test(p)||Number(p)>255))return false;const [a,b]=parts.map(Number);return a===10||(a===172&&b>=16&&b<=31)||(a===192&&b===168);}
function getActiveTv(){return registeredTvs.find(tv=>tv.id===activeTvId)||null;}
// Developer setup always follows the single Current TV selection in the header.
// It never maintains an independent target selection or stale "add a TV" dropdown.
let setupShownTvId=null;
const setupAliasDraftByTv=new Map();
function suggestedConnectionName(tv){return tv?.suggestedDeveloperAlias||String(tv?.name||'').toLowerCase().replace(/[^a-z0-9]/g,'').slice(0,40)||'lgtv';}
function showAliasInfo(){
 const tv=getActiveTv(), field=$('hub-setup-alias'), status=$('hub-alias-status'), reset=$('hub-reset-alias');
 if(!field||!status)return;
 const value=field.value.trim();const valid=/^[a-zA-Z0-9_-]{1,40}$/.test(value);
 const generated=suggestedConnectionName(tv);
 if(!tv){status.textContent='Choose a TV from the header first.';}
 else if(!valid){status.textContent='Use 1–40 letters, numbers, hyphens or underscores.';}
 else if(tv.developerAlias===value){status.textContent='Saved connection preference. OSphere still checks the TV IP before installing.';}
 else if(value===generated){status.textContent='Suggested from your TV name. This is not paired until you complete LG setup.';}
 else{status.textContent='Custom name. Use this exact name when registering the TV in LG tools.';}
 if(reset)reset.disabled=!tv||value===generated;
}

function syncDeveloperSetupSelection(){
 const selector=$('hub-setup-tv');if(!selector)return;
 const tv=getActiveTv();const newId=tv?.id||null;
 const changed=newId!==setupShownTvId;
 setupShownTvId=newId;
 const option=make('option',tv?`${tv.name} (${tv.host})`:'No TV selected');
 option.value=tv?.host||'';
 selector.replaceChildren(option);selector.value=option.value;selector.disabled=true;
 if(changed){
  const alias=$('hub-setup-alias');
  // Existing CLI alias is the preferred value. Otherwise suggest a name only
  // for the first-time CLI setup; it is NOT assumed to be an established connection.
  alias.value=tv?(setupAliasDraftByTv.get(tv.id)||tv.developerAlias||suggestedConnectionName(tv)):'';
  $('hub-pairing-result').textContent=tv?'Pairing has not been checked for this TV.':'Choose a TV using Current TV above.';
 }
 // Keep an unedited suggestion in sync with TV name changes; never overwrite a draft.
 if(!changed&&tv&&!setupAliasDraftByTv.has(tv.id)){
   const field=$('hub-setup-alias');field.value=tv.developerAlias||suggestedConnectionName(tv);
 }
 showAliasInfo();
 // The setup guide owns its command rendering; this event updates it after its
 // handlers are installed. The progress tracker also listens for a TV change.
 selector.dispatchEvent(new Event('change'));
}
async function loadActiveTvList(preferredHost=''){
 const {tvs}=await api('/api/tvs');registeredTvs=tvs;
 const preferred=tvs.find(tv=>tv.host===preferredHost);
 const field=$('active-tv');const previous=preferred?.id||activeTvId||sessionStorage.getItem('osphere.activeTvId')||'';
 field.replaceChildren();
 if(!tvs.length){const o=make('option','Add your first TV');o.value='';field.append(o);activeTvId='';syncDeveloperSetupSelection();syncLocalAppearance();return;}
 for(const tv of tvs){const o=make('option',tv.name);o.value=tv.id;field.append(o);}
 activeTvId=tvs.some(tv=>tv.id===previous)?previous:tvs[0].id;
 field.value=activeTvId;sessionStorage.setItem('osphere.activeTvId',activeTvId);syncDeveloperSetupSelection();syncLocalAppearance();
}
async function setActiveTv(id){
 if(!registeredTvs.some(tv=>tv.id===id))return;
 activeTvId=id;
 $('active-tv').value=id;
 sessionStorage.setItem('osphere.activeTvId',id);
 syncDeveloperSetupSelection();
 const tv=getActiveTv();
 $('tvhost').value=tv.host;
 $('report').value='';
 clearAudit(tv.latestReport?'Loading saved scan…':tv.name+' has no saved scan. Select Scan TV to get started.');
 syncLocalAppearance();
 restoreHomeConnection();
 await Promise.all([reloadReportOptions(),$('apphub').classList.contains('active')?refreshInstallTarget():null]);
}
async function refreshInstallTarget(){
 const tv=getActiveTv();$('hub-target-name').textContent=tv?.name||'No TV selected';$('hub-target-ip').textContent=tv?.host||'—';
 $('hub-target-alias').textContent='Checking…';$('hub-target-status').textContent='Checking registered developer devices…';
 if(!tv){$('hub-target-alias').textContent='Not configured';$('hub-target-status').textContent='Add a TV in My TVs first.';$('hub-target-status').dataset.ready='false';$('hub-install').disabled=true;return;}
 try{const r=await api('/api/developer-target?tvId='+encodeURIComponent(tv.id));
  if(getActiveTv()?.id!==tv.id)return;
  $('hub-target-alias').textContent=r.alias||'Not configured';
  if(r.ready && getActiveTv()?.id===tv.id && $('hub-setup-alias') && !setupAliasDraftByTv.has(tv.id)){ $('hub-setup-alias').value=r.alias; $('hub-setup-alias').dispatchEvent(new Event('change')); showAliasInfo(); }
  $('hub-target-status').textContent=r.ready?'Developer connection matches this TV. Pairing can be verified in the setup guide.':r.error;
  $('hub-target-status').dataset.ready=String(r.ready);
 }catch(e){if(getActiveTv()?.id!==tv.id)return;$('hub-target-alias').textContent='Not available';$('hub-target-status').textContent=e.message;$('hub-target-status').dataset.ready='false';}
 $('hub-install').disabled=true;$('hub-consent').checked=false;
}
let homebrewRequest=0,homebrewViewKey='';
const homebrewButtons=[...document.querySelectorAll('[data-homebrew-app]')];
const homebrewStatus={seen:'Seen in latest audit',missing:'Absent from latest audit',unknown:'Inventory unavailable'};
function syncHomebrewReadiness(){
 const tv=getActiveTv();
 const visible=tv&&$('install').classList.contains('active')&&$('launcher-root-status').value==='rooted';
 const key=visible?JSON.stringify([tv.id,tv.host,tv.name,tv.latestReport]):'';
 if(key===homebrewViewKey)return;
 homebrewViewKey=key;
 const request=++homebrewRequest;
 if(visible)loadHomebrewReadiness(tv,request);
}
async function loadHomebrewReadiness(tv,request){
 $('homebrew-target').textContent=tv.name+' · Reading saved scan…';
 $('homebrew-feedback').textContent='';
 for(const key of ['model','webos','firmware','scanned','channel-status','chooser-status'])$('homebrew-'+key).textContent='—';
 for(const button of homebrewButtons)button.disabled=true;
 try{
  const {scan,apps}=await api('/api/homebrew-readiness?tvId='+encodeURIComponent(tv.id));
  if(request!==homebrewRequest)return;
  $('homebrew-target').textContent=tv.name+(scan?' · Saved audit':' · Run an audit from your TV’s card to get started.');
  $('homebrew-model').textContent=scan?.model||'Unknown';
  $('homebrew-webos').textContent=scan?.webos||'Unknown';
  $('homebrew-firmware').textContent=scan?.firmware||'Unknown';
  $('homebrew-scanned').textContent=scan?conciseTime(scan.scannedAt):'Never';
  for(const button of homebrewButtons){
   const key=button.dataset.homebrewApp,state=apps[key];
   $('homebrew-'+key+'-status').textContent=homebrewStatus[state];
   button.disabled=state!=='seen';
  }
 }catch(error){
  if(request!==homebrewRequest)return;
  $('homebrew-target').textContent=tv.name;
  $('homebrew-feedback').textContent=error.message;
 }
}
for(const button of homebrewButtons)button.onclick=async()=>{
 const tv=getActiveTv(),request=homebrewRequest;
 if(!tv)return;
 const feedback=$('homebrew-feedback');
 button.disabled=true;
 feedback.textContent=button.textContent+' on '+tv.name+'…';
 try{
  const result=await post('/api/homebrew/open',{tvId:tv.id,app:button.dataset.homebrewApp});
  if(request===homebrewRequest)feedback.textContent='Open request sent for '+result.app+' on '+result.tv.name+'.';
 }catch(error){
  if(request===homebrewRequest)feedback.textContent=error.message;
 }finally{
  if(request===homebrewRequest)button.disabled=false;
 }
};
async function reloadReportOptions(pick){
 const names=registeredTvs.length?[]:(await api('/api/reports')).reports;
 const select=$('report'),tv=getActiveTv();
 const previous=pick||(tv?tv.latestReport:select.value);
 select.replaceChildren();
 const seen=new Set();
 for(const tv of registeredTvs){if(!tv.latestReport)continue;
  const option=make('option',tv.name+' — latest scan');option.value=tv.latestReport;select.append(option);seen.add(tv.latestReport);
 }
 // Older reports remain available via the per-TV History screen.
 if(!registeredTvs.length){for(const name of names){const option=make('option',name.includes('sanitized')?'Example TV (demo data)':name);option.value=name;select.append(option);}}
 if(previous&&!seen.has(previous)&&!names.includes(previous)){const option=make('option','Viewing saved scan · '+previous);option.value=previous;select.append(option);}
 if(previous||tv)select.value=previous||'';
 if(select.value)await load();
 else clearAudit(tv?tv.name+' has no saved scan. Select Scan TV to get started.':'No saved scans. Add a TV to get started.');
}
function renderTvList(){
 const list=$('tvlist');list.replaceChildren();const tvs=registeredTvs;
 if(!tvs.length){list.append(make('p','No TVs yet. Choose Add TV to get started.','muted'));return;}
 for(const tv of tvs){
  const item=make('div',undefined,'saved-tv');
  const title=make('div',undefined,'saved-tv-top');title.append(make('strong',tv.name),make('span',tv.host,'pill'));item.append(title);
  item.append(make('p',tv.latestReport?'Previous scan available':'Not scanned yet','muted'));
  const status=make('div','Status not checked','connection-status');status.setAttribute('role','status');item.append(status);
  const actions=make('div',undefined,'actions');
  const check=make('button','Check connection','button');const audit=make('button','Run audit','button primary');const select=make('button','View audit','button');const rename=make('button','Rename','button');const remove=make('button','Remove','button');
  select.disabled=!tv.latestReport;
  check.onclick=async()=>{check.disabled=true;status.textContent='Checking…';status.className='connection-status waiting';try{const r=await api('/api/status?host='+encodeURIComponent(tv.host));status.textContent=r.reachable?'Reachable — port responding; pairing unverified':'Not reachable — check TV/network';status.className='connection-status '+(r.reachable?'online':'offline');}catch(e){status.textContent=e.message;status.className='connection-status offline';}finally{check.disabled=false;}};
  audit.onclick=async()=>{if(!window.confirm('Run read-only audit on '+tv.name+' ('+tv.host+')? Approve a pairing prompt on the TV if shown.'))return;audit.disabled=true;status.textContent='Running audit; check TV pairing prompt…';status.className='connection-status waiting';try{const r=await post('/api/audit',{host:tv.host});await syncRegisteredTvs(tv.host);status.textContent='Scan completed and saved';status.className='connection-status online';message('Audit saved for '+tv.name);}catch(e){status.textContent='Audit failed: '+e.message;status.className='connection-status offline';}finally{audit.disabled=false;}};
  select.onclick=async()=>{if(!tv.latestReport)return;await reloadReportOptions(tv.latestReport);tab('overview');};
  rename.onclick=async()=>{const name=window.prompt('New name for '+tv.name,tv.name);if(name===null)return;try{await api('/api/tvs/'+encodeURIComponent(tv.id),{method:'PATCH',headers:{'content-type':'application/json'},body:JSON.stringify({name})});await syncRegisteredTvs();message('TV renamed');}catch(e){message(e.message);}};
  remove.onclick=async()=>{if(!window.confirm('Remove '+tv.name+' from the dashboard? This will NOT change your TV or delete previous reports.'))return;try{await api('/api/tvs/'+encodeURIComponent(tv.id),{method:'DELETE',headers:{'content-type':'application/json'},body:JSON.stringify({confirm:'REMOVE_FROM_DASHBOARD'})});await syncRegisteredTvs();message('TV entry removed; reports preserved');}catch(e){message(e.message);}};
  const dev=make('button','Developer connection','button');
  dev.onclick=async()=>{
   const value=window.prompt(`LG developer connection name for ${tv.name} (from ares-setup-device --list). Leave blank to use automatic detection:`,tv.developerAlias||'');
   if(value===null)return;
   try{await api('/api/tvs/'+encodeURIComponent(tv.id),{method:'PATCH',headers:{'content-type':'application/json'},body:JSON.stringify({developerAlias:value.trim()})});await syncRegisteredTvs();message('Developer connection preference saved; IP match will be verified before installation.');}
   catch(e){message('Could not save developer connection: '+e.message);}
  };
  item.append(make('p','Developer connection: '+(tv.developerAlias||'Auto-detect from LG tools'),'muted'));
  const use=make('button','Use this TV','button');use.onclick=async()=>{await setActiveTv(tv.id);tab('overview',{focus:true});};
  actions.append(check,audit,use,select,rename,dev,remove);item.append(actions);list.append(item);
 }
}
async function renderDiscovery(devices){
 const list=$('discovered-tvs');list.replaceChildren();
 if(!devices.length){list.append(make('p','No LG webOS TVs responded. Try waking the TV, checking Wi-Fi isolation, or adding its IP manually.','muted'));return;}
 for(const device of devices){
  const card=make('div',undefined,'saved-tv');const row=make('div',undefined,'saved-tv-top');
  row.append(make('strong','LG webOS candidate'),make('span',device.host,'pill'));card.append(row);
  card.append(make('p',(device.reachable?'WebOS control port responds':'Control ports did not respond')+' · pairing not verified','muted'));
  const actions=make('div',undefined,'actions');
  const add=make('button',device.registered?'Already added':'Add to My TVs','button primary');add.disabled=device.registered;
  add.onclick=async()=>{const name=window.prompt('Name this TV', 'LG TV '+device.host);if(name===null)return;try{add.disabled=true;await post('/api/tvs',{host:device.host,name});device.registered=true;add.textContent='Already added';await syncRegisteredTvs(device.host);message('Saved '+name+'. Run an audit to verify the model.');}catch(e){add.disabled=false;message('Could not add TV: '+e.message);}};
  const use=make('button','Use this IP','button');use.onclick=()=>{$('newtvhost').value=device.host;$('newtvname').focus();};
  actions.append(add,use);card.append(actions);list.append(card);
 }
}

let commandDevices=[],connectionSnapshots=new Map(),batchPoll=null;
function conciseTime(value){if(!value)return 'Never';const date=new Date(value);return Number.isNaN(date.getTime())?'Unknown':date.toLocaleString();}
function drawCommandCenter(){
 const root=$('command-devices');root.replaceChildren();const stats=$('command-stats');stats.replaceChildren();
 const checked=commandDevices.filter(d=>connectionSnapshots.has(d.id));
 const online=checked.filter(d=>connectionSnapshots.get(d.id)?.reachable).length;
 const values=[['Registered',commandDevices.length],['Reachable',online],['Not checked',commandDevices.length-checked.length]];
 for(const [label,n] of values){const card=make('div',undefined,'stat');card.append(make('strong',String(n)),make('small',label));stats.append(card);}
 if(!commandDevices.length){root.append(make('p','No TVs added yet. Open My TVs and select Guided TV setup or Find TVs.','muted'));return;}
 for(const tv of commandDevices){
  const card=make('div',undefined,'card device-card'),top=make('div',undefined,'inline');
  top.append(make('h2',tv.name));
  const status=connectionSnapshots.get(tv.id);
  const badge=make('span',!status?'Not checked':status.reachable?'Port reachable':'Unreachable','pill '+(!status?'':status.reachable?'green':'amber'));
  top.append(badge);card.append(top);
  const details=make('p',`${tv.model||'Model not audited'} · ${tv.host}`,'muted');card.append(details);
  const meta=make('div',undefined,'detail-lines');
  for(const value of [`Firmware: ${tv.firmware||'Unknown'}`,`Visible apps: ${tv.appCount??'No audit'}`,`Last audit: ${conciseTime(tv.lastAudit)}`])meta.append(make('p',value));
  card.append(meta);
  if(tv.opportunities){
   card.append(make('p',`${tv.opportunities.count} optional app(s) worth reviewing — not a performance score.`,'advisory'));
   if(tv.opportunities.count)card.append(make('p',tv.opportunities.candidates.map(c=>c.title).join(' · '),'muted'));
  }
  const actions=make('div',undefined,'actions');
  const audit=make('button','Audit','button primary');audit.onclick=async()=>{
    if(!window.confirm('Run read-only audit for '+tv.name+'?'))return;
    audit.disabled=true;try{const result=await post('/api/audit',{host:tv.host});await syncRegisteredTvs(tv.host);await refreshCommandCenter();message('Audit saved for '+tv.name);}catch(e){message('Audit failed: '+e.message);}finally{audit.disabled=false;}
  };
  const history=make('button','History','button');history.onclick=()=>showAuditHistory(tv);
  const apps=make('button','Apps','button');apps.disabled=!tv.latestReport;apps.onclick=async()=>{await reloadReportOptions(tv.latestReport);tab('apps');};
  actions.append(audit,history,apps);card.append(actions);root.append(card);
 }
}
async function refreshCommandCenter(){const {devices}=await api('/api/command-center');commandDevices=devices;drawCommandCenter();}
async function showAuditHistory(tv){
 const el=$('audit-history');el.replaceChildren(make('p','Loading saved history for '+tv.name+'…','muted'));
 try{
  const result=await api('/api/audit-history?host='+encodeURIComponent(tv.host));el.replaceChildren(make('h3',tv.name));
  if(!result.history.length){el.append(make('p','No saved audits for this TV.','muted'));return;}
  for(const entry of result.history){
   const row=make('div',undefined,'history-row'),label=make('span',`${conciseTime(entry.scannedAt)} · ${entry.appCount} apps · ${entry.firmware}`);
   const view=make('button','Open','button');view.onclick=async()=>{await reloadReportOptions(entry.filename);tab('overview');};
   row.append(label,view);el.append(row);
  }
  if(result.comparison){const diff=result.comparison;
   const section=make('div',undefined,'diff-card');section.append(make('h3','Latest vs previous audit'));
   section.append(make('p',`Appeared: ${diff.installed.length} · Disappeared: ${diff.removed.length} · Firmware: ${diff.firmwareChanged?'Changed':'Unchanged'}`));
   for(const [label,list] of [['Appeared',diff.installed],['Disappeared',diff.removed]])if(list.length)section.append(make('p',label+': '+list.map(a=>a.title).join(', ')));
   if(diff.firmwareChanged)section.append(make('p',`Firmware: ${diff.firmwareChanged.from} → ${diff.firmwareChanged.to}`));
   section.append(make('p',diff.note,'muted'));el.append(section);
  }else el.append(make('p','Run another audit to compare changes.','muted'));
 }catch(e){el.replaceChildren(make('p',e.message,'muted'));}
}
function drawBatch(job){
 $('batch-progress').textContent=job.state==='idle'?'No batch audit started.':`${job.state} · ${job.completed}/${job.total} finished`;
 const root=$('batch-devices');root.replaceChildren();
 for(const d of job.devices||[]){
  const row=make('div',undefined,'history-row');row.append(make('strong',d.name),make('span',d.state,'pill'));
  if(d.error)row.append(make('small',d.error,'muted'));if(d.filename)row.append(make('small','Saved '+d.filename,'muted'));
  root.append(row);
 }
}
async function pollBatch(){
 try{const job=await api('/api/audit-all');drawBatch(job);
  if(job.state==='running'){batchPoll=setTimeout(pollBatch,1300);}else{batchPoll=null;await refreshCommandCenter();await syncRegisteredTvs();$('audit-all').disabled=false;}
 }catch(e){$('batch-progress').textContent='Could not retrieve progress: '+e.message;batchPoll=null;$('audit-all').disabled=false;}
}
function initCommandCenter(){
 $('refresh-command').onclick=async()=>{try{await refreshCommandCenter();message('Saved audit data reloaded');}catch(e){message(e.message);}};
 $('status-all').onclick=async()=>{const btn=$('status-all');btn.disabled=true;$('command-message').textContent='Checking all registered TV webOS ports…';try{
  const result=await post('/api/status-all');connectionSnapshots=new Map(result.statuses.map(x=>[x.id,x]));drawCommandCenter();
  $('command-message').textContent=result.statuses.length?`Checked ${result.statuses.length} TV(s) at ${conciseTime(result.checkedAt)}. A reachable TV still needs a successful scan to verify pairing.`:'No TVs have been added yet. Open My TVs and choose Guided TV setup to get started.';
 }catch(e){$('command-message').textContent='Status check failed: '+e.message;}finally{btn.disabled=false;}};
 $('audit-all').onclick=async()=>{if(!window.confirm('Audit every registered TV sequentially? Each is read-only and may request pairing on the TV.'))return;
  $('audit-all').disabled=true;try{const job=await post('/api/audit-all');drawBatch(job);if(batchPoll)clearTimeout(batchPoll);batchPoll=setTimeout(pollBatch,750);}catch(e){message(e.message);$('audit-all').disabled=false;}
 };
 void api('/api/audit-all').then(job=>{drawBatch(job);if(job.state==='running'){$('audit-all').disabled=true;batchPoll=setTimeout(pollBatch,800);}}).catch(()=>{});
}


const OPT_STATUS=[['not_checked','Not checked'],['needs_action','Needs review'],['applied_unverified','Applied — unverified'],['verified','Verified manually'],['not_available','Not available']];
async function loadOptimizationTvs(){
 const tvs=registeredTvs;const selector=$('optimization-tv'),previous=selector.value;selector.replaceChildren();
 for(const tv of tvs){const option=make('option',`${tv.name} (${tv.host})`);option.value=tv.id;selector.append(option);}
 if(tvs.some(t=>t.id===previous))selector.value=previous;
 if(tvs.length)await loadOptimization();else{$('optimization-message').textContent='Add a TV in Manage TVs first.';$('optimization-checks').replaceChildren();$('optimization-stats').replaceChildren();$('optimization-evidence').replaceChildren();}
}
async function loadOptimization(){
 const id=$('optimization-tv').value;if(!id)return;
 $('optimization-message').textContent='Loading saved manual checklist…';
 const result=await api('/api/optimization?tvId='+encodeURIComponent(id));
 $('optimization-message').textContent=`${result.tv.name}: saved checklist. These states are manually reported, not remotely detected.`;
 const stats=$('optimization-stats');stats.replaceChildren();
 for(const [label,value] of [['Reviewed',result.summary.reviewed+'/'+result.summary.total],['Verified',result.summary.verified],['Needs review',result.summary.needsAction]]){
  const card=make('div',undefined,'stat');card.append(make('strong',String(value)),make('small',label));stats.append(card);
 }
 const evidence=$('optimization-evidence');evidence.replaceChildren();
 const latest=result.latestReport;
 evidence.append(make('p',latest?`Last audit: ${conciseTime(latest.scannedAt)} · firmware ${latest.firmware} · ${latest.appCount} visible apps`:'No saved audit for this TV yet.','muted'));
 if(result.opportunities){evidence.append(make('h3','Optional apps to review'),make('p',`${result.opportunities.count} recognized optional removable app(s) in last audit. This is not a performance score.`, 'muted'));
  for(const a of result.opportunities.candidates)evidence.append(make('p',a.title,'muted'));
 }
 if(result.comparison){const change=result.comparison;evidence.append(make('h3','Two-audit comparison'),make('p',`${change.installed.length} newly visible · ${change.removed.length} no longer visible · ${change.firmwareChanged?'Firmware changed':'No firmware change detected'}`,'muted'));
  for(const a of change.removed)evidence.append(make('p','No longer visible: '+a.title,'muted'));
  for(const a of change.installed)evidence.append(make('p','Newly visible: '+a.title,'muted'));
 } else evidence.append(make('p','Two audits of this IP are required to compare app inventory.','muted'));
 const cards=$('optimization-checks');cards.replaceChildren();
 for(const c of result.checks){
  const entry=result.entries[c.id]||{status:'not_checked',notes:''};
  const card=make('div',undefined,'card optimization-item');
  const heading=make('div',undefined,'inline');heading.append(make('h2',c.title),make('span',c.category,'pill'));card.append(heading);
  card.append(make('p',c.why,'muted'),make('p',c.instructions),make('p','Important: '+c.caution,'muted'));
  const label=make('label','Status');const select=make('select');select.setAttribute('aria-label',c.title+' status');
  for(const [value,title] of OPT_STATUS){const option=make('option',title);option.value=value;select.append(option);}select.value=entry.status;label.append(select);card.append(label);
  const noteLabel=make('label','Notes / original setting (stored locally on your PC)');const notes=make('textarea');notes.maxLength=1200;notes.rows=3;notes.value=entry.notes||'';notes.placeholder='Original setting, what you changed, playback check…';noteLabel.append(notes);card.append(noteLabel);
  const action=make('button','Save this item','button primary');const status=make('span',entry.updatedAt?'Saved '+conciseTime(entry.updatedAt):'Not saved','muted');
  action.onclick=async()=>{action.disabled=true;status.textContent='Saving…';try{
    await api('/api/optimization',{method:'PUT',headers:{'content-type':'application/json'},body:JSON.stringify({tvId:id,checkId:c.id,status:select.value,notes:notes.value})});
    if($('optimization-tv').value===id)await loadOptimization();message('Checklist saved locally; no TV changes made.');
   }catch(e){status.textContent='Save failed: '+e.message;}finally{action.disabled=false;}};
  const row=make('div',undefined,'actions');row.append(action,status);card.append(row);cards.append(card);
 }
}
function initOptimization(){
 $('optimization-tv').onchange=()=>loadOptimization().catch(e=>message(e.message));
 $('optimization-reload').onclick=()=>loadOptimizationTvs().catch(e=>message(e.message));
 $('optimization-audit').onclick=async()=>{
  const tvId=$('optimization-tv').value;if(!tvId)return;
  const tv=registeredTvs.find(t=>t.id===tvId);if(!tv)return;
  if(!window.confirm(`Run a fresh read-only audit of ${tv.name}? You may need to accept pairing on the TV.`))return;
  $('optimization-audit').disabled=true;$('optimization-message').textContent='Auditing '+tv.name+'…';
  try{const result=await post('/api/audit',{host:tv.host});await syncRegisteredTvs(tv.host);message('Read-only audit saved: '+result.filename);}
  catch(e){$('optimization-message').textContent='Audit failed: '+e.message+' Previous report and checklist preserved.';}
  finally{$('optimization-audit').disabled=false;}
 };
}

// First-run wizard. No network changes or unattended TV pairing are performed.
const setupState={step:0,host:'',name:'',registered:false,found:[]};
function setupFeedback(text,state=''){const node=$('setup-feedback');node.textContent=text;node.className='connection-status'+(state?' '+state:'');}
function setupShow(){
 $('setup').hidden=false;document.querySelector('.container').classList.add('setup-in-progress');
 setupRender();$('setup-heading').focus?.();
}
function setupClose(){
 $('setup').hidden=true;document.querySelector('.container').classList.remove('setup-in-progress');
 tab('manage',{focus:true});renderTvList();
}
function setupReset(){setupState.step=0;setupState.host='';setupState.name='';setupState.registered=false;setupState.found=[];setupShow();}
function setupRender(){
 const steps=[
  ['Welcome to OSphere','A simpler way to understand and manage your LG webOS TV.'],
  ['Find your TV','Search your home network or add your TV by its IP address.'],
  ['Name your TV','Give your TV a name that makes sense in your home.'],
  ['Connect and scan','Approve pairing on your TV if prompted. OSphere will read its model, software, and installed app list.']
 ];
 const [heading,description]=steps[setupState.step];$('setup-step-count').textContent=`Step ${setupState.step+1} of 4`;
 $('setup-heading').textContent=heading;$('setup-description').textContent=description;
 $('setup-back').hidden=setupState.step===0;$('setup-skip').textContent=setupState.step===3?'Finish later':"I'll do this later";$('setup-skip').onclick=setupClose;
 $('setup-next').textContent=['Find my TV','Continue','Save TV','Scan TV'][setupState.step];
 $('setup-next').onclick=setupNext;
 const body=$('setup-body');body.replaceChildren();
 if(setupState.step===0){
  const hero=make('div',undefined,'welcome-hero');
  const graphic=make('div',undefined,'welcome-graphic');graphic.setAttribute('aria-hidden','true');graphic.innerHTML='<svg viewBox="0 0 280 125" xmlns="http://www.w3.org/2000/svg"><rect x="12" y="13" width="115" height="74" rx="10" fill="#183D4A" stroke="#68DBC9" stroke-width="3"/><rect x="23" y="25" width="93" height="49" rx="4" fill="#204B5C"/><circle cx="70" cy="50" r="16" fill="#55CBB9" opacity=".5"/><path d="M57 98h25m-12-11v11" stroke="#80E0D2" stroke-width="4" stroke-linecap="round"/><path d="M165 39c14-16 38-16 52 0m-42 11c9-9 23-9 32 0m-22 11c3-3 8-3 11 0" fill="none" stroke="#80E0D2" stroke-width="5" stroke-linecap="round"/><rect x="225" y="25" width="43" height="72" rx="10" fill="#183D4A" stroke="#68DBC9" stroke-width="3"/><path d="M238 60l8 8 12-17" fill="none" stroke="#80E0D2" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></svg>';hero.append(graphic,make('h2','One dashboard for your LG TVs'),make('p','Find TVs, review apps, check connections, and follow safer privacy recommendations — all in one place.'));body.append(hero);
  const features=make('div',undefined,'welcome-features');for(const [symbol,title,detail] of [['⌁','Discover','Find LG TVs on your home network'],['▦','Review','See software and installed apps'],['◇','Optimize','Follow guided, reversible checks']]){const card=make('div',undefined,'welcome-feature');card.append(make('span',symbol,'welcome-icon'),make('strong',title),make('small',detail));features.append(card);}body.append(features);
  body.append(make('p','Designed for compatible LG webOS models including C9, CX, C1, G4 and others. Available features vary by model and firmware.','model-support'));
  setupFeedback('Getting started is read-only. No apps are removed and no settings are changed.');
 }else if(setupState.step===1){
  const button=make('button','Search again','button');button.onclick=setupDiscover;body.append(button);
  const options=make('div');options.id='setup-found';body.append(options);
  const label=make('label','Or add your TV by IP address');const input=make('input');input.type='text';input.placeholder='e.g. 192.168.4.80';input.value=setupState.host;input.id='setup-ip';input.oninput=()=>{setupState.host=input.value.trim();};label.append(input);body.append(label);
  const guide=make('details',undefined,'ip-guide');guide.id='ip-help';const summary=make('summary','Where do I find my TV’s IP address?');guide.append(summary);
  const selectLabel=make('label','Choose your TV generation');const gen=make('select');gen.id='ip-generation';for(const [value,text] of [['legacy','C9 / CX (2019–2020)'],['modern','C1 / newer OLED (2021+)'],['other','Other LG webOS TV']]){const o=make('option',text);o.value=value;gen.append(o);}selectLabel.append(gen);guide.append(selectLabel);
  const directions=make('ol');directions.id='ip-instructions';guide.append(directions);
  const hint=make('p','Look for four numbers separated by dots, such as 192.168.1.42. This example is not your TV’s actual address.','muted');guide.append(hint);
  gen.onchange=()=>{directions.replaceChildren();const steps=gen.value==='legacy'?['Press Settings (gear) on your LG remote and open All Settings.','Open Connection or Network.','Select Wi-Fi Connection or Wired Connection (Ethernet).','Open Advanced Wi-Fi Settings / connection details if shown, then find IP Address.']:gen.value==='modern'?['Press Settings (gear) → All Settings.','Open General → Network, or Connection → Network on some versions.','Choose your active Wi-Fi or wired connection.','Find IP Address in connection details / advanced settings.']:['Press Settings → All Settings.','Look for Network or Connection, sometimes under General.','Open the active Wi-Fi or wired connection.','Find IP Address / IPv4 in the connection details.'];for(const s of steps)directions.append(make('li',s));};gen.onchange();body.append(guide);
  if(setupState.found.length)setupRenderCandidates();
  setupFeedback('Select a discovered TV or enter its address. Some TVs do not respond to automatic discovery.');
 }else if(setupState.step===2){
  const ip=make('p','TV address: '+setupState.host,'muted');body.append(ip);
  const label=make('label','What would you like to call this TV?');const input=make('input');input.type='text';input.maxLength=48;input.value=setupState.name||'Living Room LG TV';input.id='setup-name';input.oninput=()=>{setupState.name=input.value;};label.append(input);body.append(label);
  setupFeedback('This adds a TV to your dashboard. It does not connect or change the television yet.');
 }else{
  const info=make('p',`Ready to scan ${setupState.name} (${setupState.host}). Keep the TV on and accept any pairing prompt using its remote.`);body.append(info);
  setupFeedback('A successful scan verifies that this TV can respond to the app. Network reachability alone does not prove pairing.');
 }
}
function setupRenderCandidates(){
 const list=$('setup-found');if(!list)return;list.replaceChildren();
 for(const candidate of setupState.found){const row=make('div',undefined,'history-row');row.append(make('span',`LG TV candidate · ${candidate.host}`));
  const button=make('button',setupState.host===candidate.host?'Chosen':'Choose this TV','button');button.onclick=()=>{setupState.host=candidate.host;$('setup-ip').value=candidate.host;setupRenderCandidates();};row.append(button);list.append(row);}
}
async function setupDiscover(){
 const next=$('setup-next');next.disabled=true;setupFeedback('Searching your local network. This may take a few seconds…','waiting');
 try{const result=await post('/api/discover');setupState.found=result.devices||[];setupRenderCandidates();setupFeedback(result.devices.length?`Found ${result.devices.length} possible LG TV(s). Choose your TV, then continue.`:'No LG TVs found automatically. Enter the IP address from the TV network settings below.');}
 catch(e){setupFeedback('Automatic discovery failed. You can still enter the TV IP address manually. '+e.message,'offline');}
 finally{next.disabled=false;}
}
async function setupNext(){
 const button=$('setup-next');button.disabled=true;
 try{
  if(setupState.step===0){setupState.step=1;setupRender();await setupDiscover();return;}
  if(setupState.step===1){if(!validHost(setupState.host))throw Error('Choose a TV from the list or enter its IP address. Select the help tip if you need directions.');setupState.step=2;setupRender();return;}
  if(setupState.step===2){setupState.name=($('setup-name').value||'').trim();if(!setupState.name||setupState.name.length>48)throw Error('Please enter a name for this TV.');
   const existing=registeredTvs.find(t=>t.host===setupState.host);
   if(!existing)await post('/api/tvs',{name:setupState.name,host:setupState.host});
   else setupState.name=existing.name;
   setupState.registered=true;await syncRegisteredTvs(setupState.host);setupState.step=3;setupRender();return;
  }
  setupFeedback('Connecting… Check your TV for a pairing prompt and approve it. The scan may take up to a minute.','waiting');
  const result=await post('/api/audit',{host:setupState.host});await syncRegisteredTvs(setupState.host);
  setupFeedback(`Connected! Read ${result.summary.apps.length} visible apps from ${result.summary.model}.`,'online');
  $('setup-next').textContent='Install OSphere Home';$('setup-next').onclick=()=>{setupClose();tab('setup-wizard',{focus:true});};$('setup-back').hidden=true;
  $('setup-skip').textContent='Add another TV';$('setup-skip').onclick=setupReset;
 }catch(e){setupFeedback(`Couldn't complete this step: ${e.message}. Check your TV and try again. Your saved data is safe.`,'offline');}
 finally{button.disabled=false;}
}
function initSetup(){
 $('setup-next').onclick=setupNext;
 $('setup-back').onclick=()=>{setupState.step=Math.max(0,setupState.step-1);setupRender();};
 $('setup-skip').onclick=setupClose;
 $('start-setup').onclick=setupReset;
 $('add-another-tv').onclick=setupReset;
}

let hubPackage=null,hubToolsChecked=false,openAppHub;
function initAppHub(){
 const output=$('hub-output');
 const tell=(text,kind='')=>{const e=$('hub-package');e.className='connection-status '+kind;e.textContent=text;};
 async function refreshTools({manual=false}={}){
  const checkButton=$('hub-check-tools');
  const status=$('hub-tools');
  if(manual){checkButton.disabled=true;checkButton.textContent='Checking…';status.textContent='Checking LG developer tools on the computer running OSphere…';$('hub-tools-title').textContent='Checking LG tools';}
  try{
   const r=await api('/api/app-hub');
   const installed=Object.entries(r.tools).filter(([,ok])=>ok).map(([name])=>name);
   const missing=Object.entries(r.tools).filter(([,ok])=>!ok).map(([name])=>name);
   $('hub-tools-title').textContent=missing.length?'LG tools need attention':'LG developer tools found';
   status.textContent=`Checked ${new Date().toLocaleTimeString()}: ${installed.length} of ${Object.keys(r.tools).length} commands available. ${missing.length?'Missing: '+missing.join(', ')+'. Install the LG CLI using Step 2.':'All required commands found. Next: test developer pairing in Step 3.'}`;
   $('hub-devices').textContent=r.devices||'No developer devices listed yet. Follow Step 3 to add one.';
  }catch(e){$('hub-tools-title').textContent='Could not check developer tools';status.textContent=`Check failed at ${new Date().toLocaleTimeString()}: ${e.message}. Confirm OSphere is running and try again.`;}
  finally{checkButton.disabled=false;checkButton.textContent='Check LG tools';}
  try{
   await refreshInstallTarget();
   syncDeveloperSetupSelection();
   updateSetupCommands();
  }catch(e){status.textContent+=' Could not load TVs: '+e.message;}
 }
 function updateSetupCommands(){
  const alias=$('hub-setup-alias').value.trim();const safe=/^[a-zA-Z0-9_-]{1,40}$/.test(alias);showAliasInfo();
  const name=safe?alias:'YOUR_TV_NAME';
  $('hub-key-command').textContent=`ares-novacom --device ${name} --getkey`;
  $('hub-test-command').textContent=`ares-device --system-info --device ${name}`;
  const host=$('hub-setup-tv').value;
  $('hub-selected-host').textContent=host?`Selected TV IP: ${host} — enter this as Device IP in ares-setup-device. Use port 9922 and SSH user prisoner.`:'Choose a registered TV using Current TV above.';
  $('hub-walk-alias').textContent=name;
  $('hub-walk-host').textContent=host||'Choose a TV in the header';
  $('hub-list-example').textContent=`${name}  prisoner@${host||'YOUR_TV_IP'}:9922  ssh  tv`;
  $('hub-copy-key').disabled=!safe;$('hub-copy-test').disabled=!safe;
 }
 // Platform instructions are purely informational: OSphere never executes these commands.
 const macButton=$('guide-mac'),windowsButton=$('guide-windows');
 function setGuidePlatform(platform){
  const isMac=platform==='mac';
  macButton.classList.toggle('active',isMac);windowsButton.classList.toggle('active',!isMac);
  macButton.setAttribute('aria-pressed',String(isMac));windowsButton.setAttribute('aria-pressed',String(!isMac));
  $('guide-open-terminal').innerHTML=isMac?'On your Mac: open <b>Terminal</b> using Spotlight (⌘ + Space), type Terminal, and press Return.':'On Windows: open <b>PowerShell</b> from the Start menu. You can use the same npm commands.';
  $('guide-eacces').hidden=!isMac;
 }
 macButton.onclick=()=>setGuidePlatform('mac');windowsButton.onclick=()=>setGuidePlatform('windows');
 setGuidePlatform('mac');
 $('hub-setup-alias').oninput=()=>{const tv=getActiveTv();if(tv)setupAliasDraftByTv.set(tv.id,$('hub-setup-alias').value);showAliasInfo();updateSetupCommands();};
 $('hub-reset-alias').onclick=()=>{const tv=getActiveTv();if(!tv)return;setupAliasDraftByTv.delete(tv.id);$('hub-setup-alias').value=suggestedConnectionName(tv);showAliasInfo();updateSetupCommands();};
 $('hub-setup-tv').onchange=updateSetupCommands;
 async function copySetup(text){try{await navigator.clipboard.writeText(text);$('hub-guide-feedback').textContent='Command copied. Paste it into your computer’s Terminal or PowerShell.';}catch{$('hub-guide-feedback').textContent='Copy was blocked. Select the command text and copy it manually.';}}
 document.querySelectorAll('.copy-guide').forEach(b=>b.onclick=()=>copySetup(b.dataset.copy));
 $('hub-copy-key').onclick=()=>copySetup($('hub-key-command').textContent);
 $('hub-copy-test').onclick=()=>copySetup($('hub-test-command').textContent);
 $('hub-check-tools').onclick=()=>refreshTools({manual:true});
 $('hub-test-pairing').onclick=async()=>{
  const alias=$('hub-setup-alias').value.trim(),host=$('hub-setup-tv').value;const b=$('hub-test-pairing'),result=$('hub-pairing-result');
  if(!/^[a-zA-Z0-9_-]{1,40}$/.test(alias)||!host){result.textContent='Choose a Current TV in the header and enter its LG developer connection name, then try again.';return;}
  b.disabled=true;b.textContent='Testing connection…';result.textContent='Requesting read-only system information from your TV. This may take several seconds…';
  try{const r=await post('/api/app-hub/test-pairing',{host,alias});result.textContent=`Connected at ${new Date().toLocaleTimeString()}! LG CLI responded successfully. ${r.detail}`;}
  catch(e){result.textContent=`Pairing check failed: ${e.message}. Confirm Key Server is ON, the developer key was retrieved, and your device name/IP match.`;}
  finally{b.disabled=false;b.textContent='Test developer connection';}
 };
 $('hub-inspect').onclick=async()=>{
  const file=$('hub-file').files?.[0];hubPackage=null;$('hub-install-area').hidden=true;output.hidden=true;
  if(!file){tell('Choose a webOS .ipk file first.','offline');return;}
  if(!/\.ipk$/i.test(file.name)||file.size>32*1024*1024){tell('Choose an .ipk file smaller than 32 MB.','offline');return;}
  try{$('hub-inspect').disabled=true;tell('Checking package…','waiting');const buffer=await file.arrayBuffer();
   const r=await api('/api/ipk/inspect',{method:'POST',headers:{'content-type':'application/octet-stream','x-file-name':file.name},body:buffer});hubPackage=r.package;
   tell(`Ready to review: ${hubPackage.appId} · version ${hubPackage.version} · ${Math.round(hubPackage.size/1024)} KB. ${hubPackage.hasInstallScripts?'Install scripts detected; installation is blocked.':'Structure looks valid, but trust and compatibility are not guaranteed.'}`);
   $('hub-install-area').hidden=!!hubPackage.hasInstallScripts;$('hub-consent').checked=false;updateHubInstall();await refreshTools();
  }catch(e){tell('Package check failed: '+e.message,'offline');}finally{$('hub-inspect').disabled=false;}
 };
 function updateHubInstall(){$('hub-install').disabled=!(hubPackage&&!hubPackage.hasInstallScripts&&getActiveTv()&&$('hub-target-status').dataset.ready==='true'&&$('hub-consent').checked);}
 $('hub-consent').onchange=updateHubInstall;$('hub-manage-target').onclick=()=>tab('manage');$('hub-refresh-target').onclick=refreshInstallTarget;
 $('hub-install').onclick=async()=>{
  if(!hubPackage)return;const tv=getActiveTv();if(!tv)return;const alias=$('hub-target-alias').textContent;
  if(!window.confirm(`Install ${hubPackage.appId} v${hubPackage.version} on ${tv.name} (${tv.host}) using verified connection "${alias}"?`))return;
  try{$('hub-install').disabled=true;output.hidden=false;output.textContent='Installing via LG Developer Mode…';
   const result=await post('/api/ipk/install',{sha256:hubPackage.sha256,tvId:tv.id,confirm:`INSTALL:${hubPackage.appId}:${tv.id}`});output.textContent=JSON.stringify(result,null,2);message('Installation command completed. Check your TV app list.');
  }catch(e){output.textContent='Install failed: '+e.message;message('Install failed: '+e.message);}finally{updateHubInstall();}
 };
 openAppHub=()=>{
  updateSetupCommands();
  if(hubToolsChecked)return refreshInstallTarget();
  hubToolsChecked=true;
  return refreshTools();
 };
}
async function init(){
 initSetup();
 initAppHub();
 $('launcher-developer-check').onclick=()=>checkDeveloperConnection(false);
 $('launcher-developer-pair').onsubmit=event=>{
  event.preventDefault();
  checkDeveloperConnection(true);
 };
 $('launcher-root-status').onchange=()=>{
  localStorage.setItem(launcherConnectionKey,$('launcher-root-status').value);
  $('consent').checked=false;
  $('installlog').hidden=true;
  showInstallVersion('Check the version on the selected TV.');
  $('launcher-ssh-enabled').checked=false;
  resetHomebrewSshCheck();
  resetDeveloperCheck();
  updateInstall();
 };
 $('launcher-ssh-enabled').onchange=()=>{
  resetHomebrewSshCheck();
  updateInstall();
 };
 $('launcher-ssh-check').onclick=checkLauncherSsh;
 $('active-tv').onchange=async()=>{
  $('hub-consent').checked=false;
  $('hub-install').disabled=true;
  $('consent').checked=false;
  built=null;
  try{await setActiveTv($('active-tv').value);}catch(e){message(e.message);}
  updateInstall();
 };
 $('backup-export').onclick=async()=>{try{const result=await api('/api/backup');const blob=new Blob([JSON.stringify(result,null,2)],{type:'application/json'});const url=URL.createObjectURL(blob);const link=document.createElement('a');link.href=url;link.download='osphere-backup.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);$('backup-status').textContent='Backup downloaded. Keep it private. TV pairing credentials are not included.';}catch(e){$('backup-status').textContent='Backup failed: '+e.message;}};
 $('backup-file').onchange=async()=>{const file=$('backup-file').files[0];if(!file)return;if(file.size>4000000){$('backup-status').textContent='Backup too large (maximum 4 MB).';return;}
  if(!window.confirm('Import TV names, saved scan summaries, and optimization notes? Existing records will be kept.'))return;
  try{const data=JSON.parse(await file.text());const result=await post('/api/backup',data);$('backup-status').textContent=`Imported ${result.added} TV(s) and ${result.imported} report(s). Check pairing before running a new audit.`;await syncRegisteredTvs();}
  catch(e){$('backup-status').textContent='Import failed: '+e.message;}finally{$('backup-file').value='';}
 };
 initOptimization();
 initCommandCenter();
 $('discover').onclick=async()=>{const btn=$('discover');btn.disabled=true;$('discovery-status').className='connection-status waiting';$('discovery-status').textContent='Listening for LG TVs on your network…';$('discovered-tvs').replaceChildren();
  try{const result=await post('/api/discover');await renderDiscovery(result.devices);$('discovery-status').textContent=`Found ${result.devices.length} LG webOS candidate(s). Scan complete at ${new Date(result.checkedAt).toLocaleTimeString()}.`; $('discovery-status').className='connection-status '+(result.devices.length?'online':'');}
  catch(e){$('discovery-status').textContent='Discovery failed: '+e.message;$('discovery-status').className='connection-status offline';}
  finally{btn.disabled=false;}
 };
 $('addtv').onclick=async()=>{try{const host=$('newtvhost').value.trim(),name=$('newtvname').value.trim();if(!validHost(host))throw Error('Enter a private IPv4 address');await post('/api/tvs',{name,host});$('newtvhost').value='';$('newtvname').value='';await syncRegisteredTvs(host);message('TV saved. Choose Check connection or Run audit.');}catch(e){message('Unable to add TV: '+e.message);}};
 document.querySelectorAll('[data-tab],[data-go]').forEach(button=>button.onclick=()=>{
  $('setup').hidden=true;
  document.querySelector('.container').classList.remove('setup-in-progress');
  tab(button.dataset.tab||button.dataset.go,{focus:true});
 });
 $('report').onchange=load;
 $('checkstatus').onclick=async()=>{
  const host=$('tvhost').value.trim();if(!validHost(host)){showConnection('Enter a valid private IPv4 address (e.g. 192.168.4.80).','offline');return;}
  $('checkstatus').disabled=true;showHomeConnection('waiting','Checking connection…','Testing the TV on your local network.');
  try{const r=await api('/api/status?host='+encodeURIComponent(host));if(r.reachable)showHomeConnection('reachable','TV reachable','The TV responded on the network. Pairing has not been checked. Run Scan TV to verify access.',r.checkedAt);else showHomeConnection('offline','TV not reachable','Check that the TV is on, connected to Wi-Fi or Ethernet, and using the saved IP address.',r.checkedAt);}
  catch(e){showHomeConnection('offline','Connection check failed',e.message);}
  finally{$('checkstatus').disabled=false;}
 };
 $('refreshaudit').onclick=async()=>{
  const host=$('tvhost').value.trim();if(!validHost(host)){showConnection('Enter a valid private IPv4 address before scanning.','offline');return;}
  if(!window.confirm(`Run a new read-only audit of TV ${host}? Approve the pairing prompt on the TV if it appears. No apps will be deleted.`))return;
  $('refreshaudit').disabled=true;showHomeConnection('waiting','Scanning your TV…','Approve a pairing request on the TV if one appears.');
  try{const r=await post('/api/audit',{host});await syncRegisteredTvs(host);showHomeConnection('connected','TV connected and scanned','Successfully read '+r.summary.apps.length+' installed apps. This confirms access during the scan, not continuous connectivity.',new Date().toISOString());message('Audit complete — '+r.summary.apps.length+' visible apps. Nothing changed on the TV.');}
  catch(e){showHomeConnection('offline','TV scan failed',e.message);message('Previous saved audit remains available.');}
  finally{$('refreshaudit').disabled=false;}
 };
 $('search').oninput=renderApps;$('clear').onclick=()=>{selected.clear();renderApps();};$('plan').onclick=async()=>{try{const res=await post('/api/plan',{report:$('report').value,ids:[...selected]});$('output').hidden=false;$('output').textContent=JSON.stringify(res.plan,null,2);message('Saved '+res.filename+'; no changes made to TV');}catch(e){message(e.message);}};

 $('build').onclick=async()=>{
  try{await buildCurrentLauncher();}
  catch(e){message('Build failed: '+e.message);}
 };
 $('consent').onchange=updateInstall;
 $('installbtn').onclick=installReviewedLauncher;
 $('launcher-check-installed').onclick=checkInstalledLauncher;
 await syncRegisteredTvs();
 // The included sample report is not an enrolled TV. Registration is authoritative.
 if(!registeredTvs.length)setupShow();
}
let installInfoLoading;
function loadInstallInfo(){
 if(installInfoLoading)return installInfoLoading;
 installInfoLoading=api('/api/capabilities').then(capability=>{
  cli=!!capability.tools['ares-package'];
  if(!built)$('capability').textContent=`Package tool: ${cli?'Available':'Not installed'} · IPK: ${capability.package||'not built'}`;
  updateInstall();
 }).catch(error=>{
  installInfoLoading=null;
  $('capability').textContent=error.message;
  throw error;
 });
 return installInfoLoading;
}
function launcherProfileSummary(build){
 return build.profilesEnabled?'Profiles are enabled in this build.':'Profiles are off in this build.';
}
function reviewedBuild(tv){
 return built&&tv?.id===built.tvId&&window.OSphereHomeStudio?.canUseBuild(tv.id,built.layoutRevision)?built:null;
}
async function buildCurrentLauncher(){
 if(buildBusy||installBusy)throw Error('Wait for the current launcher operation to finish.');
 const tv=getActiveTv();
 if(!tv)throw Error('Choose a TV first.');
 built=null;buildBusy=true;$('consent').checked=false;updateInstall();
 $('buildlog').hidden=true;
 $('profile-build-feedback').textContent='';
 message('Preparing the current TV design…');
 try{
  const revision=await window.OSphereHomeStudio.prepareBuild(tv.id);
  const result=await post('/api/build-launcher',{tvId:tv.id,layoutRevision:revision});
  if(result.tvId!==tv.id||getActiveTv()?.id!==tv.id||!window.OSphereHomeStudio.canUseBuild(tv.id,result.layoutRevision)){
   throw Error('The selected TV or design changed while building. Build it again before installing.');
  }
  built=result;
  $('buildlog').hidden=false;
  const appList=result.inventoryCount===null?'Scan this TV to include its installed apps.':result.inventoryCount+' apps included from the latest scan.';
  $('buildlog').textContent='Created '+result.package+'\n'+launcherProfileSummary(result)+'\n'+appList+'\n'+
   (result.liveHomeChooserApps?'Home Chooser live app list is enabled. Open Home Chooser before installing.\n':'')+
   'Verified Home category in the IPK.\n'+result.log;
  $('capability').textContent='Package created for '+result.tv+'. '+launcherProfileSummary(result);
  message('OSphere Home build ready. '+launcherProfileSummary(result));
  return result;
 }finally{
  buildBusy=false;
  updateInstall();
 }
}
async function installReviewedLauncher(){
 const tv=getActiveTv(),build=reviewedBuild(tv);
 if(!build||buildBusy||installBusy||$('launcher-root-status').value!=='developer'||!$('consent').checked){
  message('Build the current TV design before installing.');updateInstall();return;
 }
 if(!window.confirm('Install OSphere Home on '+tv.name+'? '+launcherProfileSummary(build)))return;
 const key=launcherConnectionKey;
 installBusy=true;updateInstall();message('Installing…');
 showInstallVersion('Installing the package and checking the version on '+tv.name+'…','waiting');
 try{
  const result=await post('/api/install-launcher',{tvId:tv.id,buildId:build.buildId,confirm:'INSTALL_OLED_LAUNCHER:'+tv.id});
  if(key!==launcherConnectionKey)return;
  $('installlog').hidden=false;
  $('installlog').textContent=result.output;
  showTvVerification(result.verification);
  message('LG Developer Mode completed the installation command for '+result.tv+'.');
 }catch(e){
  if(key!==launcherConnectionKey)return;
  $('installlog').hidden=false;
  $('installlog').textContent='Installation failed. '+e.message;
  showInstallVersion('Installation could not be confirmed. Check the installation log.','offline');
  message('Installation failed: '+e.message);
 }finally{
  installBusy=false;updateInstall();
 }
}
function showInstallVersion(text,state=''){
 const status=$('launcher-version-result');
 status.className='connection-status '+state;
 status.textContent=text;
}
function showTvVerification({tv,state,version,expectedVersion}){
 const messages={
  verified:'Verified OSphere Home '+version+' on '+tv+'. Open it from LG Home and check that your design loads.',
  different:tv+' reports OSphere Home '+version+'. The current package is '+expectedVersion+'.',
  unreported:tv+' lists OSphere Home. Open it on the TV and press 0 three times to check its version.',
  absent:'OSphere Home did not appear in the developer app list on '+tv+'. Check LG Home or retry installation.',
  unavailable:'Could not read the app list on '+tv+'. Keep the TV awake and retry, or check the version on the TV.'
 };
 showInstallVersion(messages[state],state==='verified'?'online':'offline');
}
async function checkInstalledLauncher(){
 const tv=getActiveTv(),key=launcherConnectionKey;
 if(!tv||buildBusy||installBusy||$('launcher-root-status').value!=='developer')return;
 installBusy=true;updateInstall();
 showInstallVersion('Reading the app list on '+tv.name+'…','waiting');
 try{
  const result=await post('/api/launcher/check-installed',{tvId:tv.id});
  if(key===launcherConnectionKey)showTvVerification(result);
 }catch(error){
  if(key===launcherConnectionKey)showInstallVersion(error.message,'offline');
 }finally{
  installBusy=false;updateInstall();
 }
}
function resetHomebrewSshCheck(){
 homebrewSshCheck=null;
 $('launcher-ssh-result').textContent='';
}
async function checkLauncherSsh(){
 const tv=getActiveTv();
 if(!tv||$('launcher-root-status').value!=='rooted'||!$('launcher-ssh-enabled').checked||homebrewSshCheck)return;
 const check={};
 homebrewSshCheck=check;
 $('launcher-ssh-result').textContent='Checking port 22 on '+tv.name+'…';
 updateInstall();
 try{
  const result=await post('/api/homebrew/check-ssh',{tvId:tv.id});
  if(homebrewSshCheck!==check)return;
  $('launcher-ssh-result').textContent=result.reachable
   ?'Port 22 responded. Dev Manager will verify your SSH credentials.'
   :'Port 22 did not respond. Keep the TV awake, check its IP address in My TVs, and confirm SSH Server is enabled in Homebrew Channel.';
 }catch(e){
  if(homebrewSshCheck===check)$('launcher-ssh-result').textContent='SSH check failed. '+e.message;
 }finally{
  if(homebrewSshCheck===check){
   homebrewSshCheck=null;
   updateInstall();
  }
 }
}
function resetDeveloperCheck(){
 developerCheck=null;
 const result=$('launcher-developer-result');
 result.className='connection-status';
 result.textContent='Test a paired TV before installing.';
 $('launcher-key-phrase').value='';
 $('launcher-pairing').open=false;
}
async function checkDeveloperConnection(pair){
 const tv=getActiveTv();
 if(!tv||developerCheck||$('launcher-root-status').value!=='developer')return;
 const request={};
 developerCheck=request;
 const field=$('launcher-key-phrase'),result=$('launcher-developer-result');
 const payload={tvId:tv.id};
 if(pair){payload.passphrase=field.value;field.value='';}
 result.className='connection-status waiting';
 result.textContent=pair?'Requesting the developer key…':'Checking the saved Developer Mode connection…';
 updateInstall();
 try{
  const response=await post('/api/launcher/'+(pair?'pair-developer':'check-developer'),payload);
  if(developerCheck!==request)return;
  const connected=response.paired||response.stage==='connected';
  result.className='connection-status '+(connected?'online':'offline');
  result.textContent=response.detail;
  if(connected&&pair)$('launcher-pairing').open=false;
 }catch(error){
  if(developerCheck!==request)return;
  result.className='connection-status offline';
  result.textContent=error.message;
 }finally{
  if(developerCheck===request){developerCheck=null;updateInstall();}
 }
}
function updateInstall(){
 const tv=getActiveTv(),build=reviewedBuild(tv),busy=buildBusy||installBusy;
 const rootStatus=$('launcher-root-status');
 const key=tv?'osphere.launcherConnection.'+tv.id+'.'+tv.host:'';
 if(launcherConnectionKey!==key){
  launcherConnectionKey=key;
  rootStatus.value=key&&localStorage.getItem(key)==='rooted'?'rooted':'developer';
  $('launcher-ssh-enabled').checked=false;
  $('consent').checked=false;
  $('installlog').hidden=true;
  showInstallVersion('Check the version on the selected TV.');
  resetHomebrewSshCheck();
  resetDeveloperCheck();
 }
 const rooted=!!tv&&rootStatus.value==='rooted';
 const developer=!!tv&&rootStatus.value==='developer';
 rootStatus.disabled=!tv||installBusy;
 $('launcher-rooted').hidden=!rooted;
 $('launcher-homebrew-install').hidden=!rooted;
 $('launcher-no-target').hidden=!!tv;
 $('launcher-developer-connection').hidden=!developer;
 $('launcher-developer-check').disabled=!!developerCheck||busy;
 $('launcher-pair-button').disabled=!!developerCheck||busy;
 $('homebrew-readiness').hidden=!rooted;
 $('launcher-developer').hidden=!developer;
 $('launcher-developer-setup').hidden=rooted;
 $('launcher-ssh-check').disabled=!(rooted&&$('launcher-ssh-enabled').checked&&!homebrewSshCheck);
 $('installbtn').disabled=!(developer&&build&&!busy&&$('consent').checked);
 $('launcher-check-installed').disabled=!developer||busy;
 const download=$('launcher-download');
 download.hidden=!build||busy;
 if(download.hidden)download.removeAttribute('href');
 else download.href='/api/build-launcher/download?'+new URLSearchParams({tvId:tv.id,buildId:build.buildId});
 $('build').disabled=!tv||!cli||busy;
 $('design-build').disabled=busy;
 $('profile-build').disabled=busy;
 $('profile-reset-pin').disabled=busy;
 $('launcher-target-status').textContent=tv?
  'Current TV is '+tv.name+' ('+tv.host+'). '+(build?launcherProfileSummary(build):'Build this TV’s current design to review it before installation.'):
  'Add a TV in My TVs first.';
 syncHomebrewReadiness();
}
initTaskControls();
init().catch(e=>message(e.message));
