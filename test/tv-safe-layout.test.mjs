import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const html=readFileSync(new URL('../launcher/index.html',import.meta.url),'utf8');
const css=readFileSync(new URL('../launcher/tv-safe.css',import.meta.url),'utf8');
const js=readFileSync(new URL('../launcher/modern-shell.js',import.meta.url),'utf8');
test('TV-safe stylesheet is loaded and the launcher has no category bar',()=>{
 assert.match(html,/modern-shell\.css[^\n]+tv-safe\.css/);
 assert.doesNotMatch(html,/os-categories|data-category=/);
 assert.doesNotMatch(js,/os-category|categoryAction/);
});
test('TV safe CSS uses literal widths and protects main content from fixed rail',()=>{
 assert.match(css,/padding:55px 3\.5% 18px 12\.5%!important/);
 assert.match(css,/\.os-rail\{/);
 assert.match(css,/\.os-rail-grid\{[^}]*display:flex!important/s);
 assert.doesNotMatch(css,/clamp\(|grid-template-columns|var\(--os-content-start\)/);
});
