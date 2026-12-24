/** Read the Local Control server source: server.mjs plus every module under server/. */
import {readFile,readdir} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

export const repoRoot=resolve(fileURLToPath(new URL('..',import.meta.url)));

export async function serverSourceFiles(root=repoRoot){
 const files=['server.mjs'];
 const entries=await readdir(join(root,'server'),{recursive:true,withFileTypes:true});
 for(const entry of entries){
  if(entry.isFile()&&entry.name.endsWith('.mjs')){
   const dir=entry.parentPath??entry.path;
   files.push(join(dir,entry.name).slice(root.length+1).replaceAll('\\','/'));
  }
 }
 return files.sort((a,b)=>a==='server.mjs'?-1:b==='server.mjs'?1:a.localeCompare(b));
}

/** Concatenated source, for release checks that look for required server behavior. */
export async function serverSource(root=repoRoot){
 const files=await serverSourceFiles(root);
 return (await Promise.all(files.map(file=>readFile(join(root,file),'utf8')))).join('\n');
}
