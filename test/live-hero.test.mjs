import {serverSource} from '../scripts/source-files.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {runInNewContext} from 'node:vm';
const get=async f=>readFile(new URL(f,new URL('../',import.meta.url)),'utf8');

test('Direct Jellyfin is a TV capability, not a Mac LAN service',async()=>{
 const server=await serverSource();const code=await get('./launcher/direct-jellyfin.js');
 const html=await get('./launcher/index.html');const studio=await get('./public/index.html');
 assert.doesNotMatch(server,/LIVE_PORT|liveListener|createLiveHeroServer|4178/);
 assert.doesNotMatch(studio,/jf-live-enable|jf-live-address|4178|Mac must be on/);
 assert.match(html,/src="media-runtime\.js"/);
 assert.match(await get('./launcher/media-runtime.js'),/asset\('direct-jellyfin\.js'\)/);
 assert.match(code,/QuickConnect\/Initiate/);
 assert.match(code,/QuickConnect\/Connect/);
 assert.match(code,/Users\/AuthenticateWithQuickConnect/);
 assert.match(code,/Items\/Resume/);
 assert.match(code,/Items\/Latest/);
 assert.match(code,/visibilitychange/);
 assert.match(code,/180000/);
 assert.doesNotMatch(code,/\?\.|\?\?/);
 assert.match(server,/scriptAssignment\('OSPHERE_DIRECT',publicJellyfinConfig/);
 assert.doesNotMatch(server,/window\.OSPHERE_LIVE/);
});

test('TV pairing works with a code and never publishes the Mac admin key',async()=>{
 const server=await serverSource();
 const {publicJellyfinConfig}=await import('../launcher-build.mjs');assert.deepEqual(publicJellyfinConfig({url:'http://192.168.4.20:8096',apiKey:'private-admin-key',token:'secret'}),{serverUrl:'http://192.168.4.20:8096'});assert.match(server,/publicJellyfinConfig\(jf\)/);
 const code=await get('./launcher/direct-jellyfin.js');
 assert.doesNotMatch(code,/apiKey|jellyfin-private|4178|\bMac\s+listener\b/);
 assert.match(code,/window\.localStorage/);
 assert.match(code,/session\.token/);
});

test('Quick Connect refreshes the TV and ignores in-flight replies after switching accounts',async()=>{
 const code=await get('./launcher/direct-jellyfin.js');
 let pending=[],pairButton,interval=[],timeouts=[];
 const store={},shelves={};
 let modal,hold=false,account='adult1';
 function element(tag='div'){return {tagName:tag,id:'',style:{},className:'',textContent:'',children:[],listeners:{},appendChild(x){this.children.push(x);if(x.id==='jf-pair')pairButton=x;},setAttribute(){},addEventListener(name,fn){this.listeners[name]=fn;},focus(){doc.activeElement=this;}};}
 const scrim=element('div'),art=element('div'),feature=element('section');feature.style.display='none';feature.className='jellyfin-feature';feature.querySelector=(s)=>s==='.jf-scrim'?scrim:s==='.jf-image'?art:null;
 const fields=Object.fromEntries(['jf-open','jf-source','jf-title','jf-overview','jf-meta'].map(x=>[x,element()]));fields['jellyfin-feature']=feature;
 const doc={hidden:false,activeElement:null,body:{className:'has-media',appendChild(el){modal=el;}},getElementById(id){return fields[id]||null;},createElement:element,querySelector(){return element('button');},addEventListener(){}};
 let reqs=[];function XHR(){this.readyState=0;this.status=0;this.responseText='';this.response=null;}
 XHR.prototype.open=function(method,url){this.method=method;this.url=url;};XHR.prototype.setRequestHeader=function(k,v){this.headers=this.headers||{};this.headers[k]=v;};
 XHR.prototype.send=function(){
  reqs.push(this);
  const path=this.url.replace('http://192.168.4.20:8096','');
  const child=this.headers.Authorization.includes('family1');
  let data;
  if(path==='/QuickConnect/Initiate')data={Secret:'private-secret',Code:'ABC123'};
  else if(path.indexOf('/QuickConnect/Connect?')===0)data={Authenticated:true};
  else if(path==='/Users/AuthenticateWithQuickConnect')data={AccessToken:account,User:{Id:account,Name:account==='adult1'?'Adult':'Family'}};
  else if(path.indexOf('/Items/Resume?')>=0)data={Items:[{Id:child?'film2':'film1',Name:child?'Family Movie':'New Movie',Overview:'Updated recently watched',ProductionYear:2026}]};
  else if(path.indexOf('/Items/Latest?')===0)data=[{Id:child?'new2':'new1',Name:child?'Family Latest':'Adult Latest'}];
  else throw Error('unexpected request '+path);
  const reply=()=>{this.readyState=4;this.status=200;this.responseText=JSON.stringify(data);this.onreadystatechange();};
  if(hold&&!child&&path.indexOf('/Items/')>=0)pending.push(reply);
  else reply();
 };
 const env={window:{OSPHERE_DIRECT:{serverUrl:'http://192.168.4.20:8096/'},OSPHERE_LAYOUT:{jellyfinHero:'off'},OSPHERE_PREVIEW:false,OSphereModern:{setLibrary(items,kind){shelves[kind]=Array.from(items,item=>item.Name);},updateHeroDetails(){}},localStorage:{getItem(k){return store[k]||null},setItem(k,v){store[k]=v},removeItem(k){delete store[k]},},addEventListener(){},},document:doc,Date,JSON,XMLHttpRequest:XHR,Math,setTimeout(fn,ms){timeouts.push({fn,ms});return timeouts.length},clearTimeout(){},setInterval(fn,ms){interval.push({fn,ms})},URL,Image:function(){}};
 runInNewContext(code,env);
 assert.ok(pairButton);pairButton.listeners.click();
 assert.equal(reqs[0].url,'http://192.168.4.20:8096/QuickConnect/Initiate');
 assert.equal(timeouts[0].ms,5000);timeouts.shift().fn();
 assert.equal(reqs[1].url.startsWith('http://192.168.4.20:8096/QuickConnect/Connect?'),true);
 assert.equal(reqs[2].url.endsWith('/Users/AuthenticateWithQuickConnect'),true);
 assert.match(JSON.stringify(store),/adult1/);
 // Legacy builds stored "off" by default. A paired TV restores its hero immediately.
 assert.equal(fields['jf-title'].textContent,'New Movie');
 assert.equal(reqs[3].headers.Authorization.includes('adult1'),true);
 assert.ok(interval.some(x=>x.ms===180000));
 const find=(el,text)=>el.textContent===text?el:el.children.map(child=>find(child,text)).find(Boolean);
 pairButton.listeners.click();
 assert.ok(find(modal,'Connected as Adult'));
 hold=true;
 find(modal,'Refresh now').onclick();
 assert.equal(pending.length,2);
 find(modal,'Switch account').onclick();
 account='family1';
 timeouts.shift().fn();
 assert.equal(fields['jf-title'].textContent,'Family Movie');
 assert.deepEqual(shelves,{resume:['Family Movie'],latest:['Family Latest']});
 for(const reply of pending)reply();
 assert.equal(fields['jf-title'].textContent,'Family Movie');
 assert.deepEqual(shelves,{resume:['Family Movie'],latest:['Family Latest']});
 assert.equal(JSON.parse(store['osphere-jf-session-v1:http://192.168.4.20:8096']).userId,'family1');

});

test('only server URL and theme/icon finish are packaged, never the administrator API key',async()=>{
 const src=await serverSource();
 const helper=await get('./launcher-build.mjs');assert.match(helper,/return cfg\?\.url\?\{serverUrl:cfg\.url\}:null/);assert.match(src,/publicJellyfinConfig\(jf\)/);
 assert.doesNotMatch(src,/jf\.apiKey\}\);/);
 const layout=await get('./launcher/app.js');
 assert.match(layout,/icon-finish-/);
 const css=await get('./launcher/style.css');
 assert.match(css,/\.jf-pair-overlay/);
});

test('Kids media never falls back to the Adult session and rechecks Jellyfin restrictions',async()=>{
 const code=await get('./launcher/direct-jellyfin.js');
 const base='http://192.168.4.20:8096',scope='a'.repeat(64);
 const store={
  'osphere-jf-server-v1':base,
  ['osphere-jf-session-v1:'+base]:JSON.stringify({serverUrl:base,token:'adult-token',userId:'adult'}),
 };
 const title={textContent:'Kids'},source={textContent:'Kids profile'},greeting={textContent:'Find something fun'};
 const fields={'kids-title':title,'kids-hero-source':source,'kids-greeting':greeting};
 const feature={style:{removeProperty(){}},classList:{add(){},remove(){},toggle(){}}};
 const document={
  body:{className:''},querySelector(){return feature;},getElementById(id){return fields[id];},addEventListener(){},
 };
 let restricted=false;
 const requests=[];
 function XMLHttpRequest(){
  this.open=(_,url)=>{this.path=url.slice(base.length);};
  this.setRequestHeader=(name,value)=>{if(name==='Authorization')this.authorization=value;};
  this.send=()=>{
   requests.push({path:this.path,authorization:this.authorization});
   let response;
   if(this.path==='/Users/Me')response={Id:'child',Policy:{IsAdministrator:false,EnableAllFolders:!restricted}};
   else if(this.path.includes('/Items/Resume'))response={Items:[{Id:'family-film',Name:'Family Feature',Type:'Movie'}]};
   else if(this.path.startsWith('/Items/Latest?'))response=[];
   this.status=response?200:404;
   this.responseText=JSON.stringify(response);
   this.readyState=4;
   this.onreadystatechange();
  };
 }
 const window={
  OSPHERE_LAYOUT:{profiles:{kidsJellyfin:true,kidsJellyfinScope:scope}},
  OSphereProfiles:{adult:()=>false,claimKidsJellyfinAccess:()=>false},
  localStorage:{getItem:k=>store[k]||null,setItem:(k,v)=>{store[k]=v;},removeItem:k=>{delete store[k];}},
  addEventListener(){},
 };
 const start=()=>{
  runInNewContext(code,{window,document,XMLHttpRequest,setInterval(){return 1;},clearInterval(){},URL});
  return window.OSphereKidsJellyfin;
 };
 const unpaired=start();
 unpaired.enter();
 assert.deepEqual(requests,[]);
 unpaired.leave();

 store['osphere-jf-kids-session-v1:'+scope+':'+base]=JSON.stringify({serverUrl:base,token:'child-token',userId:'child'});
 const paired=start();
 paired.enter();
 assert.deepEqual(requests.map(request=>request.path),['/Users/Me']);
 assert.equal(title.textContent,'Kids');
 paired.leave();
 restricted=true;
 paired.enter();
 assert.equal(title.textContent,'Family Feature');
 assert.ok(requests.some(request=>request.path.startsWith('/Users/child/Items/Resume')));
 assert.ok(requests.every(request=>request.authorization.includes('Token="child-token"')));
 paired.leave();
 assert.equal(title.textContent,'Kids');
});
