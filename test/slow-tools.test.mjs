import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,readFile,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {TOOL_CHECK_TIMEOUT,toolAvailable} from '../doctor-checks.mjs';

test('a slow LG tool is found, while a missing one is reported quickly',async t=>{
 const dir=await mkdtemp(join(tmpdir(),'osphere-tools-'));
 const previous=process.env.OSPHERE_BUNDLED_WEBOS_TOOLS;
 t.after(async()=>{
  if(previous===undefined)delete process.env.OSPHERE_BUNDLED_WEBOS_TOOLS;else process.env.OSPHERE_BUNDLED_WEBOS_TOOLS=previous;
  await rm(dir,{recursive:true,force:true,maxRetries:5,retryDelay:100});
 });
 const bin=join(dir,'@webos-tools','cli','bin');
 await mkdir(bin,{recursive:true});
 await writeFile(join(bin,'ares-slowtest.js'),'setTimeout(()=>process.exit(0),1500);');
 process.env.OSPHERE_BUNDLED_WEBOS_TOOLS=dir;
 assert.equal(await toolAvailable('ares-slowtest',dir,{timeout:300}),false);
 assert.equal(await toolAvailable('ares-slowtest',dir),true);
 const started=Date.now();
 assert.equal(await toolAvailable('ares-missingtest',dir),false);
 assert.ok(Date.now()-started<5000);
});

test('every LG tool check shares the longer limit',async()=>{
 assert.ok(TOOL_CHECK_TIMEOUT>=60000);
 const routes=await readFile(new URL('../server/routes/developer.mjs',import.meta.url),'utf8');
 assert.equal(routes.match(/\['--version'\],TOOL_CHECK_TIMEOUT\)/g).length,2);
 assert.doesNotMatch(routes,/\['--version'\],\d/);
});
