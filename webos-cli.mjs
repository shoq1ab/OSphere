import {existsSync} from 'node:fs';
import {join,win32} from 'node:path';

export function webosInvocation(tool,args,root,{
 platform=process.platform,env=process.env,node=process.execPath,exists=existsSync
}={}){
 if(env.OSPHERE_BUNDLED_WEBOS_TOOLS&&/^ares-[a-z-]+$/.test(tool)){
  const script=join(env.OSPHERE_BUNDLED_WEBOS_TOOLS,'@webos-tools','cli','bin',tool+'.js');
  if(exists(script))return {program:node,args:[script,...args],embeddedNode:true};
 }
 if(platform==='win32'&&/^ares-[a-z-]+$/.test(tool)){
  // npm's global Windows commands are .cmd wrappers. Use the official
  // JavaScript entry point so the arguments never pass through cmd.exe.
  const cliPath=['node_modules','@webos-tools','cli','bin',tool+'.js'];
  const pathEntries=(env.Path||env.PATH||'').split(';').map(path=>path.trim().replace(/^"|"$/g,''));
  const prefixes=[root,...pathEntries,env.APPDATA&&win32.join(env.APPDATA,'npm')];
  for(const prefix of new Set(prefixes)){
   if(!prefix||!win32.isAbsolute(prefix))continue;
   const script=win32.join(prefix,...cliPath);
   if(exists(script))return {program:node,args:[script,...args]};
  }
 }
 return {program:tool,args};
}

export function webosSetupMessage(tool,platform=process.platform){
 const npm=platform==='win32'?'npm.cmd':'npm';
 return 'Local Control could not find '+tool+'. Run '+npm+' install -g @webos-tools/cli, open a new terminal, and restart Local Control.';
}
