import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm,readFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {parseRemaining,extractSessionToken,sessionStatus,checkTvReadiness,askLgForSession,createSetupRoutes,loadSession,PORTS,LG_SESSION_CHECK} from '../setup-wizard.mjs';

const HOUR=3600000;
const TV={id:'11111111-2222-3333-4444-555555555555',name:'Living Room',host:'192.168.1.40'};
const openPorts=ports=>async(host,port)=>host===TV.host&&ports.includes(port);
const paired=async id=>{if(id!==TV.id)throw Error('Selected TV is not registered.');return {tv:TV,alias:'livingroom'};};
const unpaired=async()=>{throw Error('No verified developer connection for this TV. Register it using the setup guide; confirm its IP in My TVs.');};
const noCli=async()=>{throw Object.assign(Error('LG developer tools are unavailable. Follow App Hub setup first.'),{code:'DEVELOPER_TOOLS'});};
const okCommand=async()=>'{"modelName":"OLED55CX"}';

test('LG remaining-time strings and session tokens are parsed strictly',()=>{
 assert.equal(parseRemaining('999:58:40'),((999*60+58)*60+40)*1000);
 assert.equal(parseRemaining(' 0:00:01 '),1000);
 for(const bad of ['','abc','12:61:00','1:2','-1:00:00',null])assert.equal(parseRemaining(bad),null);
 assert.equal(extractSessionToken('[Info] Set target device : tv\nABCDEF0123456789abcdef==\n'),'ABCDEF0123456789abcdef==');
 assert.equal(extractSessionToken('cat: /var/luna/preferences/devmode_enabled: No such file or directory'),null);
 assert.equal(extractSessionToken(''),null);
});

test('session status warns before Developer Mode expires',()=>{
 const now=Date.parse('2026-12-21T12:00:00Z');
 const at=hours=>({expiresAt:new Date(now+hours*HOUR).toISOString(),source:'manual',recordedAt:new Date(now).toISOString()});
 assert.equal(sessionStatus(null,now).state,'unknown');
 assert.equal(sessionStatus({expiresAt:'nonsense'},now).state,'unknown');
 const ok=sessionStatus(at(900),now);assert.equal(ok.state,'ok');assert.equal(ok.hoursLeft,900);assert.match(ok.title,/37 days/);
 const soon=sessionStatus(at(40),now);assert.equal(soon.state,'soon');assert.match(soon.title,/2 days/);assert.ok(soon.steps.some(s=>/EXTEND/.test(s)));
 assert.equal(sessionStatus(at(71.9),now).state,'soon');
 assert.equal(sessionStatus(at(72),now).state,'ok');
 const urgent=sessionStatus(at(5),now);assert.equal(urgent.state,'urgent');assert.match(urgent.message,/5 hours/);
 assert.equal(sessionStatus(at(1),now).message.includes('1 hour left'),true);
 const expired=sessionStatus(at(-1),now);assert.equal(expired.state,'expired');assert.equal(expired.hoursLeft,0);
 assert.match(sessionStatus({...at(500),source:'lg'},now).message,/LG reported/);
});

test('readiness: TV off or wrong address',async()=>{
 const r=await checkTvReadiness(TV,{probe:openPorts([]),resolveTarget:unpaired,command:okCommand});
 assert.equal(r.next,'network');
 assert.equal(r.steps.network.help.code,'TV_UNREACHABLE');
 assert.equal(r.steps.devMode.state,'fail');
 assert.equal(r.steps.pairing.state,'skip');
 assert.equal(r.readyToInstall,false);
});

test('readiness: TV on but Developer Mode off',async()=>{
 const r=await checkTvReadiness(TV,{probe:openPorts([PORTS.ssap,PORTS.ssapSecure]),resolveTarget:unpaired,command:okCommand});
 assert.equal(r.steps.network.state,'ok');
 assert.equal(r.next,'devMode');
 assert.equal(r.steps.devMode.help.code,'DEV_MODE_OFF');
 assert.match(r.steps.devMode.detail,/isn’t answering/);
});

test('readiness: Developer Mode on, Key Server off, not paired',async()=>{
 const r=await checkTvReadiness(TV,{probe:openPorts([PORTS.ssap,PORTS.devMode]),resolveTarget:unpaired,command:okCommand});
 assert.equal(r.next,'keyServer');
 assert.equal(r.steps.keyServer.help.code,'KEY_SERVER_OFF');
 assert.equal(r.steps.connection.help.code,'NOT_PAIRED');
});

test('readiness: ready to pair, then paired',async()=>{
 const before=await checkTvReadiness(TV,{probe:openPorts([PORTS.devMode,PORTS.keyServer]),resolveTarget:unpaired,command:okCommand});
 assert.equal(before.steps.keyServer.state,'ok');
 assert.equal(before.next,'connection');
 const calls=[];
 const after=await checkTvReadiness(TV,{probe:openPorts([PORTS.devMode]),resolveTarget:paired,command:async(...args)=>{calls.push(args);return 'ok';}});
 assert.equal(after.steps.keyServer.state,'skip','Key Server only matters for pairing again');
 assert.equal(after.steps.pairing.state,'ok');
 assert.equal(after.next,null);
 assert.equal(after.readyToInstall,true);
 assert.deepEqual(calls[0].slice(0,2),['ares-device',['--system-info','--device','livingroom']]);
});

test('readiness: stale key and missing CLI are explained',async()=>{
 const stale=await checkTvReadiness(TV,{probe:openPorts([PORTS.devMode]),resolveTarget:paired,command:async()=>{throw Error('ares-device ERR! All configured authentication methods failed');}});
 assert.equal(stale.next,'pairing');
 assert.equal(stale.steps.pairing.help.code,'KEY_REJECTED');
 const cli=await checkTvReadiness(TV,{probe:openPorts([PORTS.devMode]),resolveTarget:noCli,command:okCommand});
 assert.equal(cli.steps.connection.help.code,'CLI_MISSING');
 await assert.rejects(checkTvReadiness({...TV,host:'8.8.8.8'},{probe:openPorts([]),resolveTarget:paired,command:okCommand}),/registered TV/);
});

test('asking LG sends the token only to LG and never returns it',async()=>{
 const token='Zm9vYmFyYmF6cXV4MTIzNDU2Nzg5';
 const urls=[];
 const result=await askLgForSession('livingroom',{
  command:async(tool,args)=>{assert.equal(tool,'ares-novacom');assert.deepEqual(args,['--device','livingroom','--run','cat /var/luna/preferences/devmode_enabled']);return '[Info] Set target device : livingroom\n'+token+'\n';},
  fetchImpl:async url=>{urls.push(url);return {ok:true,json:async()=>({result:'success',errorCode:'200',errorMsg:'120:30:00'})};},
 });
 assert.deepEqual(result,{ok:true,msLeft:(120*60+30)*60000});
 assert.equal(urls.length,1);
 assert.ok(urls[0].startsWith(LG_SESSION_CHECK+'?sessionToken='));
 assert.equal(new URL(urls[0]).hostname,'developer.lge.com');
 assert.equal(JSON.stringify(result).includes(token),false);
});

test('asking LG fails safely without a token, network or session',async()=>{
 const tokenCommand=async()=>'Zm9vYmFyYmF6cXV4MTIzNDU2Nzg5';
 const noToken=await askLgForSession('tv',{command:async()=>'cat: no such file',fetchImpl:async()=>{throw Error('should not fetch');}});
 assert.equal(noToken.reason.code,'NO_SESSION_TOKEN');
 const offline=await askLgForSession('tv',{command:tokenCommand,fetchImpl:async()=>{throw Error('getaddrinfo ENOTFOUND');}});
 assert.equal(offline.reason.code,'LG_UNAVAILABLE');
 assert.equal(JSON.stringify(offline).includes('Zm9vYmFy'),false);
 const ended=await askLgForSession('tv',{command:tokenCommand,fetchImpl:async()=>({ok:true,json:async()=>({result:'fail',errorMsg:'Session expired'})})});
 assert.equal(ended.reason.code,'LG_NO_SESSION');
 const refused=await askLgForSession('tv',{command:async()=>{throw Error('connect ECONNREFUSED 192.168.1.40:9922');},fetchImpl:async()=>{throw Error('no');}});
 assert.equal(refused.reason.code,'TV_REFUSED');
});

function harness(overrides={}){
 const sent=[];
 const route=createSetupRoutes({
  root:process.cwd(),dataRoot:overrides.dataRoot,tvs:async()=>[TV],command:overrides.command||okCommand,
  resolveDeveloperTarget:overrides.resolve||paired,send:(res,status,data)=>sent.push({status,data}),
  readBody:async req=>req.body||{},probe:overrides.probe||openPorts([PORTS.devMode]),
  fetchImpl:overrides.fetchImpl,doctor:async()=>({ready:true,checks:[]}),now:overrides.now,
 });
 const call=async(method,path,body)=>{
  const handled=await route({method,body},{},new URL(path,'http://localhost'));
  return {handled,...sent.at(-1)};
 };
 return {call,sent};
}

test('setup routes: doctor, explain, check-tv and unknown paths',async()=>{
 const dataRoot=await mkdtemp(join(tmpdir(),'osphere-setup-'));
 try{
  const {call}=harness({dataRoot});
  assert.equal((await route404(call)).status,404);
  assert.equal((await call('GET','/api/other')).handled,false);
  assert.equal((await call('GET','/api/setup/doctor')).data.ready,true);
  const explained=await call('POST','/api/setup/explain',{error:'connect ECONNREFUSED 192.168.1.40:9922'});
  assert.equal(explained.data.code,'TV_REFUSED');
  assert.equal((await call('POST','/api/setup/explain',{error:42})).status,400);
  const check=await call('POST','/api/setup/check-tv',{tvId:TV.id});
  assert.equal(check.status,200);assert.equal(check.data.readyToInstall,true);assert.equal(check.data.session.state,'unknown');
  assert.equal((await call('POST','/api/setup/check-tv',{tvId:'nope'})).status,404);
 }finally{await rm(dataRoot,{recursive:true,force:true});}
});
const route404=call=>call('GET','/api/setup/nothing-here');

test('setup routes: record, check and clear the Developer Mode timer',async()=>{
 const dataRoot=await mkdtemp(join(tmpdir(),'osphere-setup-'));
 let now=Date.parse('2026-12-21T12:00:00Z');
 try{
  const {call}=harness({dataRoot,now:()=>now,command:async()=>'Zm9vYmFyYmF6cXV4MTIzNDU2Nzg5',
   fetchImpl:async()=>({ok:true,json:async()=>({result:'success',errorMsg:'999:00:00'})})});
  assert.equal((await call('POST','/api/setup/session',{tvId:TV.id,hoursLeft:-3})).status,400);
  assert.equal((await call('POST','/api/setup/session',{tvId:TV.id,hoursLeft:'50'})).status,400);
  assert.equal((await call('POST','/api/setup/session',{tvId:TV.id,hoursLeft:1001})).status,400);
  const saved=await call('POST','/api/setup/session',{tvId:TV.id,hoursLeft:30});
  assert.equal(saved.data.session.state,'soon');
  now+=10*HOUR;
  assert.equal((await call('GET','/api/setup/session?tvId='+TV.id)).data.session.state,'urgent');
  now+=21*HOUR;
  assert.equal((await call('GET','/api/setup/session?tvId='+TV.id)).data.session.state,'expired');
  const live=await call('POST','/api/setup/session/check',{tvId:TV.id});
  assert.equal(live.data.checked,true);
  assert.equal(live.data.session.state,'ok');assert.equal(live.data.session.source,'lg');assert.equal(live.data.session.hoursLeft,999);
  const stored=await readFile(join(dataRoot,'optimization-data','devmode-session-'+TV.id+'.json'),'utf8');
  assert.equal(stored.includes('Zm9vYmFy'),false,'session token must never be saved');
  await call('POST','/api/setup/session',{tvId:TV.id,clear:true});
  assert.equal(await loadSession(dataRoot,TV.id),null);
  assert.equal((await call('GET','/api/setup/session?tvId=bad')).status,404);
 }finally{await rm(dataRoot,{recursive:true,force:true});}
});

test('setup routes: live check explains a TV that is not paired',async()=>{
 const dataRoot=await mkdtemp(join(tmpdir(),'osphere-setup-'));
 try{
  const {call}=harness({dataRoot,resolve:unpaired});
  const result=await call('POST','/api/setup/session/check',{tvId:TV.id});
  assert.equal(result.data.checked,false);
  assert.equal(result.data.reason.code,'NOT_PAIRED');
 }finally{await rm(dataRoot,{recursive:true,force:true});}
});

test('dashboard ships the wizard and errors carry plain-language help',async()=>{
 const html=await readFile(new URL('../public/index.html',import.meta.url),'utf8');
 assert.match(html,/data-tab="setup-wizard"/);
 assert.match(html,/id="setup-wizard"/);
 assert.ok(html.indexOf('/setup-wizard.js')>html.indexOf('/app.js'),'wizard loads after app.js');
 assert.match(html,/href="\/setup-wizard\.css"/);
 const js=await readFile(new URL('../public/setup-wizard.js',import.meta.url),'utf8');
 for(const endpoint of ['/api/setup/doctor','/api/setup/check-tv','/api/launcher/pair-developer','/api/build-launcher','/api/install-launcher','/api/launcher/check-installed','/api/setup/session'])assert.ok(js.includes(endpoint),endpoint);
 assert.match(js,/INSTALL_OLED_LAUNCHER:/,'install still requires the TV-specific confirmation');
 assert.doesNotMatch(js,/localStorage\.setItem\([^)]*pass/i,'passphrase is never stored');
 const {server}=await import('../server.mjs');
 await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
 try{
  const base='http://127.0.0.1:'+server.address().port;
  const asset=await fetch(base+'/setup-wizard.js');
  assert.equal(asset.status,200);assert.match(await asset.text(),/OSphereSetupWizard/);
  assert.equal((await fetch(base+'/setup-wizard.css')).status,200);
  const bad=await fetch(base+'/api/tvs',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({name:'x',host:'8.8.8.8'})});
  const body=await bad.json();
  assert.equal(bad.status,400);assert.equal(body.help.code,'BAD_IP');
  const doctor=await (await fetch(base+'/api/setup/doctor')).json();
  assert.ok(Array.isArray(doctor.checks)&&doctor.checks.some(check=>check.id==='node'));
 }finally{await new Promise(ok=>server.close(ok));}
});
