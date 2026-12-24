import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const read=(p)=>readFile(new URL(p,new URL('../',import.meta.url)),'utf8');
test('final polish is loaded last and launcher playback handoff remains',async()=>{
 const html=await read('./launcher/index.html');
 assert.match(html,/cinematic-fidelity\.css[^]*final-polish\.css/);
 assert.match(html,/media-runtime\.js/);
 assert.doesNotMatch(html,/<video[\s>]/i);
 const js=await read('./launcher/app.js');
 assert.match(js,/org\.jellyfin\.webos/);
});
test('all seven themes have polish selectors and an older-webOS-safe CSS layer',async()=>{
 const css=await read('./launcher/final-polish.css');
 for(const theme of ['cinematic','minimal','glass','entertainment','neon','retro','family'])assert.ok(css.includes('theme-'+theme),'Missing '+theme);
 for(const bad of ['backdrop-filter:','@container','@keyframes','font-face'])assert.ok(!css.includes(bad),'Unexpected expensive styling '+bad);
 assert.match(css,/@media\(prefers-reduced-motion:reduce\)/);
});
const tokensSection=css=>{
 const end=css.indexOf('end of design tokens');
 assert.ok(css.startsWith('/* ===================== OSphere design tokens')&&end>0,'style.css must open with the design tokens');
 return css.slice(0,end);
};
test('every theme accepted by the layout validator has a token palette',async()=>{
 const tokens=tokensSection(await read('./launcher/style.css'));
 const {THEMES}=await import('../layout-schema.mjs');
 for(const name of ['--os-type-label','--os-space-3','--os-radius-m','--os-safe-y','--os-focus-width','--os-motion-base','--os-ease'])assert.match(tokens,new RegExp(name+':'),name);
 for(const theme of THEMES){
  const own=new RegExp('body\\.theme-'+theme+' \\{').test(tokens);
  const family=theme==='osphere-tv'?/body\.layout-osphere-tv \{/.test(tokens):theme.startsWith('osphere-minimal')?/body\.osphere-minimal \{/.test(tokens):false;
  assert.ok(own||family,'No palette for '+theme);
 }
 // The focus ring is composed on body, where the theme palette lives, not on :root.
 assert.match(tokens,/body \{\r?\n  --os-ring:/);
});
test('theme colours are declared only in the design tokens',async()=>{
 const style=await read('./launcher/style.css');
 const rest=[style.slice(style.indexOf('end of design tokens'))];
 for(const file of ['ui2.css','ui3.css','cinematic-fidelity.css','final-polish.css','modern-shell.css','tv-safe.css','osphere-tv.css','profiles.css','easy-read.css','app-library.css','reference-themes.css','osphere-minimal.css'])rest.push(await read('./launcher/'+file));
 for(const css of rest)assert.doesNotMatch(css,/--os-(accent|focus|glow|panel|edge|ink|muted|fill-a|fill-b):/,'A component stylesheet redeclares a palette token');
});
test('shared focus and High Contrast layer stays cheap for webOS',async()=>{
 const css=await read('./launcher/reference-themes.css');
 const start=css.indexOf('===================== Theme system');
 assert.ok(start>0,'Theme system section missing');
 const layer=css.slice(start).replace(/\/\*[\s\S]*?\*\//g,'');
 for(const bad of ['backdrop-filter','filter:blur','@keyframes',':focus-visible','inset:','@font-face','url('])assert.ok(!layer.includes(bad),'Unexpected '+bad);
 assert.match(layer,/var\(--os-ring\)/);
 assert.match(layer,/theme-contrast/);
 assert.match(layer,/prefers-reduced-motion: reduce/);
});
test('TV Appearance exposes every theme accepted by the layout validator',async()=>{
 const source=await read('./launcher/appearance.js');
 const {THEMES}=await import('../layout-schema.mjs');
 assert.deepEqual([...source.matchAll(/\{ id: '([^']+)'/g)].map(match=>match[1]).sort(),[...THEMES].sort());
 assert.match(source,/osphere-theme-override-v1/);
});
