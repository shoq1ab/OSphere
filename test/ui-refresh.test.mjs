import {serverSource} from '../scripts/source-files.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const load=async path=>readFile(new URL(path,new URL('../',import.meta.url)),'utf8');
test('1.8.14 separates visual improvements into a launcher stylesheet also used in real TV preview',async()=>{
 const html=await load('./launcher/index.html');
 const server=await serverSource();
 const css=await load('./launcher/ui2.css');
 assert.match(html,/href="ui2\.css"/);
 assert.match(server,/path==='ui2\.css'/);
 const {generateOfflinePreview}=await import('../scripts/build-preview.mjs');const {mkdtemp,readFile,rm}=await import('node:fs/promises');const {tmpdir}=await import('node:os');const {join}=await import('node:path');const dest=await mkdtemp(join(tmpdir(),'osphere-preview-'));try{await generateOfflinePreview(dest);assert.equal(css,await readFile(join(dest,'ui2.css'),'utf8'));}finally{await rm(dest,{recursive:true,force:true});}
});
test('Cinematic, Minimal OLED and Ambient Glass have distinct actual layout geometry',async()=>{
 const css=await load('./launcher/ui2.css');
 assert.match(css,/visual-cinema #home-content>main\{left:5\.4vw/);
 assert.match(css,/visual-oled #home-content>main\{position:absolute!important;top:48vh/);
 assert.match(css,/visual-ambient #home-content>\.jellyfin-feature\{position:absolute!important;left:5vw/);
 assert.match(css,/visual-ambient #scene\{height:100vh/);
 assert.match(css,/@media\(max-height:800px\)/);
 assert.doesNotMatch(css,/\bbackdrop-filter\s*:/);
 assert.doesNotMatch(css,/\binset\s*:/);
});
test('Visual refresh keeps remote navigation, label preference, and TV-side Quick Connect',async()=>{
 const runtime=await load('./launcher/app.js');
 const direct=await load('./launcher/direct-jellyfin.js');
 const css=await load('./launcher/ui2.css');
 assert.match(runtime,/body\.className=appOnly\?'osphere-minimal theme-'/);
 assert.match(runtime,/'ui2 visual-'/);
 assert.match(runtime,/featureButton\.focus\(\)/);
 assert.match(css,/dock-no-labels/);
 assert.match(css,/prefers-reduced-motion/);
 assert.match(direct,/Quick Connect|QuickConnect|quick.connect/i);
 assert.doesNotMatch(runtime,/\?\.|\?\?/);
});
