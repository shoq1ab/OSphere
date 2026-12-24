import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {runInNewContext} from 'node:vm';
import {validateLayout} from '../server.mjs';
const base={title:'Basement TV',accent:'#ff0000',background:'#0b1524',columns:5,
 tiles:[{label:'Jellyfin',appId:'org.jellyfin.webos'}],layoutMode:'ambientDock',dockSize:'xl',dockHeight:'raised',wallpaperPosition:'top',idleMinutes:2};
test('1.6.2 visual and idle settings are validated and preserved',()=>{
 const d=validateLayout(base);
 for(const k of ['dockSize','dockHeight','wallpaperPosition','idleMinutes'])assert.equal(d[k],base[k]);
 for(const x of [{dockHeight:'centered'},{wallpaperPosition:'zoom'},{idleMinutes:1},{idleMinutes:-5},{dockSize:'huge'}])assert.throws(()=>validateLayout({...base,...x}));
});
test('launcher resets temporary launch status and skips the retired idle timer',async()=>{
 const source=await readFile(new URL('../launcher/app.js',import.meta.url),'utf8');
 const listeners={},winListeners={},timers=new Map(),buttons=[];let nextTimer=0;
 const status={textContent:'',className:''};
 const body={className:'',style:{setProperty(){}}};
 const elements={'status':status,'grid':{appendChild(el){buttons.push(el)},querySelectorAll(){return buttons}},'time':{textContent:''}};
 const doc={body,hidden:false,activeElement:null,querySelector(){return {textContent:''}},getElementById(id){return elements[id]||null},createElement(){return {className:'',type:'',textContent:'',style:{setProperty(){}},setAttribute(){},appendChild(){},addEventListener(name,fn){this[name]=fn},focus(){doc.activeElement=this}}},addEventListener(name,fn){if(!listeners[name])listeners[name]=[];listeners[name].push(fn)}};
 const win={OSPHERE_LAYOUT:validateLayout(base),addEventListener(name,fn){winListeners[name]=fn}};
 const env={window:win,document:doc,Date,setInterval(){},setTimeout(fn,ms){timers.set(++nextTimer,{fn,ms});return nextTimer;},clearTimeout(id){timers.delete(id);},PalmServiceBridge:function(){this.call=function(){};}};
 runInNewContext(await readFile(new URL('../launcher/tv-launch.js',import.meta.url),'utf8'),env);
 runInNewContext(source,env);
 assert.equal(buttons.length,1);
 assert.equal(status.textContent,'');
 buttons[0].click();
 assert.match(status.textContent,/Opening app/);
 assert.match(status.className,/status-visible/);
 winListeners.focus();
 assert.equal(status.textContent,'');
 buttons[0].click();[...timers.values()].find(timer=>timer.ms===1800).fn();
 assert.equal(status.textContent,'');
 assert.equal([...timers.values()].some(timer=>timer.ms===120000),false);
 assert.doesNotMatch(body.className,/idle-dim/);
});
test('retired controls are absent from Design Home and the launcher still uses older webOS syntax',async()=>{
 const html=await readFile(new URL('../public/index.html',import.meta.url),'utf8');
 for(const id of ['dock162-wallpaper-position','dock162-idle','dock16-style','dock16-size','dock16-focus'])assert.doesNotMatch(html,new RegExp('id="'+id+'"'));
 const app=await readFile(new URL('../launcher/app.js',import.meta.url),'utf8');
 assert.doesNotMatch(app,/\?\.|\?\?/);
});
