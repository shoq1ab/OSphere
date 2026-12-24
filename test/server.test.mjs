import {readFile} from 'node:fs/promises';
import test from 'node:test';
import assert from 'node:assert/strict';
import {summarizeReport} from '../server.mjs';
test('first-run wizard is present and backup rejects invalid data',async()=>{
 const {server}=await import('../server.mjs');
 await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
 try{
  const base=`http://127.0.0.1:${server.address().port}`;
  const html=await (await fetch(base)).text();
  for(const id of ['setup','setup-next','setup-back','start-setup','backup-export','backup-file'])assert.match(html,new RegExp(`id="${id}"`));
  assert.match(html,/id="add-another-tv"/);
  assert.match(html,/<label for="report">Latest saved scan<\/label>/);
  assert.doesNotMatch(html,/Select a scanned TV/);
  const js=await (await fetch(base+'/app.js')).text();
  assert.match(js,/\$\('add-another-tv'\)\.onclick=setupReset/);
  assert.match(js,/tv\.name\+' — latest scan'/);
  const backup=await (await fetch(base+'/api/backup')).json();
  assert.equal(backup.format,'oled-optimizer-backup');assert.equal(backup.pairingKeysIncluded,false);
  assert.equal(JSON.stringify(backup).includes('.pair-'),false);
  const bad=await fetch(base+'/api/backup',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({...backup,devices:[{id:'x',name:'Fake',host:'8.8.8.8'}]})});
  assert.equal(bad.status,400);
 }finally{await new Promise(ok=>server.close(ok));}
});
test('does not expose device identifier / icon URLs',()=>{
const result=summarizeReport({host:'192.168.4.80',results:{system:{modelName:'CX'},firmware:{product_name:'webOSTV 5.0',device_id:'PRIVATE'},apps:{launchPoints:[{id:'a',title:'A',removable:true,systemApp:false,icon:'private'},{id:'b',title:'B',removable:false,systemApp:true}]}}});
assert.equal(result.apps.length,2);assert.equal(result.apps[1].removable,false);assert.equal(JSON.stringify(result).includes('PRIVATE'),false);assert.equal(JSON.stringify(result).includes('private'),false);
});
test('cannot install launcher without explicit consent or valid alias',async()=>{
 const {server}=await import('../server.mjs');
 await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
 try{
 const address=`http://127.0.0.1:${server.address().port}`;
 for(const payload of [{alias:'bad; rm -rf /',confirm:'INSTALL_OLED_LAUNCHER'},{alias:'myTV'},{alias:'../myTV',confirm:'INSTALL_OLED_LAUNCHER'}]){
 const r=await fetch(address+'/api/install-launcher',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(payload)});
 assert.equal(r.status,400);
 }
 }finally{await new Promise(ok=>server.close(ok));}
});

test('serves stylesheet under strict CSP, without inline styles',async()=>{
 const {server}=await import('../server.mjs');
 await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
 try{
 const base=`http://127.0.0.1:${server.address().port}`;
 const home=await fetch(base+'/');
 const html=await home.text();
 assert.match(home.headers.get('content-security-policy'), /style-src 'self'/);
 assert.match(html, /href="\/styles\.css"/);
 assert.doesNotMatch(html, /<style>|style="/);
 const css=await fetch(base+'/styles.css');
 assert.equal(css.status,200);
 assert.match(css.headers.get('content-type'), /text\/css/);
 assert.match(await css.text(), /\.sidebar/);
 for(const [path,type] of [['/local-control.css','text/css'],['/local-control.js','text/javascript'],['/theme-art/modern-glass.jpg','image/jpeg']]){
  const asset=await fetch(base+path);
  assert.equal(asset.status,200,path);
  assert.ok(asset.headers.get('content-type').startsWith(type));
  await asset.arrayBuffer();
 }
 }finally{await new Promise(ok=>server.close(ok));}
});

test('live status and audit APIs reject public or malformed hosts', async()=>{
 const {server}=await import('../server.mjs');
 await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
 try{
  const base=`http://127.0.0.1:${server.address().port}`;
  for(const host of ['8.8.8.8','127.0.0.1','example.com','192.168.4.80;rm']) {
   const status=await fetch(base+'/api/status?host='+encodeURIComponent(host));
   assert.equal(status.status,400);
   const audit=await fetch(base+'/api/audit',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({host})});
   assert.equal(audit.status,400);
  }
  const home=await (await fetch(base+'/')).text();
  assert.match(home,/id="checkstatus"/);
  assert.match(home,/id="refreshaudit"/);
  assert.match(home,/id="tvhost"/);
 }finally{await new Promise(ok=>server.close(ok));}
});

test('private IPv4 validation is strict',async()=>{
 const {isPrivateIPv4}=await import('../tv-network.mjs');
 for(const host of ['10.2.3.4','172.16.9.8','172.31.1.1','192.168.4.80'])assert.equal(isPrivateIPv4(host),true);
 for(const host of ['192.169.1.1','172.32.1.2','0.0.0.0','127.0.0.1','1.2.3.4','192.168.4.999','10.1.1.2/24'])assert.equal(isPrivateIPv4(host),false);
});

test('Manage TVs: add, rename, list, remove; audit reports remain intact',async()=>{
 const {server}=await import('../server.mjs');
 await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
 const base=`http://127.0.0.1:${server.address().port}`;
 const host='10.249.248.247';
 const json={headers:{'content-type':'application/json'}};
 try {
  const bad=await fetch(base+'/api/tvs',{method:'POST',...json,body:JSON.stringify({name:'Bad',host:'8.8.8.8'})});assert.equal(bad.status,400);
  const add=await fetch(base+'/api/tvs',{method:'POST',...json,body:JSON.stringify({name:'Basement C9',host})});assert.equal(add.status,201);
  const {tv}=await add.json();assert.equal(tv.name,'Basement C9');
  const list=await (await fetch(base+'/api/tvs')).json();assert.ok(list.tvs.some(t=>t.id===tv.id));
  const preview=await fetch(base+'/tv-preview?tvId='+tv.id);
  assert.equal(preview.status,200);
  const previewHtml=await preview.text();
  for(const file of ['ui2.css','cinematic-fidelity.css','modern-shell.css','tv-safe.css']){
   assert.ok(previewHtml.includes('href="/tv-runtime/'+file+'?tvId='+tv.id+'"'),file);
  }
  const compatibilityCss=await fetch(base+'/tv-runtime/tv-safe.css?tvId='+tv.id);
  assert.equal(compatibilityCss.status,200);
  assert.match(compatibilityCss.headers.get('content-type'),/text\/css/);
  assert.match(await compatibilityCss.text(),/LG CX-compatible layout/);
  const duplicate=await fetch(base+'/api/tvs',{method:'POST',...json,body:JSON.stringify({name:'Duplicate',host})});assert.equal(duplicate.status,409);
  const rename=await fetch(base+'/api/tvs/'+tv.id,{method:'PATCH',...json,body:JSON.stringify({name:'Living Room C9'})});assert.equal(rename.status,200);assert.equal((await rename.json()).tv.name,'Living Room C9');
  const denied=await fetch(base+'/api/tvs/'+tv.id,{method:'DELETE',...json,body:JSON.stringify({})});assert.equal(denied.status,400);
  const remove=await fetch(base+'/api/tvs/'+tv.id,{method:'DELETE',...json,body:JSON.stringify({confirm:'REMOVE_FROM_DASHBOARD'})});assert.equal(remove.status,200);assert.equal((await remove.json()).reportsPreserved,true);
  const reports=await (await fetch(base+'/api/reports')).json();assert.ok(Array.isArray(reports.reports));assert.ok(reports.reports.every(x=>/^audit-[a-zA-Z0-9.-]+\.json$/.test(x)));
 }finally{await new Promise(ok=>server.close(ok));}
});

test('SSDP response parser accepts LG webOS and rejects unrelated or public sources', async()=>{
 const {parseSsdp}=await import('../discovery.mjs');
 const packet='HTTP/1.1 200 OK\r\nST: urn:lge-com:service:webos-second-screen:1\r\nUSN: uuid:example\r\nLOCATION: http://192.168.4.80:8080/device.xml\r\n\r\n';
 assert.equal(parseSsdp(packet,'192.168.4.80').host,'192.168.4.80');
 assert.equal(parseSsdp(packet,'8.8.8.8'),null);
 assert.equal(parseSsdp('HTTP/1.1 200 OK\r\nSERVER: generic-router\r\n\r\n','192.168.4.1'),null);
 assert.equal(parseSsdp('NOTIFY * HTTP/1.1\r\nST: webos\r\n\r\n','192.168.4.80'),null);
});
test('discovery endpoint is only POST and GUI has discovery controls',async()=>{
 const {server}=await import('../server.mjs');
 await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
 try{
  const base=`http://127.0.0.1:${server.address().port}`;
  const get=await fetch(base+'/api/discover');assert.equal(get.status,405);assert.equal(get.headers.get('allow'),'POST');
  const html=await (await fetch(base+'/')).text();assert.match(html,/id="discover"/);assert.match(html,/id="discovered-tvs"/);
  const js=await (await fetch(base+'/app.js')).text();assert.match(js,/post\('\/api\/discover'\)/);
 }finally{await new Promise(ok=>server.close(ok));}
});

test('opportunity review only suggests verified removable non-system optional apps',async()=>{
 const {reviewOpportunities,diffReports}=await import('../command-center.mjs');
 const scan={host:'192.168.4.80',firmware:'04.64.00',scannedAt:'2026-11-21',apps:[
  {id:'lgchannels.us',title:'LG Channels',removable:true,systemApp:false},
  {id:'epoxyaisports',title:'Sports',removable:false,systemApp:true},
  {id:'org.jellyfin.webos',title:'Jellyfin',removable:true,systemApp:false}
 ]};
 const review=reviewOpportunities(scan);assert.equal(review.count,1);assert.equal(review.candidates[0].id,'lgchannels.us');
 const second={...scan,scannedAt:'2026-11-22',firmware:'04.65.00',apps:scan.apps.filter(x=>x.id!=='lgchannels.us').concat({id:'a',title:'Moonfin'})};
 const diff=diffReports(scan,second);
 assert.deepEqual(diff.removed.map(a=>a.id),['lgchannels.us']);assert.deepEqual(diff.installed.map(a=>a.id),['a']);
 assert.equal(diff.firmwareChanged.to,'04.65.00');
 assert.throws(()=>diffReports(scan,{...second,host:'192.168.4.81'}));
});

test('Command Center lists registered TVs and history refuses non-private hosts',async()=>{
 const {server}=await import('../server.mjs');
 await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
 const base=`http://127.0.0.1:${server.address().port}`;
 try{
  const dashboard=await fetch(base+'/api/command-center');assert.equal(dashboard.status,200);
  assert.ok(Array.isArray((await dashboard.json()).devices));
  for(const host of ['8.8.8.8','localhost','127.0.0.1'])assert.equal((await fetch(base+'/api/audit-history?host='+host)).status,400);
  const html=await (await fetch(base+'/')).text();
  assert.match(html,/id="command-devices"/);assert.match(html,/id="audit-all"/);assert.match(html,/id="status-all"/);
  const js=await (await fetch(base+'/app.js')).text();assert.match(js,/function drawCommandCenter/);
  assert.equal((await fetch(base+'/api/audit-all',{method:'POST',headers:{'content-type':'application/json'},body:'{}'})).status,400);
 }finally{await new Promise(ok=>server.close(ok));}
});

test('optimization schema rejects unsupported IDs, statuses and oversized notes', async()=>{
 const {cleanOptimizationState,completionSummary}=await import('../optimization.mjs');
 assert.deepEqual(cleanOptimizationState({checkId:'live_plus',status:'verified',notes:'  Off  '}),{checkId:'live_plus',status:'verified',notes:'Off'});
 for(const bad of [{checkId:'firmware_flash',status:'verified',notes:''},{checkId:'live_plus',status:'removed',notes:''},{checkId:'live_plus',status:'verified',notes:'X'.repeat(1201)}]) assert.throws(()=>cleanOptimizationState(bad));
 assert.equal(completionSummary({live_plus:{status:'verified'},home_ads:{status:'needs_action'}}).reviewed,2);
});

test('optimization API isolates TVs and saves only manual checklist data',async()=>{
 const {server}=await import('../server.mjs');await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
 const base=`http://127.0.0.1:${server.address().port}`,headers={'content-type':'application/json'};
 const post=async(path,method,data)=>fetch(base+path,{method,headers,body:JSON.stringify(data)});
 let tvId;
 try{
  const added=await post('/api/tvs','POST',{name:'Optimization test TV',host:'10.249.248.246'});assert.equal(added.status,201);tvId=(await added.json()).tv.id;
  assert.equal((await fetch(base+'/api/optimization?tvId=missing')).status,404);
  assert.equal((await post('/api/optimization','PUT',{tvId,checkId:'live_plus',status:'verified',notes:'Original was on; switched off and checked TV playback'})).status,200);
  const data=await (await fetch(base+'/api/optimization?tvId='+tvId)).json();assert.equal(data.entries.live_plus.status,'verified');assert.equal(data.summary.verified,1);
  assert.equal((await post('/api/optimization','PUT',{tvId,checkId:'system_root',status:'verified',notes:''})).status,400);
  assert.equal((await post('/api/tvs/'+tvId,'DELETE',{confirm:'REMOVE_FROM_DASHBOARD'})).status,200);
 }finally{await new Promise(ok=>server.close(ok));}
});

test('OSphere welcome and generation-specific IP guidance are available without changing TV settings', async () => {
  const html = await readFile(new URL('../public/index.html', import.meta.url), 'utf8');
  const js = await readFile(new URL('../public/app.js', import.meta.url), 'utf8');
  const css = await readFile(new URL('../public/styles.css', import.meta.url), 'utf8');
  assert.match(html, /OSphere __VERSION__/);
  assert.match(html, /Add another TV/);
  assert.match(js, /Where do I find my TV’s IP address\?/);
  assert.match(js, /C9 \/ CX \(2019–2020\)/);
  assert.match(js, /C1 \/ newer OLED \(2021\+\)/);
  assert.match(js, /features vary by model and firmware/i);
  assert.match(css, /\.welcome-features/);
  assert.match(css, /\.ip-guide/);
});
