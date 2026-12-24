import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {suggestDeveloperAlias,developerAliasesForHost} from '../server.mjs';
const html=await readFile(new URL('../public/index.html',import.meta.url),'utf8');
const js=await readFile(new URL('../public/app.js',import.meta.url),'utf8');
test('names are lowercase and space/punctuation free',()=>{
 assert.equal(suggestDeveloperAlias('Basement TV CX'),'basementtvcx');
 assert.equal(suggestDeveloperAlias('Living Room C9'),'livingroomc9');
 assert.equal(suggestDeveloperAlias('Bedroom G4'),'bedroomg4');
 assert.equal(suggestDeveloperAlias('Gaming Room C1'),'gamingroomc1');
 assert.equal(suggestDeveloperAlias('TV 🎮'),'tv');
 assert.equal(suggestDeveloperAlias('!!!'),'lgtv');
});
test('collision handling is predictable and within length limit',()=>{
 assert.equal(suggestDeveloperAlias('Basement TV CX',['basementtvcx']),'basementtvcx2');
 assert.equal(suggestDeveloperAlias('Basement TV CX',['BASEMENTTVCX','basementtvcx2']),'basementtvcx3');
 assert.equal(suggestDeveloperAlias('X'.repeat(90),['x'.repeat(40)]),'x'.repeat(39)+'2');
});
test('setup is editable and Reset to Suggested option is present',()=>{
 assert.match(html,/id="hub-reset-alias"/);
 assert.match(html,/id="hub-alias-status"/);
 assert.match(js,/setupAliasDraftByTv\.set\(tv\.id/);
 assert.match(js,/setupAliasDraftByTv\.delete\(tv\.id\)/);
 assert.match(js,/tv\.developerAlias\|\|suggestedConnectionName\(tv\)/);
});
test('developer installation still binds alias to exact TV IP',()=>{
 const list='basementtvCX prisoner@192.168.4.36:9922 ssh tv\nother prisoner@192.168.4.80:9922 ssh tv';
 assert.deepEqual(developerAliasesForHost(list,'192.168.4.36'),['basementtvCX']);
 assert.deepEqual(developerAliasesForHost(list,'192.168.4.80'),['other']);
});
