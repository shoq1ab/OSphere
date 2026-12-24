import test from 'node:test';
import assert from 'node:assert/strict';
import {gzipSync} from 'node:zlib';
import {inspectIpk,verifyLauncherIpk} from '../ipk.mjs';
function tarEntry(name,value){let b=Buffer.alloc(512);b.write(name);b.write('0000644\0',100);b.write('0000000\0',108);b.write('0000000\0',116);b.write(value.length.toString(8).padStart(11,'0')+'\0',124);b.write('00000000000\0',136);b[156]=48;return Buffer.concat([b,Buffer.from(value),Buffer.alloc((512-value.length%512)%512)]);}
function arMember(name,data){let h=Buffer.alloc(60,' ');h.write((name+'/').padEnd(16,' '));h.write(String(Date.now()).padEnd(12,' '),16);h.write('0     ',28);h.write('0     ',34);h.write('100644  ',40);h.write(String(data.length).padEnd(10,' '),48);h.write('`\n',58);return Buffer.concat([h,data,data.length%2?Buffer.from('\n'):Buffer.alloc(0)]);}
function packageFor(options={}){const info=Buffer.from('Package: '+(options.packageName||'org.example.demo')+'\nVersion: '+(options.version||'1.0.0')+'\n');const tar=Buffer.concat([tarEntry('control',info),...(options.scripts?[tarEntry('postinst',Buffer.from('echo test'))]:[]),Buffer.alloc(1024)]);return Buffer.concat([Buffer.from('!<arch>\n'),arMember('debian-binary',Buffer.from('2.0\n')),arMember('control.tar.gz',gzipSync(tar)),arMember('data.tar.gz',gzipSync(Buffer.concat([...(options.files||[]).map(([name,value])=>tarEntry(name,Buffer.from(value))),Buffer.alloc(1024)])))]);}
test('inspects valid IPK metadata and digest',()=>{const r=inspectIpk(packageFor(),'Demo.ipk');assert.equal(r.appId,'org.example.demo');assert.equal(r.version,'1.0.0');assert.equal(r.hasInstallScripts,false);assert.equal(r.sha256.length,64);});
test('flags scripts and rejects invalid archives',()=>{assert.equal(inspectIpk(packageFor({scripts:true}),'Demo.ipk').hasInstallScripts,true);assert.throws(()=>inspectIpk(Buffer.alloc(2000),'Demo.ipk'));assert.throws(()=>inspectIpk(packageFor(),'../Demo.ipk'));});
test('App Hub UI contains guided controls and endpoints require explicit confirmation',async()=>{
 const {server}=await import('../server.mjs');await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
 try{const base='http://127.0.0.1:'+server.address().port;const html=await (await fetch(base)).text();assert.match(html,/id="apphub"/);assert.match(html,/id="hub-file"/);assert.match(html,/Improve Your TV/);const response=await fetch(base+'/api/ipk/install',{method:'POST',headers:{'content-type':'application/json'},body:'{"sha256":"bad","alias":"myTV"}'});assert.equal(response.status,400);const listing=await fetch(base+'/api/app-hub');assert.equal(listing.status,200);}finally{await new Promise(ok=>server.close(ok));}
});

test('publishing verifier checks actual packaged layout and matching hero JPEG',()=>{
 const art=Buffer.from([255,216,255,1,2,255,217]);
 const manifest=JSON.stringify({id:'com.afs.oledlauncher',version:'0.9.15',appCategory:['home']});
 const files=['appinfo.json','index.html','app.js','style.css','ui2.css','ui3.css','easy-read.css','appearance.js','media.js','layout.js','jellyfin-config.js','direct-jellyfin.js'].map(name=>[name,name==='appinfo.json'?manifest:'test code']);
 const prefix='usr/palm/applications/com.afs.oledlauncher/';
 const pkg=packageFor({packageName:'com.afs.oledlauncher',version:'0.9.15',files:[...files,['media-hero.jpg',art]].map(([name,data])=>[prefix+name,data])});
 const valid=verifyLauncherIpk(pkg,{version:'0.9.15',artwork:art,layoutScript:'test code',requireHomeCategory:true});
 assert.equal(valid.hasArtwork,true);
 assert.equal(valid.declaresHomeCategory,true);
 assert.equal(valid.version,'0.9.15');
 assert.throws(()=>verifyLauncherIpk(pkg,{version:'0.9.15',artwork:art,layoutScript:'outdated configuration'}),/layout changed/);
 assert.throws(()=>verifyLauncherIpk(pkg,{version:'0.9.15'}),/Unexpected old Jellyfin artwork/);
 assert.throws(()=>verifyLauncherIpk(pkg,{version:'0.9.15',artwork:Buffer.from('wrong')}),/missing or altered/);
 assert.throws(()=>verifyLauncherIpk(pkg,{version:'0.9.8',artwork:art}),/identity\/version/);
 const missing=packageFor({packageName:'com.afs.oledlauncher',version:'0.9.15',files:[...files]});
 assert.throws(()=>verifyLauncherIpk(missing,{version:'0.9.15',artwork:art}),/missing or altered/);
 const uncategorized=packageFor({packageName:'com.afs.oledlauncher',version:'0.9.15',
  files:files.map(([name,data])=>[name,name==='appinfo.json'?JSON.stringify({id:'com.afs.oledlauncher',version:'0.9.15'}):data])
 });
 assert.throws(()=>verifyLauncherIpk(uncategorized,{version:'0.9.15',requireHomeCategory:true}),/missing the Home category/);
});

test('a declared splash screen must be packaged as a PNG',()=>{
 const manifest=JSON.stringify({id:'com.afs.oledlauncher',version:'0.9.15',appCategory:['home'],splashBackground:'splash.png'});
 const prefix='usr/palm/applications/com.afs.oledlauncher/';
 const base=['appinfo.json','index.html','app.js','style.css','ui2.css','ui3.css','easy-read.css','appearance.js','media.js','layout.js','jellyfin-config.js','direct-jellyfin.js'].map(name=>[name,name==='appinfo.json'?manifest:'test code']);
 const build=extra=>packageFor({packageName:'com.afs.oledlauncher',version:'0.9.15',files:[...base,...extra].map(([name,data])=>[prefix+name,data])});
 const png=Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),Buffer.from('rest')]);
 assert.equal(verifyLauncherIpk(build([['splash.png',png]]),{version:'0.9.15'}).hasArtwork,false);
 assert.throws(()=>verifyLauncherIpk(build([]),{version:'0.9.15'}),/splash screen image/);
 assert.throws(()=>verifyLauncherIpk(build([['splash.png','not a png']]),{version:'0.9.15'}),/splash screen image/);
});
