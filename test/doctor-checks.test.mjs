import test from 'node:test';
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {runDoctorChecks,atLeastVersion,REQUIRED_TOOLS} from '../doctor-checks.mjs';

const root=resolve(fileURLToPath(new URL('..',import.meta.url)));
const fake=over=>({root,dataRoot:root,nodeVersion:'22.1.0',platform:'win32',
 hasTool:async()=>true,interfaces:()=>[{name:'Wi-Fi',address:'192.168.1.5'}],exists:async()=>true,canWrite:async()=>true,...over});

test('version comparison handles major, minor and patch',()=>{
 assert.equal(atLeastVersion('20.19.0','20.19.0'),true);
 assert.equal(atLeastVersion('20.18.9','20.19.0'),false);
 assert.equal(atLeastVersion('26.0.0','20.19.0'),true);
 assert.equal(atLeastVersion('18','20.19.0'),false);
});

test('a ready computer passes every check',async()=>{
 const result=await runDoctorChecks(fake());
 assert.equal(result.ready,true);
 assert.deepEqual(result.missingTools,[]);
 assert.ok(result.checks.every(check=>check.ok&&check.fix===null));
 assert.equal(result.checks.filter(check=>check.id.startsWith('tool:')).length,REQUIRED_TOOLS.length);
});

test('missing LG tools give the platform install command as the fix',async()=>{
 const result=await runDoctorChecks(fake({hasTool:async tool=>tool!=='ares-novacom'&&tool!=='ares-package'}));
 assert.equal(result.ready,false);
 assert.deepEqual(result.missingTools.sort(),['ares-novacom','ares-package']);
 assert.equal(result.installCommand,'npm.cmd install -g @webos-tools/cli');
 const novacom=result.checks.find(check=>check.id==='tool:ares-novacom');
 assert.match(novacom.fix,/npm\.cmd install -g @webos-tools\/cli/);
 const mac=await runDoctorChecks(fake({platform:'darwin',hasTool:async()=>false}));
 assert.equal(mac.installCommand,'npm install -g @webos-tools/cli');
});

test('old Node, no network, missing files and read-only data are explained',async()=>{
 const result=await runDoctorChecks(fake({nodeVersion:'18.20.0',interfaces:()=>[],exists:async path=>!path.endsWith('app.js'),canWrite:async()=>false}));
 const by=id=>result.checks.find(check=>check.id===id);
 assert.equal(by('node').ok,false);assert.match(by('node').fix,/nodejs\.org/);
 assert.equal(by('network').ok,false);assert.equal(by('network').required,false);
 assert.equal(by('launcher').ok,false);assert.match(by('launcher').detail,/launcher\/app\.js/);
 assert.equal(by('data').ok,false);
 assert.equal(result.ready,false);
});

test('a missing network adapter alone does not block setup',async()=>{
 const result=await runDoctorChecks(fake({interfaces:()=>{throw Error('boom');}}));
 assert.equal(result.ready,true);
 assert.equal(result.checks.find(check=>check.id==='network').ok,false);
});
