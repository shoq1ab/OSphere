import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {validateLayout} from '../server.mjs';
const base={title:'Welcome Shahi',accent:'#ff0000',background:'#0b1524',columns:5,tiles:[{label:'Jellyfin',appId:'org.jellyfin.webos',glyph:'▶'}]};
test('premium themes and offline wallpaper modes validate',()=>{
 for(const theme of ['cinematic','minimal','entertainment'])for(const wallpaper of ['aurora','sunset','midnight','none']){
  const v=validateLayout({...base,theme,wallpaper,showClock:false});
  assert.equal(v.theme,theme);assert.equal(v.wallpaper,wallpaper);assert.equal(v.showClock,false);
 }
 assert.throws(()=>validateLayout({...base,theme:'<script>'}),/built-in theme/);
 assert.throws(()=>validateLayout({...base,wallpaper:'http://example.com/foo'}),/built-in theme/);
 assert.throws(()=>validateLayout({...base,showClock:'no'}),/Clock setting/);
});
test('desktop theme controls and older-webOS launcher assets exist',async()=>{
 const html=await readFile(new URL('../public/index.html',import.meta.url),'utf8');
 const code=await readFile(new URL('../launcher/app.js',import.meta.url),'utf8');
 const css=await readFile(new URL('../launcher/style.css',import.meta.url),'utf8');
 for(const id of ['design-themes','design-clock','studio-tv-preview'])assert.match(html,new RegExp('id="'+id+'"'));
 for(const theme of ['cinematic','minimal','entertainment'])assert.match(html,new RegExp('data-theme="'+theme+'"'));
 assert.doesNotMatch(code,/\?\.|\?\?|=>|`/);
 assert.match(css,/\.tile:focus/);
 assert.match(css,/wallpaper-sunset/);
});
