import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {validateLayout} from '../server.mjs';
import {runInNewContext} from 'node:vm';
const base={title:'Ambient TV',accent:'#65d9cd',background:'#0b1524',columns:5,tiles:[{label:'Moonfin',appId:'org.moonfin.webos'}],layoutMode:'ambientDock',dockStyle:'glass',dockPosition:'center',dockSize:'regular',focusEffect:'glow',showLabels:false,showGreeting:true,dimLevel:35};
test('Ambient Dock options validate and roundtrip through the shared design schema',()=>{
 const d=validateLayout(base); for(const k of ['layoutMode','dockStyle','dockPosition','dockSize','focusEffect','showLabels','showGreeting','dimLevel']) assert.equal(d[k],base[k]);
 for(const invalid of [{dockStyle:'unknown'},{dockSize:'xxl'},{dockPosition:'top'},{focusEffect:'pulse'},{layoutMode:'root'},{dimLevel:101},{dimLevel:-1},{showLabels:'yes'}]) assert.throws(()=>validateLayout({...base,...invalid}));
});
test('the launcher renders a preset even when the saved design contains old dock overrides',async()=>{
 const source=await readFile(new URL('../launcher/app.js',import.meta.url),'utf8'); assert.doesNotMatch(source,/\?\.|\?\?/);
 const props={};const elements=[];const content={querySelector(){return null}};const title={textContent:''};const clock={textContent:''};const status={textContent:''};
 const grid={appendChild(x){elements.push(x)},querySelectorAll(){return elements}};
 const doc={body:{className:'',style:{setProperty(k,v){props[k]=v}}},querySelector(){return title},getElementById(id){return {'grid':grid,'home-content':content,'time':clock,'status':status}[id]},createElement(){return {className:'',textContent:'',style:{setProperty(){}},setAttribute(){},appendChild(){},addEventListener(){},focus(){doc.activeElement=this}}},addEventListener(){}};
 runInNewContext(source,{window:{OSPHERE_LAYOUT:validateLayout(base)},document:doc,Date,setInterval(){}});
 assert.match(doc.body.className,/mode-ambientDock/);assert.match(doc.body.className,/dock-style-glass/);assert.doesNotMatch(doc.body.className,/dock-no-labels|dock-show-greeting/);assert.equal(props['--dock-dim'],undefined);assert.equal(elements.length,1);assert.equal(title.textContent,'Ambient TV');
});
test('Design Home offers theme presets and one live preview',async()=>{
 const html=await readFile(new URL('../public/index.html',import.meta.url),'utf8');
 for(const id of ['design-themes','studio-tv-preview','design-clock','design-items'])assert.match(html,new RegExp('id="'+id+'"'));
 assert.doesNotMatch(html,/Theme settings|dock16-|dock162-|studio16\.js/);
});
