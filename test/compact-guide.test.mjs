import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {server} from '../server.mjs';
const html=await readFile(new URL('../public/index.html', import.meta.url),'utf8');
const progress=await readFile(new URL('../public/tutorial-progress.js', import.meta.url),'utf8');
const app=await readFile(new URL('../public/app.js', import.meta.url),'utf8');
const css=await readFile(new URL('../public/styles.css', import.meta.url),'utf8');
test('brief TV and pairing wizard navigation',()=>{
  assert.match(html,/id="tv-mini-nav"/);
  assert.equal((html.match(/data-tv-ready="[0-5]"/g)||[]).length,6);
  assert.match(progress,/showReadyPage/);
  assert.match(progress,/showPairingPage/);
  assert.match(css,/\.tv-ready-step\[hidden\]/);
  assert.match(css,/\.pairing-step\[hidden\]/);
});
test('tool checking and pairing have distinct actions and visible outcomes',()=>{
  assert.match(html,/id="hub-check-tools"/);
  assert.match(html,/id="hub-test-pairing"/);
  assert.match(app,/Check LG tools/);
  assert.match(app,/Testing connection…/);
  assert.match(app,/Checked \$\{new Date\(\)\.toLocaleTimeString\(\)\}/);
});
test('pairing endpoint rejects unknown TV and invalid alias without invoking cli',async()=>{
  await new Promise(done=>server.listen(0,'127.0.0.1',done));
  try{
    const p=server.address().port;
    for(const payload of [{host:'8.8.8.8',alias:'test'},{host:'192.168.4.36',alias:'../../bad'}]){
      const r=await fetch(`http://127.0.0.1:${p}/api/app-hub/test-pairing`,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(payload)});
      assert.equal(r.status,400);
    }
  }finally{await new Promise(done=>server.close(done));}
});
