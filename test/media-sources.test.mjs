import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {runInNewContext} from 'node:vm';

const clientsScript=await readFile(new URL('../launcher/provider-clients.js',import.meta.url),'utf8');
const sourcesScript=await readFile(new URL('../launcher/media-sources.js',import.meta.url),'utf8');
const A='https://10-0-0-5.aaa.plex.direct:32400',B='https://203-0-113-9.aaa.plex.direct:32400';

function element(){
 return {hidden:true,textContent:'',className:'',value:'',disabled:false,children:[],onclick:null,
  appendChild(x){this.children.push(x);},focus(){},querySelectorAll(){return [];},get firstElementChild(){return this.children[0];}};
}
/** Run the Plex/Emby client and Media Sources panel with `respond(url)` -> {status,value}. */
function launch(store,respond){
 const elements={},timers=[],requests=[],shelves=[];
 const document={hidden:false,activeElement:null,getElementById:id=>elements[id]||(elements[id]=element()),
  createElement:element,addEventListener(){}};
 class XMLHttpRequest{
  open(method,url){this.url=url;}
  setRequestHeader(){}
  send(){
   requests.push(this.url);
   const {status,value}=respond(this.url);
   if(!status){this.onerror();return;}
   this.status=status;this.responseText=JSON.stringify(value??null);this.onload();
  }
 }
 const window={localStorage:{getItem:k=>store[k]??null,setItem(k,v){store[k]=v;},removeItem(k){delete store[k];}},
  OSphereModern:{setLibrary(items,kind,thumb,art,provider){shelves.push([provider,kind,items.map(i=>i.Name)]);}}};
 const context={window,document,URL,XMLHttpRequest,Date,Math,JSON,
  setTimeout(fn,ms){timers.push({fn,ms});return timers.length;},clearTimeout(){},setInterval(){return 1;},clearInterval(){}};
 runInNewContext(clientsScript,context);
 runInNewContext(sourcesScript,context);
 return {elements,timers,requests,shelves,store};
}
const key='osphere-media-source-v1:plex';
const saved=bases=>({[key]:JSON.stringify({base:A,token:'plex-token',name:'Den',account:'machine-1',...(bases?{bases}:{})})});
const plexShelf={MediaContainer:{size:1,Metadata:[{ratingKey:'7',title:'Plex Film',type:'movie'}]}};

test('Media Sources waits for the launcher to settle before its first refresh',()=>{
 const tv=launch(saved(),()=>({status:200,value:plexShelf}));
 assert.equal(tv.requests.length,0);
 const first=tv.timers.find(t=>t.ms===3000);
 assert.ok(first);first.fn();
 assert.ok(tv.requests.length>=2);
 assert.ok(tv.shelves.some(([provider,,names])=>provider==='plex'&&names.includes('Plex Film')));
});

test('a Plex server whose saved address changed is found again at its other address',()=>{
 const store=saved([A,B]);
 const tv=launch(store,url=>{
  if(url.startsWith(A))return {status:0};
  if(url===B+'/')return {status:200,value:{MediaContainer:{machineIdentifier:'machine-1'}}};
  if(url.startsWith(B))return {status:200,value:plexShelf};
  return {status:404};
 });
 tv.timers.find(t=>t.ms===3000).fn();
 assert.equal(JSON.parse(store[key]).base,B,'new address saved');
 assert.deepEqual(JSON.parse(store[key]).bases,[A,B]);
 assert.ok(tv.shelves.some(([provider,,names])=>provider==='plex'&&names.includes('Plex Film')),'shelves load from the new address');
});

test('another server at the old address is not adopted, and old sessions without addresses are left alone',()=>{
 const store=saved([A,B]);
 const tv=launch(store,url=>url===B+'/'?{status:200,value:{MediaContainer:{machineIdentifier:'someone-else'}}}:{status:0});
 tv.timers.find(t=>t.ms===3000).fn();
 assert.equal(JSON.parse(store[key]).base,A);
 const legacy=saved();
 const old=launch(legacy,()=>({status:0}));
 old.timers.find(t=>t.ms===3000).fn();
 assert.equal(old.requests.filter(url=>url.endsWith(':32400/')).length,0);
});

test('an expired Plex sign-in is announced on the home screen',()=>{
 const store=saved([A]);
 const tv=launch(store,()=>({status:401}));
 tv.timers.find(t=>t.ms===3000).fn();
 assert.equal(store[key],undefined);
 assert.match(tv.elements.status.textContent,/Plex sign-in expired/);
});

test('choosing a Plex server keeps its other addresses for later',()=>{
 const context={window:{},URL,XMLHttpRequest:class{open(m,u){this.url=u;}setRequestHeader(){}send(){this.status=200;this.responseText=JSON.stringify({MediaContainer:{machineIdentifier:'m'}});this.onload();}}};
 runInNewContext(clientsScript,context);
 let session;
 context.window.OSphereProviderClients.choosePlex('dev',{id:'m',token:'t',name:'N',bases:[A,B]},()=>true,s=>{session=s;});
 // The session object comes from the script's VM realm; compare its JSON form.
 assert.deepEqual(JSON.parse(JSON.stringify(session)),{base:A,token:'t',name:'N',account:'m',bases:[A,B]});
});
