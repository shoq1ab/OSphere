import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {server,validateLayout,developerAliasesForHost} from '../server.mjs';
const base={title:'My TV',accent:'#23aabb',background:'#102030',columns:4,tiles:[{label:'Jellyfin',appId:'org.jellyfin.webos',glyph:'▶'}]};
test('launcher design limits and safe IDs',()=>{
 assert.deepEqual(validateLayout(base),{...base,tiles:[{...base.tiles[0],size:'normal'}],theme:'cinematic',wallpaper:'aurora',showClock:true,tileStyle:'rounded',typography:'modern',elements:['hero','apps'],sectionSizes:{hero:'normal',apps:'normal',inputs:'normal',clock:'normal',divider:'normal'},layoutMode:'grid',dockStyle:'glass',dockPosition:'center',dockSize:'regular',focusEffect:'glow',showLabels:true,showGreeting:false,dimLevel:24,dockHeight:'normal',wallpaperPosition:'center',idleMinutes:0,iconFinish:'auto',jellyfinHero:'auto'});
 assert.throws(()=>validateLayout({...base,tiles:[{label:'X',appId:'../../bad'}]}),/Invalid app shortcut/);
 assert.throws(()=>validateLayout({...base,background:'red'}),/valid color/);
 assert.throws(()=>validateLayout({...base,columns:15}),/3–6/);
 assert.throws(()=>validateLayout({...base,tiles:[base.tiles[0],base.tiles[0]]}),/duplicate/);
});
test('developer repair only lists matching TV IP aliases',()=>{
 const list='basementtvcx prisoner@192.168.4.36:9922 ssh tv\nbasementtvCX prisoner@192.168.4.36:9922 ssh tv\nlivingroomc9 prisoner@192.168.4.70:9922 ssh tv';
 assert.deepEqual(developerAliasesForHost(list,'192.168.4.36'),['basementtvcx','basementtvCX']);
});
test('new home studio and repair controls are present',async()=>{
 const html=await readFile(new URL('../public/index.html',import.meta.url),'utf8');
 for(const id of ['studio-tv-preview','design-save','design-build','repair-find','repair-results'])assert.match(html,new RegExp('id="'+id+'"'));
 assert.match(html,/data-tab="home-designer"/);
});
test('launcher layout API rejects unregistered TV and unsafe data',async()=>{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const address='http://127.0.0.1:'+server.address().port;
 try{
  let res=await fetch(address+'/api/launcher-layout?tvId=not-registered');assert.equal(res.status,404);
  res=await fetch(address+'/api/launcher-layout',{method:'PUT',headers:{'content-type':'application/json'},body:JSON.stringify({tvId:'not-registered',layout:base})});assert.equal(res.status,404);
  res=await fetch(address+'/api/developer-repair?tvId=not-registered');assert.equal(res.status,404);
  res=await fetch(address+'/api/developer-repair/save',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({tvId:'not-registered',alias:'anything'})});assert.equal(res.status,404);
 }finally{await new Promise(resolve=>server.close(resolve));}
});
test('the visual editor JavaScript is served to the browser',async()=>{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 try{const response=await fetch('http://127.0.0.1:'+server.address().port+'/home-designer.js');assert.equal(response.status,200);assert.match(await response.text(),/OSphereHomeStudio/);}
 finally{await new Promise(resolve=>server.close(resolve));}
});
