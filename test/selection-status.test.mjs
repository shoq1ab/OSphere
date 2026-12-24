import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const code = await readFile(new URL('../public/app.js', import.meta.url),'utf8');
const html = await readFile(new URL('../public/index.html', import.meta.url),'utf8');
const css = await readFile(new URL('../public/styles.css', import.meta.url),'utf8');
test('the registered TV selector is updated after setup and manual/discovery adds',()=>{
 assert.match(code,/async function syncRegisteredTvs/);
 assert.match(code,/await syncRegisteredTvs\(setupState\.host\)/);
 assert.match(code,/await syncRegisteredTvs\(device\.host\)/);
 assert.match(code,/await syncRegisteredTvs\(host\)/);
});
test('connection badge clearly differentiates reachability from successful pairing',()=>{
 assert.match(code,/TV reachable/);
 assert.match(code,/Pairing has not been checked/);
 assert.match(code,/TV connected and scanned/);
 assert.match(css,/\.status-card\.reachable \.status-dot/);
 assert.match(css,/\.status-card\.connected \.status-dot/);
 assert.match(html,/id="connectionstatus"/);
});
