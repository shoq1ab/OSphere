import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {runInNewContext} from 'node:vm';
const get=async f=>readFile(new URL(f,new URL('../',import.meta.url)),'utf8');

test('hero image markup and probe selector agree in both TV and preview',async()=>{
 const html=await get('./launcher/index.html');
 const code=await get('./launcher/app.js');
 assert.match(html,/class="jf-image"/);
 assert.match(code,/feature\.querySelector\('\.jf-image'\)/);
 assert.doesNotMatch(code,/getElementById\('jf-image'\)/);
 assert.match(code,/feature\.querySelector\('\.jf-image'\)/);
});

function runHero(probeSuccess){
 const code=__code;
 const body={className:'',style:{setProperty(){}}};
 const elements={};
 const mk=(id)=>({id,textContent:'',style:{},className:'',setAttribute(){},appendChild(){},addEventListener(){},focus(){doc.activeElement=this}});
 for(const id of ['jf-source','jf-title','jf-overview','jf-meta','jf-open','status','time'])elements[id]=mk(id);
 const art=mk('art');
 let probe=null;
 const feature={style:{display:'none'},className:'jellyfin-feature',querySelector(s){return s==='.jf-image'?art:null;}};
 elements['jellyfin-feature']=feature;
 const grid={appendChild(){},querySelectorAll(){return []}};
 elements['grid']=grid;
 const documentEvents={};
 const doc={body,querySelector(){return mk('heading')},getElementById(id){return elements[id]||null;},createElement(){return mk('new')},addEventListener(name,cb){documentEvents[name]=cb;}};
 const env={window:{OSPHERE_LAYOUT:{theme:'cinematic',jellyfinHero:'resume',tiles:[]},OSPHERE_MEDIA:{mode:'resume',title:'Test Movie',overview:'Example description',year:2026,hasArtwork:true}},document:doc,Date,setInterval(){},setTimeout(){},Image:function(){probe=this}};
 runInNewContext(code,env);
 assert.ok(probe,'a movie with hasArtwork true must start an image probe');
 assert.equal(probe.src,'media-hero.jpg');
 assert.equal(feature.style.display,'flex');
 assert.match(feature.className,/has-art/);
 if(probeSuccess){probe.onload(); assert.match(feature.className,/art-ready/);} else {probe.onerror();assert.doesNotMatch(feature.className,/art-ready|has-art/);}
 return {feature,probe};
}
let __code='';
test('Jellyfin JPEG load activates artwork instead of staying on fallback',async()=>{__code=await get('./launcher/app.js');runHero(true)});
test('failed Jellyfin JPEG retains fallback rather than a blank hero',async()=>{__code=await get('./launcher/app.js');runHero(false)});
