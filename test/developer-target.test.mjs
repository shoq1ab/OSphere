import test from 'node:test';
import assert from 'node:assert/strict';
import { developerAliasesForHost, server } from '../server.mjs';
import { installedApp } from '../developer-targets.mjs';

const cliList = `name          deviceinfo                        connection profile passphrase
basementtvCX  prisoner@192.168.4.36:9922       ssh        tv
otherTV       prisoner@192.168.4.80:9922       ssh        tv
emulator      developer@127.0.0.1:6622        ssh        tv`;
test('developer alias detection matches exact selected TV IP',()=>{
 assert.deepEqual(developerAliasesForHost(cliList,'192.168.4.36'),['basementtvCX']);
 assert.deepEqual(developerAliasesForHost(cliList,'192.168.4.80'),['otherTV']);
 assert.deepEqual(developerAliasesForHost(cliList,'192.168.4.3'),[]);
 assert.deepEqual(developerAliasesForHost(cliList,'8.8.8.8'),[]);
});
test('installed version belongs to the exact launcher ID and a top-level field',()=>{
 const appId='com.afs.oledlauncher';
 const list=[
  'id : com.afs.oledlauncher.test','version : 7.0.0',
  'id : '+appId,'metadata','-version : 8.0.0','version : 0.11.1',
  'id : com.example.other','version : 5.0.0'
 ].join('\r\n');
 assert.deepEqual(installedApp(list,appId),{found:true,version:'0.11.1'});
 assert.deepEqual(installedApp(list,'com.afs.oled'),{found:false,version:null});
 assert.deepEqual(installedApp(list.replace('version : 0.11.1',''),appId),{found:true,version:null});
});
test('IPK installer exposes status, not independent TV/alias inputs',async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 try{
 const base=`http://127.0.0.1:${server.address().port}`;
 const html=await (await fetch(base)).text();
 assert.match(html,/id="hub-target-name"/);
 assert.match(html,/id="hub-target-alias"/);
 assert.match(html,/id="active-tv"/);
 assert.doesNotMatch(html,/id="hub-alias"/);
 assert.doesNotMatch(html,/id="hub-tv"/);
 const js=await (await fetch(base+'/app.js')).text();
 assert.match(js,/tvId:tv.id,confirm:/);
 const invalid=await fetch(base+'/api/install-launcher',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({tvId:'fake',alias:'otherTV',confirm:'INSTALL_OLED_LAUNCHER:fake'})});
 assert.equal(invalid.status,400);
 const invalid2=await fetch(base+'/api/install-launcher',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({tvId:'fake',confirm:'INSTALL_OLED_LAUNCHER:fake'})});
 assert.equal(invalid2.status,400);
 }finally{await new Promise(r=>server.close(r));}
});
