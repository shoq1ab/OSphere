import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {runInNewContext} from 'node:vm';
import {webcrypto} from 'node:crypto';
import {makePinVerifier} from '../household-pin.mjs';
import {validateLayout} from '../layout-schema.mjs';
import {publicHero} from '../launcher-build.mjs';

const profiles={enabled:true,kidsAppIds:['child.publisher.game'],pinVerifier:await makePinVerifier('019921')};
const defaultEntries=[{name:'Kids',type:'kids'},{name:'Adult',type:'adult'}];
const design={
 columns:4,jellyfinHero:'resume',profiles,
 tiles:[
  {appId:'child.publisher.game',label:'Family game'},
  {appId:'youtube.leanback.v4',label:'Kids'},
  {appId:'com.webos.app.home',label:'Home'},
 ],
};

test('profiles only accept eligible configured apps and a valid Adult PIN verifier',async()=>{
 assert.deepEqual(validateLayout(design).profiles,{...profiles,kidsTheme:'playroom-pop',entries:defaultEntries,kidsJellyfin:false});
 for(const id of ['youtube.leanback.v4','com.webos.app.home','missing.app']){
  assert.throws(()=>validateLayout({...design,profiles:{...profiles,kidsAppIds:[id]}}),/eligible Kids apps/);
 }
 assert.throws(()=>validateLayout({...design,profiles:{...profiles,pinVerifier:null}}),/Set and confirm the Adult PIN/);
 assert.notEqual((await makePinVerifier('019921')).salt,profiles.pinVerifier.salt);
 for(const pin of ['123','1234567890123','12a4']){
  await assert.rejects(makePinVerifier(pin),/4–12 digits/);
 }
 assert.match((await makePinVerifier('012345678901')).digest,/^[a-f0-9]{64}$/);
 assert.equal(validateLayout({...design,profiles:{enabled:false}}).profiles,undefined);
});

test('standard YouTube approval requires the explicit option and keeps other system apps restricted',()=>{
 const youtube='youtube.leanback.v4';
 const optedIn=validateLayout({...design,profiles:{...profiles,allowYouTube:true,kidsAppIds:[youtube]}});
 assert.equal(optedIn.profiles.allowYouTube,true);
 assert.deepEqual(optedIn.profiles.kidsAppIds,[youtube]);
 assert.throws(()=>validateLayout({...optedIn,profiles:{...optedIn.profiles,allowYouTube:false}}),/eligible Kids apps/);
 assert.throws(()=>validateLayout({...optedIn,profiles:{...optedIn.profiles,kidsAppIds:['com.webos.app.home']}}),/eligible Kids apps/);
 assert.throws(()=>validateLayout({...design,profiles:{...profiles,allowYouTube:'yes'}}),/standard YouTube/);
});

test('Kids themes persist independently of the Adult theme and profile access policy',()=>{
 for(const kidsTheme of ['playroom-pop','space-explorer','bright']){
  const selected={...profiles,kidsTheme,entries:defaultEntries,kidsJellyfin:false};
  const layout=validateLayout({...design,theme:'minimal',profiles:selected});
  assert.equal(layout.theme,'minimal');
  assert.deepEqual(layout.profiles,selected);
 }
 assert.throws(()=>validateLayout({...design,profiles:{...profiles,kidsTheme:'unknown'}}),/built-in Kids theme/);
});

test('a profile name and type can be edited independently of its slot and the shared policy',()=>{
 const edited={...profiles,entries:[{name:'  Maya  ',type:'adult'},{name:'Reading Room',type:'kids'}]};
 assert.deepEqual(validateLayout({...design,profiles:edited}).profiles,{
  ...edited,kidsTheme:'playroom-pop',entries:[{name:'Maya',type:'adult'},{name:'Reading Room',type:'kids'}],kidsJellyfin:false,
 });
 const onlyKids=[{name:'Max',type:'kids'},{name:'Maya',type:'kids'}];
 assert.equal(validateLayout({...design,profiles:{...profiles,pinVerifier:null,entries:onlyKids}}).profiles.pinVerifier,null);
 const onlyAdults=[{name:'Max',type:'adult'},{name:'Maya',type:'adult'}];
 assert.throws(()=>validateLayout({...design,profiles:{...profiles,pinVerifier:null,entries:onlyAdults}}),/Set and confirm the Adult PIN/);
 for(const invalid of [[...onlyKids,{name:'Third',type:'kids'}],
  [{name:'',type:'kids'},onlyKids[1]], [{name:'Max',type:'guest'},onlyKids[1]], [onlyKids[0],{name:'MAX',type:'adult'}]]){
  assert.throws(()=>validateLayout({...design,profiles:{...profiles,entries:invalid}}),/profiles|names|profile type/i);
 }
});

test('Kids Jellyfin setup requires a household PIN for Kids-only installations',()=>{
 const entries=[{name:'Sam',type:'kids'},{name:'Jo',type:'kids'}];
 assert.throws(()=>validateLayout({...design,profiles:{...profiles,entries,pinVerifier:null,kidsJellyfin:true}}),/Set and confirm/);
 assert.equal(validateLayout({...design,profiles:{...profiles,entries,kidsJellyfin:true}}).profiles.kidsJellyfin,true);
 assert.throws(()=>validateLayout({...design,profiles:{...profiles,entries,kidsJellyfin:'yes'}}),/Kids can display Jellyfin/);
});

test('a protected package never publishes the desktop media snapshot',()=>{
 const jellyfin={mode:'resume',media:{title:'Adult watch history'},hasArtwork:true};
 assert.equal(publicHero(validateLayout(design),jellyfin),null);
 assert.equal(publicHero(validateLayout({...design,profiles:undefined}),jellyfin).title,'Adult watch history');
});

test('the webOS launch entry point refuses unapproved app IDs in Kids',async()=>{
 const commands=[],status=[];
 const env={
  window:{OSphereProfiles:{canLaunch:id=>profiles.kidsAppIds.includes(id)}},
  PalmServiceBridge:function(){this.call=(uri,body)=>commands.push(JSON.parse(body).id);},
 };
 const source=await readFile(new URL('../launcher/tv-launch.js',import.meta.url),'utf8');
 runInNewContext(source,env);
 const report=message=>status.push(message);
 env.window.OSphereLaunchApp('youtube.leanback.v4',report);
 assert.deepEqual(commands,[]);
 assert.match(status[0],/unavailable in Kids/);
 env.window.OSphereLaunchApp('child.publisher.game',report);
 assert.deepEqual(commands,['child.publisher.game']);
});


test('browser native and fallback PIN verifiers agree with the Local Control verifier',async()=>{
 const fourDigitVerifier=await makePinVerifier('0199');
 const [vendor,source]=await Promise.all(['sjcl.js','profile-pin.js'].map(name=>readFile(new URL('../launcher/'+name,import.meta.url),'utf8')));
 for(const crypto of [webcrypto,undefined]){
  const requests=[];
  const document={currentScript:{src:'http://localhost/tv-runtime/profile-pin.js?tvId=sample'},
   createElement(){return {};},head:{appendChild(script){
    requests.push(script.src);
    runInNewContext(vendor,env);script.onload();
   }}};
  const env={window:{crypto,setTimeout},document,URL,Uint8Array};
  runInNewContext(source,env);
  const verify=(pin,verifier=fourDigitVerifier)=>new Promise((resolve,reject)=>{
   env.window.OSphereVerifyAdultPin(pin,verifier,(error,match)=>error?reject(error):resolve(match));
  });
  assert.equal(await verify('0199'),true);
  assert.equal(await verify('0198'),false);
  assert.equal(await verify('019921',profiles.pinVerifier),true);
  assert.deepEqual(requests,crypto?[]:['http://localhost/tv-runtime/sjcl.js?tvId=sample']);
 }
});
