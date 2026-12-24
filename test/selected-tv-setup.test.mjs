import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const js=await readFile(new URL('../public/app.js',import.meta.url),'utf8');
const html=await readFile(new URL('../public/index.html',import.meta.url),'utf8');
test('Developer setup is read-only and follows Current TV, not a second TV picker',()=>{
 assert.match(html,/<select id="hub-setup-tv" disabled/);
 assert.match(js,/function syncDeveloperSetupSelection\(\)/);
 assert.match(js,/selector\.replaceChildren\(option\)/);
 assert.match(js,/selector\.disabled=true/);
 assert.match(js,/selector\.dispatchEvent\(new Event\('change'\)\)/);
 assert.doesNotMatch(js,/const previous=setupTv\.value;setupTv\.replaceChildren/);
});
test('Current TV selection and registration updates refresh setup display',()=>{
 assert.match(js,/sessionStorage\.setItem\('osphere\.activeTvId',activeTvId\);\s*syncDeveloperSetupSelection\(\)/);
 assert.match(js,/sessionStorage\.setItem\('osphere\.activeTvId',id\);\s*syncDeveloperSetupSelection\(\)/);
 assert.match(js,/await loadActiveTvList\(preferredHost\);/);
 assert.match(js,/if\(r\.ready && getActiveTv\(\)\?\.id===tv\.id/);
});
