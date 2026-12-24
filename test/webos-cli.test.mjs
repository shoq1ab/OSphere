import test from 'node:test';
import assert from 'node:assert/strict';
import {join} from 'node:path';
import {webosInvocation,webosSetupMessage} from '../webos-cli.mjs';

test('Windows launches the npm webOS packager without a command shell',()=>{
 const app=String.raw`D:\TV App\OSphere`;
 const node=String.raw`C:\Program Files\nodejs\node.exe`;
 const prefix=String.raw`D:\Command Tools\global`;
 const script=prefix+String.raw`\node_modules\@webos-tools\cli\bin\ares-package.js`;
 const args=['--no-minify','-o',app+String.raw`\dist`,app+String.raw`\launcher-staging`];
 assert.deepEqual(webosInvocation('ares-package',args,app,{
  platform:'win32',node,env:{Path:'"'+prefix+'";'+String.raw`C:\Program Files\nodejs`},
  exists:path=>path===script
 }),{program:node,args:[script,...args]});
});

test('the desktop edition resolves the bundled webOS CLI through its embedded Node runtime',()=>{
 const tools=join('app','node_modules');
 const script=join(tools,'@webos-tools','cli','bin','ares-package.js');
 const args=['--version'];
 assert.deepEqual(webosInvocation('ares-package',args,'app',{
  platform:'darwin',env:{OSPHERE_BUNDLED_WEBOS_TOOLS:tools},node:'electron',exists:path=>path===script
 }),{program:'electron',args:[script,...args],embeddedNode:true});
});

test('Windows checks the default npm prefix when PowerShell has an older PATH',()=>{
 const APPDATA=String.raw`C:\Users\Viewer\AppData\Roaming`;
 const script=APPDATA+String.raw`\npm\node_modules\@webos-tools\cli\bin\ares-install.js`;
 assert.deepEqual(webosInvocation('ares-install',['--version'],String.raw`D:\TV App`,{
  platform:'win32',node:'node.exe',env:{APPDATA},exists:path=>path===script
 }),{program:'node.exe',args:[script,'--version']});
 assert.deepEqual(webosInvocation('ares-package',[],String.raw`D:\TV App`,{
  platform:'win32',env:{APPDATA},exists:()=>false
 }),{program:'ares-package',args:[]});
 assert.match(webosSetupMessage('ares-package','win32'),/npm\.cmd install -g @webos-tools\/cli/);
 assert.deepEqual(webosInvocation('ares-package',['--version'],'/project',{platform:'darwin'}),
  {program:'ares-package',args:['--version']});
});
