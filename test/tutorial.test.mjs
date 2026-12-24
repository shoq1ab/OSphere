import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const html = await readFile(new URL('../public/index.html',import.meta.url),'utf8');
const js = await readFile(new URL('../public/app.js',import.meta.url),'utf8');
const css = await readFile(new URL('../public/styles.css',import.meta.url),'utf8');
test('Beginner tutorial contains 4 visual steps and a clear Mac EACCES fix',()=>{
 for(const phrase of ['Get your TV ready','Install LG tools on your computer','Connect your TV','Check setup & install an app','npm install -g @webos-tools/cli','mkdir -p', 'npm config set prefix', 'source ~/.zshrc', 'Don\'t run npm with sudo'])assert.ok(html.includes(phrase),phrase);
 assert.equal((html.match(/class="guide-step-card"/g)||[]).length,4);
 assert.equal((html.match(/class="guide-art"/g)||[]).length,3);
 assert.ok(html.includes('data-copy="echo &#39;export PATH='));
});
test('Platform controls only update instructions and existing pairing command copy is retained',()=>{
 for(const phrase of ['setGuidePlatform','guide-eacces','hub-key-command','hub-copy-key','navigator.clipboard.writeText'])assert.ok(js.includes(phrase),phrase);
 assert.ok(css.includes('.guide-timeline'));
});
