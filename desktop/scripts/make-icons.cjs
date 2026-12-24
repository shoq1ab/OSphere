// Regenerate the desktop app icons in desktop/build/ from the OSphere orbit mark.
// Run from desktop/: npm run icons
// Writes icon.png (1024 px), icon.ico (Windows, 16-256 px) and icon.icns (macOS, 16-1024 px).
const {app,BrowserWindow}=require('electron');
const {writeFileSync,mkdirSync}=require('node:fs');
const {join}=require('node:path');

const output=join(__dirname,'..','build');

// inset: empty margin around the tile, as a share of the canvas. macOS icons
// keep Apple's ~10% grid margin; Windows icons fill more of the small sizes.
function iconSvg(inset){
 const size=1024,edge=Math.round(size*inset),tile=size-edge*2,radius=Math.round(tile*0.225);
 const scale=tile*0.74/32,offset=size/2-16*scale;
 return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}">
 <defs>
  <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
   <stop offset="0" stop-color="#2b2f55"/><stop offset="1" stop-color="#0e101a"/>
  </linearGradient>
  <linearGradient id="mark" x1="0" y1="0" x2="1" y2="1">
   <stop offset="0" stop-color="#d4ddff"/><stop offset="1" stop-color="#8ea4ff"/>
  </linearGradient>
 </defs>
 <rect x="${edge}" y="${edge}" width="${tile}" height="${tile}" rx="${radius}" fill="url(#bg)"/>
 <rect x="${edge+4}" y="${edge+4}" width="${tile-8}" height="${tile-8}" rx="${radius-4}" fill="none" stroke="#ffffff" stroke-opacity=".08" stroke-width="8"/>
 <g transform="translate(${offset} ${offset}) scale(${scale})" fill="none" stroke="url(#mark)" stroke-linecap="round">
  <circle cx="16" cy="16" r="9" stroke-width="2.5"/>
  <ellipse cx="16" cy="16" rx="15" ry="6" stroke-width="1.6" transform="rotate(-36 16 16)"/>
  <circle cx="26.5" cy="7.5" r="2" fill="#d4ddff" stroke="none"/>
 </g>
</svg>`;
}

async function render(window,svg,sizes){
 const url='data:image/svg+xml;base64,'+Buffer.from(svg).toString('base64');
 const images=await window.webContents.executeJavaScript(`(async()=>{
  const image=new Image();image.src=${JSON.stringify(url)};await image.decode();
  return ${JSON.stringify(sizes)}.map(size=>{
   const canvas=document.createElement('canvas');canvas.width=canvas.height=size;
   const context=canvas.getContext('2d');context.imageSmoothingQuality='high';
   context.drawImage(image,0,0,size,size);
   const rgba=Array.from(context.getImageData(0,0,size,size).data);
   return {size,png:canvas.toDataURL('image/png').split(',')[1],rgba};
  });
 })()`);
 return new Map(images.map(({size,png,rgba})=>[size,{png:Buffer.from(png,'base64'),rgba:Uint8Array.from(rgba)}]));
}

// Windows sizes below 256 px use 32-bit BMP entries for the widest tool support.
function ico(images){
 const entries=[...images.entries()].sort((a,b)=>a[0]-b[0]).map(([size,{png,rgba}])=>{
  if(size>=256)return {size,data:png};
  const mask=Math.ceil(size/32)*4*size;
  const data=Buffer.alloc(40+size*size*4+mask);
  data.writeUInt32LE(40,0);data.writeInt32LE(size,4);data.writeInt32LE(size*2,8);
  data.writeUInt16LE(1,12);data.writeUInt16LE(32,14);data.writeUInt32LE(size*size*4+mask,20);
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
   const from=(y*size+x)*4,to=40+((size-1-y)*size+x)*4;
   data[to]=rgba[from+2];data[to+1]=rgba[from+1];data[to+2]=rgba[from];data[to+3]=rgba[from+3];
  }
  return {size,data};
 });
 const header=Buffer.alloc(6+entries.length*16);
 header.writeUInt16LE(1,2);header.writeUInt16LE(entries.length,4);
 let offset=header.length;
 entries.forEach(({size,data},index)=>{
  const at=6+index*16;
  header[at]=size>=256?0:size;header[at+1]=size>=256?0:size;
  header.writeUInt16LE(1,at+4);header.writeUInt16LE(32,at+6);
  header.writeUInt32LE(data.length,at+8);header.writeUInt32LE(offset,at+12);
  offset+=data.length;
 });
 return Buffer.concat([header,...entries.map(entry=>entry.data)]);
}

function icns(images){
 const types=[['icp4',16],['icp5',32],['ic11',32],['ic12',64],['ic07',128],['ic13',256],['ic08',256],['ic14',512],['ic09',512],['ic10',1024]];
 const chunks=types.map(([type,size])=>{
  const png=images.get(size).png,head=Buffer.alloc(8);
  head.write(type,0,'ascii');head.writeUInt32BE(png.length+8,4);
  return Buffer.concat([head,png]);
 });
 const head=Buffer.alloc(8);
 head.write('icns',0,'ascii');head.writeUInt32BE(8+chunks.reduce((sum,chunk)=>sum+chunk.length,0),4);
 return Buffer.concat([head,...chunks]);
}

app.whenReady().then(async()=>{
 const window=new BrowserWindow({show:false,webPreferences:{sandbox:true}});
 await window.loadURL('data:text/html,<!doctype html><title>icons</title>');
 const mac=await render(window,iconSvg(0.098),[16,32,64,128,256,512,1024]);
 const windows=await render(window,iconSvg(0.035),[16,24,32,48,64,128,256]);
 mkdirSync(output,{recursive:true});
 writeFileSync(join(output,'icon.png'),mac.get(1024).png);
 writeFileSync(join(output,'icon.icns'),icns(mac));
 writeFileSync(join(output,'icon.ico'),ico(windows));
 writeFileSync(join(output,'icon.svg'),iconSvg(0.098));
 console.log('Wrote icon.png, icon.icns, icon.ico and icon.svg to',output);
 app.quit();
}).catch(error=>{console.error(error);app.exit(1);});
