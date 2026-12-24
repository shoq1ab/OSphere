import {serverSource} from '../scripts/source-files.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
const load = p => readFile(new URL(p,new URL('../',import.meta.url)),'utf8');

test('on-TV Appearance menu uses canonical TV assets and new IPK verification requirements',async()=>{
 const [html,css,js,ipk]=await Promise.all(['./launcher/index.html','./launcher/ui3.css','./launcher/appearance.js','./ipk.mjs'].map(load));
 const server=await serverSource();
 assert.match(html,/href="ui3\.css"/);
 assert.match(html,/src="appearance\.js"/);
 assert.match(html,/id="appearance-open"/);
 assert.match(css,/appearance-overlay\[hidden\]/);
 assert.match(css,/@media\(max-height:800px\)/);
 assert.doesNotMatch(css,/backdrop-filter\s*:|\binset\s*:/);
 assert.match(js,/osphere-theme-override-v1/);
 assert.match(js,/aria-modal/);
 assert.match(js,/ArrowUp/);
 assert.match(js,/461/);
 assert.match(js,/window\.location\.reload\(\)/);
 assert.match(server,/path==='ui3\.css'/);
 assert.match(server,/path==='appearance\.js'/);
 assert.match(ipk,/ui3\.css/);
 assert.match(ipk,/appearance\.js/);
});

test('appearance change is device-local, validates theme IDs, and resets to saved Home Studio design',async()=>{
 const source=await load('./launcher/appearance.js');
 function create(state={}) {
  const data = new Map(Object.entries(state));
  let reloaded=0;
  const listeners=[];
  const doc={
   body:{className:'ui2 visual-cinema',appendChild(el){this.last=el;}},
   activeElement:null,
   createElement(tag){return {
    tagName:tag.toUpperCase(),className:'',style:{},children:[],attrs:{},hidden:false,
    setAttribute(k,v){this.attrs[k]=v;},getAttribute(k){return this.attrs[k];},
    appendChild(child){this.children.push(child);return child;},
    focus(){doc.activeElement=this;},
    querySelector(selector){if(selector==='.appearance-tip')return find(this,x=>x.className==='appearance-tip');return null;}
   };},
   getElementById(k){return k==='appearance-open'?trigger:null;},
   addEventListener(k,fn){listeners.push({k,fn});},
   querySelector(){return null;}
  };
  function find(el, pred){if(!el)return null;if(pred(el))return el;for(const c of el.children||[]){const got=find(c,pred);if(got)return got;}return null;}
  const trigger=doc.createElement('button');doc.activeElement=trigger;
  const localStorage={getItem:k=>data.get(k)||null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)};
  const window={OSPHERE_LAYOUT:{theme:'cinematic'},localStorage,location:{reload(){reloaded++;}}};
  vm.runInNewContext(source,{window,document:doc,Date,Math,Error}, {timeout:1000});
  return {doc,trigger,data,find,window,getReloads:()=>reloaded,listeners};
 }
 const ctx=create();
 ctx.trigger.onclick();
 const overlay=ctx.doc.body.last;
 assert.equal(overlay.hidden,false);
 assert.equal(overlay.attrs.role,'dialog');
 const close=ctx.find(overlay,el=>el.id==='appearance-close');
 const key=key=>ctx.listeners.find(listener=>listener.k==='keydown').fn({
  key,preventDefault(){},stopImmediatePropagation(){}
 });
 key('ArrowUp');
 assert.equal(ctx.doc.activeElement.id,'appearance-family-os');
 key('ArrowUp');
 assert.equal(ctx.doc.activeElement,close);
 key('ArrowDown');
 key('ArrowLeft');
 assert.equal(ctx.doc.activeElement.id,'appearance-family-tv');
 key('ArrowDown');
 key('ArrowDown');
 key('ArrowRight');
 assert.equal(ctx.doc.activeElement.attrs['data-theme'],'osphere-tv-family');
 const visible=ctx.find(overlay,el=>el.attrs?.['data-theme']==='minimal');
 assert.equal(visible.hidden,true);
 key('ArrowUp');
 key('ArrowUp');
 key('ArrowRight');
 assert.equal(ctx.doc.activeElement.id,'appearance-family-os');
 const minimal=ctx.find(overlay,el=>el.attrs?.['data-theme']==='minimal');
 assert.ok(minimal);
 minimal.onclick();
 assert.equal(ctx.data.get('osphere-theme-override-v1'),'minimal');
 assert.equal(ctx.getReloads(),1);
 const second=create({'osphere-theme-override-v1':'minimal'});
 assert.equal(second.window.OSphereAppearance.getTheme(),'minimal');
 second.trigger.onclick();
 const reset=second.find(second.doc.body.last, el=>el.className==='appearance-reset');
 assert.equal(reset.disabled,false);
 reset.onclick();
 assert.equal(second.data.has('osphere-theme-override-v1'),false);
 assert.equal(second.getReloads(),1);
});

test('CX-compatible launcher theme override is safely allowlisted',async()=>{
 const js=await load('./launcher/theme-runtime.js');
 assert.match(js,/allowedThemes\.indexOf\(storedTheme\)>=0\?storedTheme:publishedTheme/);
 assert.match(js,/try\{storedTheme=window\.localStorage/);
 assert.doesNotMatch(await load('./launcher/appearance.js'),/\?\.|\?\?/);
});
