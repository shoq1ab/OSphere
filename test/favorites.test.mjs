import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {runInNewContext} from 'node:vm';

const script=await readFile(new URL('../launcher/favorites.js',import.meta.url),'utf8');
const defaultTiles=[{appId:'org.example.one',label:'One',size:'wide'},{appId:'org.example.two',label:'Two'}];
const scope='a'.repeat(64);
const ids=store=>Array.from(store.list(),item=>item.appId);
function boot({storage,profile=()=>true,published=defaultTiles,device=scope,preview=false}){
 const window={localStorage:storage,OSPHERE_LAYOUT:{tiles:published,favoriteScope:device},
  OSPHERE_PREVIEW:preview,OSphereProfiles:{adult:profile}};
 runInNewContext(script,{window});
 return window.OSphereFavorites;
}

test('on-TV favorites persist for the selected device and restore updated published defaults',()=>{
 const files=new Map();
 const storage={getItem:key=>files.get(key),setItem:(key,value)=>files.set(key,value),removeItem:key=>files.delete(key)};
 const adult=boot({storage});
 assert.equal(adult.toggle({id:'org.example.extra',title:'Extra'}),'');
 assert.equal(adult.move('org.example.extra',-1),'');
 assert.equal(adult.toggle({id:'org.example.two'}),'');
 assert.deepEqual(ids(adult),['org.example.one','org.example.extra']);
 const published=[...defaultTiles,{appId:'org.example.new',label:'New'}];
 const reload=boot({storage,published});
 assert.deepEqual(ids(reload),ids(adult));
 assert.deepEqual(ids(boot({storage,device:'b'.repeat(64)})),['org.example.one','org.example.two']);
 assert.equal(reload.reset(),'');
 assert.deepEqual(ids(boot({storage,published})),['org.example.one','org.example.two','org.example.new']);
 assert.deepEqual(defaultTiles.map(item=>item.appId),['org.example.one','org.example.two']);
});

test('Kids and previews cannot save TV favorites, and a storage failure leaves the dock intact',()=>{
 let allowed=true;
 const storage={getItem:()=>null,setItem:()=>{throw Error('full');}};
 assert.equal(boot({storage,profile:()=>false}),undefined);
 const adult=boot({storage,profile:()=>allowed});
 assert.match(adult.toggle({id:'org.example.extra',title:'Extra'}),/could not save/);
 assert.deepEqual(ids(adult),['org.example.one','org.example.two']);
 allowed=false;
 assert.match(adult.toggle({id:'org.example.two'}),/Adult profile/);
 const preview=boot({storage,preview:true});
 assert.equal(preview.toggle({id:'org.example.two'}),'');
 assert.match(preview.toggle({id:'org.example.one'}),/at least one favorite/);
 assert.deepEqual(ids(preview),['org.example.one']);
});
