import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const html=fs.readFileSync(new URL('../public/index.html',import.meta.url),'utf8');
const js=fs.readFileSync(new URL('../public/app.js',import.meta.url),'utf8');
test('beginner pairing sequence covers register list key and verification',()=>{for(const x of ['ares-setup-device --list','hub-walk-host','hub-walk-alias','hub-key-command','hub-test-command','Connection not working?'])assert.ok(html.includes(x),x)});
test('chosen alias and host update walk-through',()=>{for(const x of ["$('hub-walk-alias').textContent=name","$('hub-walk-host').textContent=host"])assert.ok(js.includes(x),x)});
test('private passphrase not collected by form',()=>assert.ok(!html.includes('id="hub-passphrase"')));
