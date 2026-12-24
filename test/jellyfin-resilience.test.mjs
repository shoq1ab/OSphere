import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {runInNewContext} from 'node:vm';

const code=await readFile(new URL('../launcher/direct-jellyfin.js',import.meta.url),'utf8');
const BASE='http://192.168.4.20:8096';
const KIDS_SCOPE='a'.repeat(64);

function element(tag='div'){
 const classes=new Set();
 return {tagName:tag,id:'',hidden:false,textContent:'',className:'',children:[],listeners:{},
  style:{setProperty(){},removeProperty(){}},
  classList:{add:(...c)=>c.forEach(x=>classes.add(x)),remove:(...c)=>c.forEach(x=>classes.delete(x)),toggle:(c,on)=>on?classes.add(c):classes.delete(c),contains:c=>classes.has(c)},
  appendChild(x){this.children.push(x);return x;},insertBefore(x){this.children.push(x);return x;},removeChild(){},
  setAttribute(){},removeAttribute(){},getAttribute(){return null;},addEventListener(name,fn){this.listeners[name]=fn;},
  querySelector(){return null;},focus(){}};
}

/**
 * Load direct-jellyfin.js in a fake TV page. `respond(path,xhr)` returns
 * {status,data}; status 0 simulates an unreachable server.
 */
function launch({kids=false,store={},respond}){
 const timeouts=[],requests=[],shelves={},kidsShelf={sets:[],clears:0};
 const ids=kids?['kids-title','kids-greeting','kids-hero-source','kids-status','kids-jellyfin-setup']:['jf-open','jf-source','jf-title','jf-overview','jf-meta','status'];
 const fields=Object.fromEntries(ids.map(id=>[id,element()]));
 const feature=element('section');
 if(!kids)fields['jellyfin-feature']=feature;
 kids&&(fields['kids-title'].textContent='Hello');
 const doc={hidden:false,activeElement:null,body:{className:kids?'':'has-media',appendChild(){}},
  getElementById:id=>fields[id]||null,createElement:element,
  querySelector:selector=>selector==='.kids-hero'?feature:null,addEventListener(){}};
 function XHR(){this.readyState=0;this.status=0;this.responseText='';this.response=null;}
 XHR.prototype.open=function(method,url){this.method=method;this.url=url;};
 XHR.prototype.setRequestHeader=function(){};
 XHR.prototype.send=function(){
  const path=this.url.slice(BASE.length);requests.push(path);
  const {status,data}=respond(path,this);
  this.readyState=4;this.status=status;
  if(this.responseType==='blob')this.response=data;else this.responseText=data===undefined?'':JSON.stringify(data);
  this.onreadystatechange();
 };
 const profiles=kids?{adult:()=>false,kids:()=>true,claimKidsJellyfinAccess:()=>false}:undefined;
 const window={OSPHERE_DIRECT:{serverUrl:BASE+'/'},OSPHERE_PREVIEW:false,
  OSPHERE_LAYOUT:kids?{profiles:{kidsJellyfin:true,kidsJellyfinScope:KIDS_SCOPE}}:{jellyfinHero:'resume'},
  OSphereProfiles:profiles,
  OSphereKidsShelf:{set(items,kind){kidsShelf.sets.push([kind,items.map(i=>i.Name)]);},clear(){kidsShelf.clears++;}},
  OSphereModern:{setLibrary(items,kind){shelves[kind]=Array.from(items,item=>item.Name);},updateHeroDetails(){},setHeroSlides(){}},
  localStorage:{getItem:k=>Object.hasOwn(store,k)?store[k]:null,setItem(k,v){store[k]=String(v);},removeItem(k){delete store[k];}},
  addEventListener(){}};
 const env={window,document:doc,Date,JSON,Math,URL,Image:function(){},XMLHttpRequest:XHR,
  setTimeout(fn,ms){timeouts.push({fn,ms});return timeouts.length;},clearTimeout(){},setInterval(){return 1;},clearInterval(){}};
 runInNewContext(code,env);
 return {window,doc,fields,timeouts,requests,shelves,kidsShelf,store,
  runNextTimer(ms){const index=timeouts.findIndex(t=>ms===undefined||t.ms===ms);assert.ok(index>=0,'timer '+ms+' scheduled');const [timer]=timeouts.splice(index,1);timer.fn();}};
}

const adultKey='osphere-jf-session-v1:'+BASE;
const adultSession=()=>({[adultKey]:JSON.stringify({serverUrl:BASE,token:'adult-token',userId:'adult'})});
const shelfReply=path=>path.indexOf('/Items/Resume?')>=0?{status:200,data:{Items:[{Id:'m1',Name:'Resume Movie',Type:'Movie',UserData:{PlaybackPositionTicks:5,Secret:'x'},People:[{Name:'omit'}]}]}}:
 path.indexOf('/Items/Latest?')===0?{status:200,data:[{Id:'n1',Name:'Latest Movie',Type:'Movie'}]}:
 {status:404};

test('a down server keeps the shelves, says so on the home screen and retries with backoff',()=>{
 let online=true;
 const tv=launch({store:adultSession(),respond:path=>online?shelfReply(path):{status:0}});
 tv.runNextTimer(2200);
 assert.deepEqual(tv.shelves,{resume:['Resume Movie'],latest:['Latest Movie']});
 assert.equal(tv.fields['jf-title'].textContent,'Resume Movie');

 online=false;
 tv.window.OSphereJellyfinTV.refresh();
 assert.deepEqual(tv.shelves,{resume:['Resume Movie'],latest:['Latest Movie']},'last shelves stay visible');
 assert.equal(tv.fields['jf-title'].textContent,'Resume Movie','hero is not cleared by a network error');
 assert.match(tv.fields.status.textContent,/unreachable.*last update/i);
 const firstRetry=tv.timeouts.find(t=>t.ms===15000);
 assert.ok(firstRetry,'first retry after 15 s');

 // The retry waits for the 12-second refresh guard, so move the clock forward.
 const realNow=Date.now;let offset=0;Date.now=()=>realNow()+offset;
 try{
  offset=20000;tv.runNextTimer(15000);
  assert.ok(tv.timeouts.some(t=>t.ms===30000),'second retry backs off to 30 s');
  online=true;offset=60000;tv.runNextTimer(30000);
 }finally{Date.now=realNow;}
 assert.equal(tv.fields.status.textContent,'','offline message clears after recovery');
 assert.equal(tv.timeouts.filter(t=>t.ms<180000&&t.ms>=15000).length,0,'no further retries once online');
});

test('cached shelves appear at launch while the server is unreachable, with display fields only',()=>{
 const store=adultSession();
 const first=launch({store,respond:shelfReply});
 first.runNextTimer(2200);
 const cacheKey=Object.keys(store).find(k=>k.startsWith('osphere-jf-shelves-v1:'));
 assert.ok(cacheKey);
 const cached=store[cacheKey];
 assert.doesNotMatch(cached,/adult-token|omit|Secret/);

 const second=launch({store,respond:()=>({status:0})});
 assert.deepEqual(second.shelves,{resume:['Resume Movie'],latest:['Latest Movie']},'shown before any request');
 second.runNextTimer(2200);
 assert.deepEqual(second.shelves,{resume:['Resume Movie'],latest:['Latest Movie']});
 assert.match(second.fields.status.textContent,/unreachable/i);

 // Another account never sees this account's cache.
 const other={...store,[adultKey]:JSON.stringify({serverUrl:BASE,token:'t2',userId:'someone-else'})};
 const third=launch({store:other,respond:()=>({status:0})});
 assert.deepEqual(third.shelves,{});
});

test('library and player requests that return 401 disconnect the account',()=>{
 const store=adultSession();
 let revoke=false;
 const tv=launch({store,respond:path=>revoke?{status:401}:shelfReply(path)});
 tv.runNextTimer(2200);
 let options=null;
 tv.window.OSphereMediaRuntime={library:()=>Promise.resolve()};
 tv.window.OSphereJellyfinLibrary={open(category,opts){options=opts;},close(){}};
 return new Promise(resolve=>{
  const focused={};tv.doc.activeElement=focused;
  // openMediaRuntime compares focus before opening; match it.
  tv.window.OSphereJellyfinTV.browse(null,focused);
  setImmediate(()=>{
   assert.ok(options,'library opened');
   revoke=true;
   let result=null;
   options.request('/Items?StartIndex=0','GET',null,(error,data,status)=>{result=status;});
   assert.equal(result,401,'caller still gets the error');
   assert.equal(Object.hasOwn(store,adultKey),false,'session removed');
   assert.equal(Object.keys(store).some(k=>k.startsWith('osphere-jf-shelves-v1:')),false,'cached shelves removed on sign-out');
   assert.match(tv.fields.status.textContent,/sign-in expired/i);
   resolve();
  });
 });
});

test('Kids mode keeps its shelf when the server is briefly unreachable',()=>{
 const kidsKey='osphere-jf-kids-session-v1:'+KIDS_SCOPE+':'+BASE;
 const store={[kidsKey]:JSON.stringify({serverUrl:BASE,token:'child-token',userId:'child'})};
 let online=true;
 const restricted={Id:'child',Policy:{IsAdministrator:false,EnableAllFolders:false}};
 const tv=launch({kids:true,store,respond:path=>!online?{status:0}:path==='/Users/Me'?{status:200,data:restricted}:shelfReply(path)});
 assert.ok(tv.kidsShelf.sets.length>=2,'kids shelf filled on enter');
 const clearsBefore=tv.kidsShelf.clears;
 online=false;
 const realNow=Date.now;Date.now=()=>realNow()+60000;
 try{tv.window.OSphereKidsJellyfin.enter();}finally{Date.now=realNow;}
 assert.equal(tv.kidsShelf.clears,clearsBefore,'network error does not clear the Kids shelf');
 assert.match(tv.fields['kids-status'].textContent,/unreachable/i);
 assert.ok(tv.timeouts.some(t=>t.ms===15000),'kids refresh retries');
});

test('player coalesces repeated seeks and a failed library page offers Try again',async()=>{
 const player=await readFile(new URL('../launcher/jellyfin-player.js',import.meta.url),'utf8');
 const library=await readFile(new URL('../launcher/jellyfin-library.js',import.meta.url),'utf8');
 // Leading seek applies at once; later repeats inside 240 ms collapse to one trailing seek.
 assert.match(player,/now-lastDirectSeek>=240/);
 assert.match(player,/seekClock=setTimeout\(function\(\)\{\n?\s*var latest=pendingSeek;/);
 assert.match(library,/button\(grid,'Try again',function\(\)\{if\(current\(\)\)render\(true\);\}\)/);
});
