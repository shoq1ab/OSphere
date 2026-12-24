import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {validateLayout} from '../server.mjs';
const base={title:'Welcome Shahi',accent:'#f00000',background:'#0b1524',columns:5,tiles:[{label:'Moonfin',appId:'org.moonfin.webos',glyph:'◉'}]};
const themes=['cinematic','minimal','neon','glass','retro','family','entertainment'];
test('all aesthetic templates are accepted and appear in Studio and TV CSS',async()=>{
 const studio=await readFile(new URL('../public/index.html',import.meta.url),'utf8');
 const desktop=await readFile(new URL('../public/styles.css',import.meta.url),'utf8');
 const tv=await readFile(new URL('../launcher/style.css',import.meta.url),'utf8');
 for(const theme of themes){assert.equal(validateLayout({...base,theme}).theme,theme);assert.match(studio,new RegExp('data-theme="'+theme+'"'));assert.match(desktop,new RegExp('theme-'+theme+'|sw-'+theme));if(theme!=='cinematic')assert.match(tv,new RegExp('theme-'+theme));else assert.match(tv,/--home-bg/);}
});
test('element library safely validates widgets, ordering and style choices',()=>{
 const cfg=validateLayout({...base,elements:['clock','hero','divider','apps','inputs'],tileStyle:'poster',typography:'retro'});
 assert.deepEqual(cfg.elements,['clock','hero','divider','apps','inputs']);assert.equal(cfg.tileStyle,'poster');
 for(const elements of [[],['hero'],['apps','apps'],['apps','bad'],['apps','hero','inputs','clock','divider','apps']])assert.throws(()=>validateLayout({...base,elements}),/valid home elements/);
 assert.throws(()=>validateLayout({...base,tileStyle:'url(abc)'}),/tile shape/);
 assert.throws(()=>validateLayout({...base,typography:'<script>'}),/text style/);
});
test('theme selection sends the current draft to the live launcher preview',async()=>{
 const editor=await readFile(new URL('../public/home-designer.js',import.meta.url),'utf8');
 assert.match(editor,/design.theme=choice.dataset.theme/);
 assert.match(editor,/previewLayout:tvId=>/);
 assert.match(editor,/showLivePreview\(tvId\)/);
});
test('the legacy-safe launcher still opens HDMI shortcuts from the dock',async()=>{
 const code=await readFile(new URL('../launcher/app.js',import.meta.url),'utf8');
 assert.doesNotMatch(code,/\?\.|\?\?|=>/);
 assert.match(code,/hdmi/);
 assert.match(code,/launch\(tile.appId\)/);
});
