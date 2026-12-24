/** Safe local diagnostics: read-only; never prints or opens credentials. */
import {readFile, stat} from 'node:fs/promises';
import {join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {runDoctorChecks} from '../doctor-checks.mjs';
const root=resolve(fileURLToPath(new URL('..',import.meta.url)));
const dataRoot=resolve(process.env.OSPHERE_DATA_DIR||root);
const pkg=JSON.parse(await readFile(join(root,'package.json'),'utf8'));
const tv=JSON.parse(await readFile(join(root,'launcher','appinfo.json'),'utf8'));
console.log('OSphere local environment check (no TV connections or credentials accessed)');
console.log('Dashboard '+pkg.version+' · TV launcher '+tv.version);
const result=await runDoctorChecks({root,dataRoot});
for(const check of result.checks){
 console.log((check.ok?'PASS':'CHECK')+'  '+check.label+' — '+check.detail+(check.fix?' Fix: '+check.fix:''));
}
for(const [name,dir] of [['TV registry','tvs.json'],['Launcher layouts','launcher-layouts'],['Saved Jellyfin connection','jellyfin-private']]){
 try{const s=await stat(join(dataRoot,dir));console.log('INFO  '+name+' — '+(s.isDirectory()?'directory present':'file present'));}
 catch(e){if(e.code==='ENOENT')console.log('INFO  '+name+' — not set up yet');else throw e;}
}
console.log('NOTE  This does not test TV pairing, firmware support, live Jellyfin, or a physical IPK install.');
console.log('NOTE  The same checks appear in Local Control → Set up & install → Your computer.');
process.exitCode=result.ready?0:1;
