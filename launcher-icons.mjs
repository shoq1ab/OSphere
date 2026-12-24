import {createHash,randomUUID} from 'node:crypto';
import {mkdir,readFile,rm,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {renameWithRetry} from './server/fs-util.mjs';
import {deflateSync} from 'node:zlib';

export const APP_ICON_SIZE=256;
export const APP_ICON_REQUEST_LIMIT=360000;
const pixelBytes=APP_ICON_SIZE*APP_ICON_SIZE*4;
const signature=Buffer.from([137,80,78,71,13,10,26,10]);

export function validIconRef(ref){
 return typeof ref==='string'&&/^[a-f0-9]{64}$/.test(ref);
}
function hash(bytes){return createHash('sha256').update(bytes).digest('hex');}
function tvIconDir(root,tvId){
 if(typeof tvId!=='string'||!/^[0-9a-f-]{36}$/i.test(tvId))throw Error('Invalid TV');
 return join(root,tvId);
}

const crcTable=Uint32Array.from({length:256},(_,value)=>{
 for(let bit=0;bit<8;bit++)value=value&1?(value>>>1)^0xedb88320:value>>>1;
 return value;
});
function pngChunk(type,data){
 const chunk=Buffer.alloc(data.length+12);
 chunk.writeUInt32BE(data.length,0);
 chunk.write(type,4,'ascii');
 data.copy(chunk,8);
 let crc=0xffffffff;
 for(let offset=4;offset<chunk.length-4;offset++)crc=(crc>>>8)^crcTable[(crc^chunk[offset])&255];
 chunk.writeUInt32BE((crc^0xffffffff)>>>0,chunk.length-4);
 return chunk;
}

// Local Control decodes the selected PNG in the browser. Encoding only its bounded
// pixel buffer here keeps file metadata and untrusted compressed streams out of IPKs.
export function encodeAppIcon(encoded){
 if(typeof encoded!=='string'||encoded.length!==4*Math.ceil(pixelBytes/3))throw Error('Invalid 256 × 256 icon pixels.');
 const pixels=Buffer.from(encoded,'base64');
 if(pixels.length!==pixelBytes||pixels.toString('base64')!==encoded)throw Error('Invalid 256 × 256 icon pixels.');
 const header=Buffer.alloc(13);
 header.writeUInt32BE(APP_ICON_SIZE,0);
 header.writeUInt32BE(APP_ICON_SIZE,4);
 header[8]=8;
 header[9]=6; // RGBA, eight bits per channel.
 const stride=APP_ICON_SIZE*4;
 const scanlines=Buffer.alloc((stride+1)*APP_ICON_SIZE);
 for(let row=0;row<APP_ICON_SIZE;row++){
  pixels.copy(scanlines,row*(stride+1)+1,row*stride,(row+1)*stride);
 }
 return Buffer.concat([signature,pngChunk('IHDR',header),pngChunk('IDAT',deflateSync(scanlines)),pngChunk('IEND',Buffer.alloc(0))]);
}

export async function readAppIcon(root,tvId,ref){
 if(!validIconRef(ref))return null;
 let bytes;
 try{bytes=await readFile(join(tvIconDir(root,tvId),ref+'.png'));}
 catch(error){
  if(['ENOENT','ENOTDIR','EISDIR','EACCES','EPERM'].includes(error.code))return null;
  throw error;
 }
 return hash(bytes)===ref?bytes:null;
}
export async function saveAppIcon(root,tvId,pixels){
 const png=encodeAppIcon(pixels),icon=hash(png);
 if(await readAppIcon(root,tvId,icon))return icon;
 const dir=tvIconDir(root,tvId),file=join(dir,icon+'.png');
 // Two uploads of the same picture race for one content-addressed file.
 // Share the write instead of renaming over a file Windows still holds open.
 const key=file;
 if(pendingSaves.has(key))return pendingSaves.get(key);
 const job=(async()=>{
  const temp=file+'.tmp-'+randomUUID();
  await mkdir(dir,{recursive:true});
  try{
   await writeFile(temp,png,{mode:0o600});
   try{await renameWithRetry(temp,file);}
   catch(error){
    // Another process wrote the identical bytes first: that is success.
    if(await readAppIcon(root,tvId,icon))return icon;
    throw error;
   }
  }finally{
   await rm(temp,{force:true});
  }
  return icon;
 })();
 pendingSaves.set(key,job);
 try{return await job;}finally{pendingSaves.delete(key);}
}
const pendingSaves=new Map();
