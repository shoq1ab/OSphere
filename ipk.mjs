import { gunzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';

const MAX_IPK_BYTES = 32 * 1024 * 1024;
function parseTar(buf, maxEntries=100){
  const entries=[];let offset=0;
  while(offset+512<=buf.length && entries.length<maxEntries){
    const head=buf.subarray(offset,offset+512);
    if(head.every(x=>x===0))break;
    const name=head.subarray(0,100).toString('utf8').replace(/\0.*$/,'');
    const oct=head.subarray(124,136).toString('ascii').replace(/\0.*$/,'').trim();
    if(!/^[0-7]+$/.test(oct))throw Error('Invalid package archive metadata');
    const len=parseInt(oct,8);if(len>buf.length-offset-512)throw Error('Truncated package archive');
    entries.push({name,type:String.fromCharCode(head[156]||48),data:buf.subarray(offset+512,offset+512+len)});
    offset+=512+Math.ceil(len/512)*512;
  }
  return entries;
}
function arMembers(buf){
  if(!Buffer.isBuffer(buf)||buf.length<8||buf.subarray(0,8).toString('ascii')!=='!<arch>\n')throw Error('This is not a standard webOS IPK package');
  const members=[];let offset=8;
  while(offset+60<=buf.length){
    const header=buf.subarray(offset,offset+60);
    if(header.subarray(58,60).toString('ascii')!=='`\n')throw Error('Invalid IPK archive header');
    const name=header.subarray(0,16).toString('ascii').trim().replace(/\/$/,'');
    const length=Number(header.subarray(48,58).toString('ascii').trim());
    if(!Number.isSafeInteger(length)||length<0||offset+60+length>buf.length)throw Error('IPK archive is incomplete');
    members.push({name,data:buf.subarray(offset+60,offset+60+length)});
    offset+=60+length+(length%2);
  }
  if(offset!==buf.length)throw Error('Invalid trailing IPK data');
  return members;
}
export function inspectIpk(buffer,originalName='app.ipk'){
  if(!Buffer.isBuffer(buffer)||buffer.length<128||buffer.length>MAX_IPK_BYTES)throw Error('IPK size must be between 128 bytes and 32 MB');
  if(typeof originalName!=='string'||originalName.length>160||!/^[a-zA-Z0-9][a-zA-Z0-9._ ()+\-]*\.ipk$/i.test(originalName))throw Error('Choose a .ipk file with a standard filename');
  const members=arMembers(buffer);const names=members.map(m=>m.name);
  if(!names.includes('control.tar.gz')||!names.includes('data.tar.gz'))throw Error('Missing webOS package sections (control.tar.gz or data.tar.gz)');
  const control=members.find(m=>m.name==='control.tar.gz');let files;
  try{files=parseTar(gunzipSync(control.data,{maxOutputLength:2*1024*1024}));}catch{throw Error('Cannot inspect package control information');}
  const entry=files.find(f=>/^\.?\/?control$/.test(f.name));
  if(!entry)throw Error('Missing package control metadata');
  const text=entry.data.toString('utf8');
  const read=key=>(text.match(new RegExp('^'+key+':\\s*(.+)$','mi'))||[])[1]?.trim()||null;
  const appId=read('Package'),version=read('Version');
  if(!appId||!version||!/^[a-zA-Z0-9][a-zA-Z0-9._-]{2,140}$/.test(appId)||version.length>70)throw Error('Invalid package identifier or version');
  const scripts=files.filter(f=>/(?:^|\/)(preinst|postinst|prerm|postrm)$/.test(f.name)).map(f=>f.name);
  return {filename:originalName,size:buffer.length,sha256:createHash('sha256').update(buffer).digest('hex'),appId,version,contents:names,hasInstallScripts:scripts.length>0,warnings:[...scripts.length?['Package contains installation/removal scripts. Review its source carefully.']:[], 'File structure checks cannot establish that an app is trustworthy or compatible with your TV.']};
}
export {MAX_IPK_BYTES};

/** Verify our own built launcher, including the actual data.tar.gz contents.
 * The generic App Hub inspector above deliberately does not trust package files.
 */
export function verifyLauncherIpk(buffer,{appId='com.afs.oledlauncher',version,artwork=null,layoutScript=null,inventoryScript=null,customIcons=null,requireHomeCategory=false,expectedPermissions=null}={}){
  const info=inspectIpk(buffer,'OSphere-Launcher.ipk');
  if(info.appId!==appId||info.version!==version)throw Error('Launcher package identity/version does not match the requested build');
  const member=arMembers(buffer).find(x=>x.name==='data.tar.gz');
  if(!member)throw Error('Launcher package data is missing');
  let files;
  try{files=parseTar(gunzipSync(member.data,{maxOutputLength:48*1024*1024}),600);}catch{throw Error('Launcher package data could not be verified');}
  // webOS packages normally store app files under usr/palm/applications/<id>/,
  // not at tar root. Match the final filename within this already validated
  // single-app package so legitimate ares-package archives are accepted.
  const byName=new Map(files.filter(f=>f.type==='0'||f.type==='\0').map(f=>[f.name.split('/').pop(),f.data]));
  for(const name of ['appinfo.json','index.html','app.js','style.css','ui2.css','ui3.css','easy-read.css','appearance.js','media.js','layout.js','jellyfin-config.js','direct-jellyfin.js']){
    if(!byName.has(name))throw Error('Launcher IPK missing '+name);
  }
  if(layoutScript!==null&&byName.get('layout.js').toString('utf8')!==layoutScript)throw Error('Launcher layout changed during packaging');
  if(inventoryScript!==null){
    for(const name of ['app-library.js','app-library.css','favorites.js','app-icons.js','kids-shelf.js','provider-clients.js','media-sources.js','theme-runtime.js','media-runtime.js','profile-pin.js','sjcl.js','osphere-minimal.css','minimal-ember.jpg','minimal-clock.woff','MINIMAL-CLOCK-LICENSE.txt','minimal-liquid.jpg','minimal-white.jpg','minimal-obsidian.jpg','minimal-spatial.jpg','jellyfin-formats.js','jellyfin-controls.js','jellyfin-player.js','jellyfin-player.css','jellyfin-library.js','jellyfin-library.css','reference-themes.css','reference-adult.jpg','reference-kids.jpg'])if(!byName.has(name))throw Error('Launcher IPK missing '+name);
    if(byName.get('app-inventory.js')?.toString('utf8')!==inventoryScript)throw Error('TV app inventory changed during packaging');
  }
  if(customIcons!==null){
    const packaged=new Map();
    for(const file of files){
      const match=/(?:^|\/)custom-app-icons\/(.+)$/.exec(file.name);
      if(!match||(file.type!=='0'&&file.type!=='\0'))continue;
      if(packaged.has(match[1]))throw Error('Launcher IPK contains a duplicate custom app icon');
      packaged.set(match[1],file.data);
    }
    if(packaged.size!==customIcons.size)throw Error('Launcher IPK custom app icon count does not match the build');
    for(const [name,bytes] of customIcons){
      if(!packaged.get(name)?.equals(bytes))throw Error('Launcher IPK custom app icon missing or altered: '+name);
    }
  }
  let manifest;
  try{manifest=JSON.parse(byName.get('appinfo.json').toString('utf8'));}catch{throw Error('Invalid launcher appinfo.json');}
  if(manifest.id!==appId||manifest.version!==version)throw Error('Launcher manifest changed during packaging');
  const declaresHomeCategory=Array.isArray(manifest.appCategory)&&manifest.appCategory.includes('home');
  if(requireHomeCategory&&!declaresHomeCategory)throw Error('Launcher IPK is missing the Home category required by Home Chooser');
  // A declared splash image that is missing from the package would leave the TV without launch feedback.
  if(manifest.splashBackground!==undefined){
    const splash=typeof manifest.splashBackground==='string'?byName.get(manifest.splashBackground.split('/').pop()):null;
    if(!splash||!splash.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])))throw Error('Launcher IPK is missing its splash screen image');
  }
  if(expectedPermissions!==null&&JSON.stringify(manifest.requiredPermissions)!==JSON.stringify(expectedPermissions))throw Error('Launcher permissions changed during packaging');
  const packaged=byName.get('media-hero.jpg')||null;
  if(artwork){
    if(!packaged||!packaged.equals(artwork))throw Error('Jellyfin artwork missing or altered in the packaged IPK');
  } else if(packaged){
    throw Error('Unexpected old Jellyfin artwork was included in the IPK');
  }
  return {appId,version,declaresHomeCategory,hasArtwork:!!packaged,files:byName.size,sha256:info.sha256};
}
