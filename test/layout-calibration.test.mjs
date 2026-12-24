import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const css=()=>readFile(new URL('../launcher/modern-shell.css',import.meta.url),'utf8');
const html=()=>readFile(new URL('../launcher/index.html',import.meta.url),'utf8');

test('layout calibration isolates hero, category, dock and media shelves from old cinematic positioning',async()=>{
 const styles=await css();
 for(const selector of [
  '#scene #home-content>.jellyfin-feature .jf-scrim',
  '#scene #home-content #apps-dock',
  '#scene #home-content #apps-dock #grid',
  '#scene #home-content #apps-dock #grid .tile',
  '#scene #home-content #osphere-rails',
  '#scene footer'
 ]) assert.ok(styles.includes(selector),selector);
 assert.match(styles,/legacy-rule quarantine/);
 assert.match(styles,/position:absolute!important;top:0!important;left:0!important;right:auto!important;bottom:0!important/);
 assert.match(styles,/overflow-x:auto!important;overflow-y:hidden!important/);
});

test('layout calibration includes dense 720p rules, fallbacks and larger desktop geometry',async()=>{
 const styles=await css();
 assert.match(styles,/@media\(max-height:870px\)/);
 assert.match(styles,/@media\(max-width:1100px\)/);
 assert.match(styles,/@media\(max-height:670px\)/);
 assert.match(styles,/height:130px!important;min-height:130px!important;max-height:130px!important/);
 assert.match(styles,/height:106px!important;min-height:106px!important;max-height:106px!important/);
 assert.match(styles,/padding:68px var\(--os-content-end\) 20px var\(--os-content-start\)!important/);
 assert.match(styles,/font-size:42px!important;font-size:clamp\(/);
});

test('calibrated shell retains same seven theme IDs, physical remote navigation and Jellyfin fallback',async()=>{
 const styles=await css();const markup=await html();
 const js=await readFile(new URL('../launcher/modern-shell.js',import.meta.url),'utf8');
 for(const name of ['cinematic','minimal','glass','entertainment','neon','retro','family'])assert.ok(styles.includes('theme-'+name));
 for(const marker of ['class="os-rail"','id="apps-dock"','id="osphere-rails"','id="jf-open"'])assert.ok(markup.includes(marker));
 assert.match(js,/addEventListener\('keydown'/);
 assert.match(js,/window\.OSphereLaunchJellyfin/);
 assert.doesNotMatch(markup,/<video[\s>]/i);
});

test('Minimal OLED cannot reset modern shell to fullscreen zero-padding',async()=>{
 const styles=await css();
 const rule=Array.from(styles.matchAll(/body\.ui2\.os-modern\.theme-minimal #scene\{[\s\S]*?\}/g)).find(x=>x[0].includes('padding:68px'));
 assert.ok(rule,'Missing OLED safe-area override');
 assert.match(rule[0],/padding:68px var\(--os-content-end\) 20px var\(--os-content-start\)!important/);
 assert.match(styles,/body\.ui2\.os-modern\.theme-minimal #scene\{\s*padding-top:56px!important/);
});
