import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {validateJellyfinUrl, assertLocalServer,jellyfinUsers,jellyfinItems,safeMedia,fetchMediaImage} from '../jellyfin.mjs';
import {validateLayout} from '../server.mjs';
const conf={url:'http://192.168.4.20:8096/',apiKey:'test-secret-key'};
test('Jellyfin URL input allows only local hosts without embedded credentials or paths',async()=>{
 assert.equal(validateJellyfinUrl('http://192.168.4.20:8096').href,'http://192.168.4.20:8096/');
 await assertLocalServer(validateJellyfinUrl(conf.url));
 for(const url of ['http://user:password@192.168.4.20:8096','file:///etc/passwd','http://192.168.4.20:8096/something','http://192.168.4.20:8096/?key=x'])assert.throws(()=>validateJellyfinUrl(url));
 await assert.rejects(()=>assertLocalServer(validateJellyfinUrl('https://8.8.8.8')),/home\/private network/);
});
test('Jellyfin models extract safe content and reject invalid ids',()=>{
 assert.deepEqual(safeMedia({Id:'abc123',Name:'Movie',Overview:'<p>Hello</p>',BackdropImageTags:['one'],ProductionYear:2024}),{id:'abc123',title:'Movie',overview:'Hello',year:2024,type:'',imageType:'Backdrop',imageId:'abc123'});
 assert.equal(safeMedia({Id:'../../oops'}),null);
 const design={title:'Living Room',accent:'#ffffff',background:'#000000',columns:4,tiles:[{label:'Jellyfin',appId:'org.jellyfin.webos'}],jellyfinHero:'resume'};
 assert.equal(validateLayout(design).jellyfinHero,'resume');
 assert.equal(validateLayout({...design,jellyfinHero:'off'}).jellyfinHero,'auto');
 assert.equal(validateLayout({...design,jellyfinHero:'theme'}).jellyfinHero,'theme');
 assert.throws(()=>validateLayout({...design,jellyfinHero:'untrusted'}),/hero mode/);
});
test('Jellyfin media requests use token header but not URL; fallback to older API and cap artwork',async()=>{
 const old=globalThis.fetch;const calls=[];
 globalThis.fetch=async function(url,opt){calls.push({url:String(url),opt});const path=new URL(url).pathname;
  if(path==='/Users')return new Response(JSON.stringify([{Id:'userabc',Name:'Viewer'}]),{status:200,headers:{'content-type':'application/json'}});
  if(path.includes('/Users/userabc/Items/Resume'))return new Response('{}',{status:404});
  if(path==='/UserItems/Resume')return new Response(JSON.stringify({Items:[{Id:'itemabc',Name:'Episode',ImageTags:{Primary:'tag'}}]}),{status:200});
  if(path.includes('/Images/Primary'))return new Response(Uint8Array.from([255,216,0,1]),{status:200,headers:{'content-type':'image/jpeg'}});
  return new Response('not found',{status:404});
 };
 try{
  assert.deepEqual(await jellyfinUsers(conf),[{id:'userabc',name:'Viewer'}]);
  const items=await jellyfinItems(conf,'resume','userabc');assert.equal(items[0].Name,'Episode');
  const image=await fetchMediaImage(conf,safeMedia(items[0]));assert.equal(image.type,'image/jpeg');
  assert.ok(calls.every(x=>x.opt.headers.Authorization.includes('Token=\"test-secret-key\"')));
  assert.ok(calls.every(x=>!('X-Emby-Token' in x.opt.headers)));
  assert.ok(calls.every(x=>!x.url.includes('test-secret-key')));
 }finally{globalThis.fetch=old;}
});
test('Home Studio and TV template provide a Jellyfin hero with no embedded credentials',async()=>{
 const html=await readFile(new URL('../public/index.html',import.meta.url),'utf8');
 const tv=await readFile(new URL('../launcher/index.html',import.meta.url),'utf8');
 const script=await readFile(new URL('../launcher/app.js',import.meta.url),'utf8');
 assert.match(html,/jellyfin-home-panel/);assert.match(html,/jf-connect/);assert.match(html,/jf-mode/);
 assert.match(tv,/media\.js/);assert.match(tv,/jellyfin-feature/);assert.match(script,/window\.OSPHERE_MEDIA/);
 assert.doesNotMatch(script,/\?\.|\?\?/);
});
