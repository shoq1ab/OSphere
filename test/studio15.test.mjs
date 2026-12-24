import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {server,validateLayout} from '../server.mjs';
const uuid='11111111-2222-4333-8444-555555555555';
const valid={title:'Living Room',accent:'#aabbcc',background:'#010203',columns:4,tiles:[{label:'Jellyfin',appId:'org.jellyfin.webos',size:'wide'}],wallpaper:'custom',elements:['hero','apps'],sectionSizes:{hero:'compact',apps:'spacious'}};
test('v1.5 accepts custom wallpaper and visual layout sizing',()=>{
 const layout=validateLayout(valid);
 assert.equal(layout.wallpaper,'custom');
 assert.equal(layout.tiles[0].size,'wide');
 assert.equal(layout.sectionSizes.hero,'compact');
 assert.equal(layout.sectionSizes.apps,'spacious');
 assert.throws(()=>validateLayout({...valid,sectionSizes:{hero:'gigantic'}}),/Invalid section size/);
 assert.throws(()=>validateLayout({...valid,tiles:[{...valid.tiles[0],size:'auto-run-code'}]}),/Invalid shortcut size/);
});
test('Design Home keeps shortcut drag and undo controls without the legacy editor',async()=>{
 const html=await readFile(new URL('../public/index.html',import.meta.url),'utf8');
 for(const id of ['studio-undo','studio-redo'])assert.ok(html.includes('id="'+id+'"'));
 assert.doesNotMatch(html,/studio-wallpaper-(file|upload)|premium-preview/);
 const editor=await readFile(new URL('../public/home-designer.js',import.meta.url),'utf8');
 assert.match(editor,/dragstart/);assert.match(editor,/dataTransfer/);
});
test('custom wallpaper endpoint is limited to registered TV IDs',async()=>{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const url='http://127.0.0.1:'+server.address().port;
 try{
  const a=await fetch(url+'/api/launcher-wallpaper?tvId='+uuid);assert.equal(a.status,404);
  const b=await fetch(url+'/api/launcher-wallpaper',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({tvId:uuid,data:'data:image/jpeg;base64,AAAA'})});assert.equal(b.status,404);
 }finally{await new Promise(resolve=>server.close(resolve));}
});
