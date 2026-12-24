import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {runInNewContext} from 'node:vm';
const src=new URL('../launcher/app.js',import.meta.url);
test('launcher avoids syntax unsupported by older webOS browser engines',async()=>{
 const code=await readFile(src,'utf8');
 assert.doesNotMatch(code,/\?\.|\?\?/);
});
test('launcher renders its preset and shortcuts without TV runtime APIs',async()=>{
 const code=await readFile(src,'utf8');
 const css={};let title={textContent:''},status={textContent:''},time={textContent:''};let created=[];
 const grid={append(el){created.push(el)},appendChild(el){created.push(el)},querySelectorAll(){return created}};
 const doc={body:{className:'',style:{setProperty(k,v){css[k]=v}}},documentElement:{style:{setProperty(k,v){css[k]=v}}},querySelector(){return title},getElementById(id){return {grid,status,time}[id]},createElement(){return {textContent:'',style:{setProperty(){}},setAttribute(){},appendChild(){},addEventListener(){},focus(){doc.activeElement=this}}},addEventListener(){}};
 const window={OSPHERE_LAYOUT:{title:'Welcome Shahi',accent:'#ff0000',background:'#0b1524',columns:5,tiles:[{label:'Moonfin',appId:'org.moonfin.webos',glyph:'▶'},{label:'YouTube',appId:'youtube.leanback.v4',glyph:'▷'}]}};
 runInNewContext(code,{window,document:doc,setInterval(){},Date});
 assert.equal(title.textContent,'Welcome Shahi');
 assert.equal(css['--home-accent'],undefined);
 assert.equal(css['--home-columns'],'4');
 assert.match(doc.body.className,/theme-cinematic wallpaper-aurora/);
 assert.equal(created.length,2);
 assert.equal(status.textContent,''); // normal operation should not leave a permanent status message
});
