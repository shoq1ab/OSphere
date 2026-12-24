import {serverSource} from '../scripts/source-files.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const load = path => readFile(new URL(path,new URL('../',import.meta.url)), 'utf8');
test('App Hub provides exact official CLI install and verify commands', async()=>{
  const html=await load('./public/index.html');
  assert.match(html,/npm install -g @webos-tools\/cli/);
  assert.match(html,/ares -V/);
  assert.match(html,/ares-setup-device/);
  assert.match(html,/ares-novacom --device livingroomCX --getkey/);
  assert.match(html,/ares-device --system-info --device livingroomCX/);
  assert.match(html,/Key Server/);
  assert.match(html,/id="hub-setup-tv"/);
});
test('App Hub detects tools and copies commands without executing them',async()=>{
  const js=await load('./public/app.js');
  const server=await serverSource();
  assert.match(js,/updateSetupCommands\(\)/);
  assert.match(js,/navigator\.clipboard\.writeText/);
  assert.match(server,/ares-novacom/);
  assert.match(server,/ares-device/);
});
