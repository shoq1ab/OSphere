import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {runInNewContext} from 'node:vm';

const read=path=>readFile(new URL('../'+path,import.meta.url),'utf8');

function inlineStartupScript(html){
 const match=html.match(/<script>(window\.onerror=[\s\S]*?)<\/script>/);
 assert.ok(match,'inline startup script present');
 return match[1];
}

function startupHarness(html,{launchParams}={}){
 const listeners={},timers=[];
 const env={clock:0,wall:1766300000000,hidden:false,listeners,timers};
 const performance={now:()=>env.clock,timing:{navigationStart:1766300000000},getEntriesByType:type=>type==='paint'?[{name:'first-paint',startTime:120.4}]:[]};
 const document={addEventListener(name,fn){(listeners[name]||(listeners[name]=[])).push(fn);},getElementById:()=>null,get hidden(){return env.hidden;}};
 const window={performance,PalmSystem:{launchParams},addEventListener(name,fn){(listeners['window:'+name]||(listeners['window:'+name]=[])).push(fn);}};
 runInNewContext(inlineStartupScript(html),{window,document,Date:{now:()=>env.wall},JSON,
  setTimeout:(fn,ms)=>{timers.push({fn,at:env.wall+ms});return timers.length;}});
 env.window=window;
 env.fire=name=>(listeners[name]||[]).forEach(fn=>fn());
 env.advance=ms=>{env.wall+=ms;timers.splice(0).forEach(t=>{if(t.at<=env.wall)t.fn();else timers.push(t);});};
 return env;
}

test('cold-start marks record once, include paint timing, launch type and relaunches without reloading',async()=>{
 const html=await read('launcher/index.html');
 const env=startupHarness(html,{launchParams:'{"launchType":"homeKey","secret":"x"}'});
 const startup=env.window.OSphereStartup;
 env.clock=200.2;startup.mark('tile-focusable');
 env.clock=900;startup.mark('tile-focusable');
 env.clock=300;env.fire('DOMContentLoaded');
 env.clock=350;env.fire('window:load');
 env.window.PalmSystem.launchParams='{"launchType":"homeKey"}';
 env.fire('webOSRelaunch');
 const summary=JSON.parse(JSON.stringify(startup.summary()));
 assert.equal(summary.navigationStart,1766300000000);
 assert.deepEqual(summary.marks,{'tile-focusable':200,'scripts-done':300,load:350,'first-paint':120});
 // Only the launch type and parameter names are kept, never their values.
 assert.deepEqual(summary.launch,{type:'homeKey',keys:['launchType','secret']});
 assert.equal(summary.relaunchCount,1);
 assert.equal(summary.relaunches[0].type,'homeKey');
 assert.equal(summary.relaunches[0].inView,true);
 // The preview server rewrites this exact prefix; keep it intact.
 assert.match(html,/window\.onerror=function\(m\)/);
});

test('one Home press refreshes once, after the launcher is back on screen, and repeated presses in view stay cheap',async()=>{
 const html=await read('launcher/index.html');
 const env=startupHarness(html,{launchParams:''});
 let returns=0;env.window.OSphereStartup.onReturn(()=>returns++);
 env.advance(5000);
 // Back from another app: webOSRelaunch and visibilitychange arrive together.
 env.hidden=true;env.advance(30000);
 env.hidden=false;env.fire('webOSRelaunch');env.fire('visibilitychange');env.fire('webOSRelaunch');
 assert.equal(returns,0,'nothing runs in the same task as the return');
 env.advance(999);assert.equal(returns,0);
 env.advance(1);assert.equal(returns,1,'merged into one call');
 // Pressing Home again while the launcher is already in view does no refresh work.
 for(let i=0;i<5;i++){env.advance(5000);env.fire('webOSRelaunch');env.advance(1000);}
 assert.equal(returns,1);
 // ...until a minute has passed since the last refresh.
 env.advance(40000);env.fire('webOSRelaunch');env.advance(1000);
 assert.equal(returns,2);
 assert.equal(env.window.OSphereStartup.summary().relaunchCount,8);
 assert.equal(env.window.OSphereStartup.summary().relaunches.length,5);
});

test('media modules refresh through the merged return signal, not on every lifecycle event',async()=>{
 const [jellyfin,sources,library,player]=await Promise.all(['launcher/direct-jellyfin.js','launcher/media-sources.js','launcher/app-library.js','launcher/jellyfin-player.js'].map(read));
 for(const code of [jellyfin,sources,library])assert.match(code,/OSphereStartup\.onReturn\(/);
 assert.doesNotMatch(jellyfin,/addEventListener\('(focus|pageshow)'/);
 assert.doesNotMatch(sources,/addEventListener\('webOSRelaunch'/);
 assert.doesNotMatch(library,/addEventListener\('webOSRelaunch'/);
 // A paused video in the background is closed after ten minutes to free the TV's decoder.
 assert.match(player,/hiddenClose=setTimeout\([\s\S]*?600000\)/);
});

test('optional media scripts load only after the first frame',async()=>{
 const code=await read('launcher/media-runtime.js');
 const appended=[],frames=[],timers=[];
 const document={currentScript:{src:'file:///launcher/media-runtime.js'},head:{appendChild(el){appended.push(el.src||el.href);}},
  createElement:()=>({}),getElementById:()=>null};
 const window={OSPHERE_LAYOUT:{},requestAnimationFrame:fn=>frames.push(fn)};
 runInNewContext(code,{window,document,URL,Promise,Object,Error,localStorage:{getItem:()=>null},
  setTimeout:fn=>timers.push(fn),requestAnimationFrame:window.requestAnimationFrame});
 assert.deepEqual(appended,[],'nothing loads while the launcher is still starting');
 frames.splice(0).forEach(fn=>fn());
 assert.deepEqual(appended,[],'still nothing inside the first frame');
 timers.splice(0).forEach(fn=>fn());
 assert.equal(appended.length,1);
 assert.match(appended[0],/direct-jellyfin\.js$/);
});

test('launcher startup keeps network, inventory refresh and PIN crypto off the first-frame path',async()=>{
 const [library,html,app,profiles]=await Promise.all(['launcher/app-library.js','launcher/index.html','launcher/app.js','launcher/profiles.js'].map(read));
 assert.match(library,/setTimeout\(checkNetwork,1200\)/);
 assert.doesNotMatch(library,/addEventListener\('offline',checkNetwork\);\s*checkNetwork\(\);/);
 assert.doesNotMatch(html,/sjcl\.js|direct-jellyfin\.js|media-sources\.js/);
 assert.match(app,/startupMark\('tile-focusable'\)/);
 assert.match(profiles,/mark\('picker-focusable'\)/);
 // Diagnostics show the wall-clock start so a slow Home press can be split from OSphere's own startup.
 assert.match(app,/'Started '\+/);
});

test('the launcher shows a small splash screen while webOS starts it',async()=>{
 const manifest=JSON.parse(await read('launcher/appinfo.json'));
 assert.equal(manifest.splashBackground,'splash.png');
 assert.equal(manifest.noSplashOnLaunch,undefined,'keep the splash so a Home press gives visible feedback');
 const png=await readFile(new URL('../launcher/splash.png',import.meta.url));
 assert.ok(png.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])));
 // LG asks for a 1920 x 1080 PNG; keep it small so it costs nothing at launch.
 assert.equal(png.readUInt32BE(16),1920);assert.equal(png.readUInt32BE(20),1080);
 assert.ok(png.length<64*1024,'splash is '+png.length+' bytes');
});
