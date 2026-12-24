import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {server} from '../server.mjs';
const html=await readFile(new URL('../public/index.html',import.meta.url),'utf8');
const js=await readFile(new URL('../public/tutorial-progress.js',import.meta.url),'utf8');
test('progress checklist has six preparation checkboxes and four main stages',()=>{
  assert.equal((html.match(/data-tv-ready="[0-5]"/g)||[]).length,6);
  assert.equal((html.match(/data-progress-step="[0-3]"/g)||[]).length,4);
  assert.ok(html.includes('id="tutorial-resume"'));
  assert.ok(html.includes('id="tutorial-progress-bar"'));
  assert.ok(html.includes('src="/tutorial-progress.js"'));
});
test('progress is isolated by selected TV and stores no password or pairing key',()=>{
  assert.match(js,/localStorage/);assert.match(js,/chooser\.value/);
  assert.match(js,/state\.tvReady/);assert.match(js,/Start over/);
  assert.doesNotMatch(js,/getkey|ssh-key|passphrase|password/i);
});
test('progress script is served as JavaScript by the server',async()=>{
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  try {const port=server.address().port;const res=await fetch(`http://127.0.0.1:${port}/tutorial-progress.js`);
    assert.equal(res.status,200);assert.match(res.headers.get('content-type'),/javascript/);
    assert.match(await res.text(),/tutorial-progress/);
  }finally{await new Promise(resolve=>server.close(resolve));}
});
