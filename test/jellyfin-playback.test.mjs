import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const read=(path)=>readFile(new URL(path,new URL('../',import.meta.url)),'utf8');
test('hero uses the paired OSphere player and retains the official app fallback',async()=>{
 const direct=await read('./launcher/direct-jellyfin.js');
 assert.match(direct,/openIntegrated\(featured,this\)/);
 assert.match(direct,/!kidsMode&&\(!profiles\|\|profiles\.adult\(\)\)/);
 assert.match(await read('./launcher/jellyfin-controls.js'),/Open Jellyfin app/);
 assert.match(direct,/function handoffPlayback\(/);
 assert.match(direct,/function launchJellyfin\(/);
 assert.doesNotMatch(direct,/document\.createElement\('video'\)/);
 assert.doesNotMatch(direct,/stream\.mp4|api_key=/);
});
test('remote handoff is guarded and resumes if a suitable session exists',async()=>{
 const direct=await read('./launcher/direct-jellyfin.js');
 assert.match(direct,/activeWithinSeconds=300/);
 assert.match(direct,/SupportsRemoteControl===true/);
 assert.match(direct,/SupportsMediaControl===true/);
 assert.match(direct,/matches\.length!==1/);
 assert.match(direct,/playCommand=PlayNow/);
 assert.match(direct,/startPositionTicks/);
 assert.match(direct,/function finish\(\)/);
});
