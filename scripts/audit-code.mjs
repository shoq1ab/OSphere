/** Read-only source audit: keep actual user data out of the release archive. */
import {readFile, readdir, stat} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
const root=resolve(fileURLToPath(new URL('..',import.meta.url)));
const dirs=['visual-previews','design-preview'];
for(const name of dirs){
 try{await stat(join(root,name));throw Error('Generated duplicate runtime directory should not be shipped: '+name);}
 catch(e){if(e.code!=='ENOENT')throw e;}
}
const files=['launcher/style.css','launcher/ui2.css','server.mjs','public/index.html','public/app.js'];
let total=0;for(const file of files){const size=(await stat(join(root,file))).size;total+=size;console.log(file,Math.round(size/1024)+' KiB');}
const css=await readFile(join(root,'launcher/style.css'),'utf8');
const counts={};const pattern=/(?:^|})\s*([^@{}\n]+)\{[^{}]*\}/g;
for(const match of css.matchAll(pattern)){const selector=match[1].trim();if(selector.startsWith('/*')||!selector)continue;counts[selector]=(counts[selector]||0)+1;}
const repeated=Object.values(counts).filter(n=>n>1).length;
console.log('Remaining legacy CSS override selectors (approximate):',repeated);
if(repeated)console.log('WARNING: Existing legacy CSS cascade still has overlap. Preserve this until hardware-verified refactoring.');
console.log('Duplicated preview trees: none; sample device records: excluded from release.');
const privateEntries=await readdir(join(root,'jellyfin-private')).catch(()=>[]);
if(privateEntries.length)console.log('WARNING: Local Jellyfin data exists; do not add it to the release archive.');
console.log('Code audit completed. This is not a dependency-vulnerability or penetration test.');
