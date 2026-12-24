import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readdir,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {inflateSync} from 'node:zlib';
import {APP_ICON_SIZE,encodeAppIcon,readAppIcon,saveAppIcon,validIconRef} from '../launcher-icons.mjs';

const size=APP_ICON_SIZE;
const rgba=Buffer.alloc(size*size*4);
rgba.set([0x12,0x89,0xb4,0x58],size*4);
const payload=rgba.toString('base64');

test('icon normalization produces a fixed RGBA PNG and excludes arbitrary compressed input',()=>{
 const png=encodeAppIcon(payload);
 assert.deepEqual([...png.subarray(0,8)],[137,80,78,71,13,10,26,10]);
 assert.equal(png.toString('ascii',12,16),'IHDR');
 assert.equal(png.readUInt32BE(16),size);
 assert.equal(png.readUInt32BE(20),size);
 assert.equal(png[25],6);
 const compressed=png.subarray(41,41+png.readUInt32BE(33));
 const decoded=inflateSync(compressed);
 assert.deepEqual([...decoded.subarray(size*4+2,size*4+6)],[0x12,0x89,0xb4,0x58]);
 assert.throws(()=>encodeAppIcon(png.toString('base64')),/Invalid 256/);
 assert.throws(()=>encodeAppIcon(payload.slice(0,-1)+'!'),/Invalid 256/);
});

test('icon files are immutable per TV and a damaged file is treated as missing',async t=>{
 const folder=await mkdtemp(join(tmpdir(),'osphere-icons-'));
 t.after(()=>rm(folder,{recursive:true,force:true}));
 const a='11111111-1111-4111-8111-111111111111',b='22222222-2222-4222-8222-222222222222';
 const [first,second]=await Promise.all([saveAppIcon(folder,a,payload),saveAppIcon(folder,a,payload)]);
 assert.equal(validIconRef(first),true);
 assert.equal(first,second);
 assert.deepEqual(await readdir(join(folder,a)),[first+'.png']);
 assert.deepEqual(await readAppIcon(folder,a,first),encodeAppIcon(payload));
 assert.equal(await readAppIcon(folder,b,first),null);
 assert.equal(await readAppIcon(folder,a,'../escape'),null);
 await writeFile(join(folder,a,first+'.png'),'not a PNG');
 assert.equal(await readAppIcon(folder,a,first),null);
 await saveAppIcon(folder,a,payload);
 assert.deepEqual(await readAppIcon(folder,a,first),encodeAppIcon(payload));
});
