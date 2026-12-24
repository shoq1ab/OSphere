import test from 'node:test';
import assert from 'node:assert/strict';
import {publicAppInventory,scriptAssignment} from '../launcher-build.mjs';
import {summarizeReport} from '../report-summary.mjs';
import {defaultTiles,validateLayout} from '../layout-schema.mjs';

test('the packaged app inventory includes installed apps and strips non-app entries and private fields',()=>{
 const scannedAt='2026-11-24T12:00:00Z';
 const scan=summarizeReport({scannedAt,host:'192.168.250.250',results:{apps:{launchPoints:[
  {id:'org.example.music',title:'Music',icon:'private-path',launchPointId:'music_default'},
  {id:'com.webos.app.browser',title:'Private bookmark',lptype:'bookmark',params:{url:'http://private.example'}},
  {id:'com.webos.app.browser',title:'Web Browser',systemApp:true},
  {id:'org.example.music',title:'Duplicate'},
  {id:'com.afs.oledlauncher',title:'OSphere Home'},
  {id:'bad id',title:'Invalid'}
 ]}}});
 const inventory=publicAppInventory(scan);
 assert.deepEqual(inventory,{scannedAt,apps:[
  {id:'org.example.music',title:'Music'},
  {id:'com.webos.app.browser',title:'Web Browser'}
 ]});
 assert.doesNotMatch(scriptAssignment('OSPHERE_APP_INVENTORY',inventory),/private|Duplicate|192\.168/);
 assert.equal(publicAppInventory(summarizeReport({results:{apps:{unavailable:true}}})),null);
});
test('the Home Chooser app inventory permission is opt-in for each saved design',()=>{
 const layout={title:'Starter',columns:4,tiles:defaultTiles};
 assert.equal(validateLayout(layout).liveHomeChooserApps,undefined);
 assert.equal(validateLayout({...layout,liveHomeChooserApps:true}).liveHomeChooserApps,true);
 assert.equal(validateLayout({...layout,liveHomeChooserApps:false}).liveHomeChooserApps,undefined);
 assert.throws(()=>validateLayout({...layout,liveHomeChooserApps:'false'}),/Home Chooser app list/);
});

test('HDMI inventory is packaged independently of app discovery and keeps unknown status',()=>{
 const scannedAt='2026-11-24T12:00:00Z';
 const scan=summarizeReport({scannedAt,results:{apps:{unavailable:true},inputs:{devices:[
  {id:'HDMI_4',label:'  Game Console  ',connected:true,icon:'private-icon',uniqueId:'private-identifier'},
  {id:'HDMI_1',label:'',connected:false},
  {id:'HDMI_2',label:'  '},
  {id:'HDMI_4',label:'Duplicate'},
  {id:'HDMI_999',label:'Invalid HDMI'},
  {id:'AV_1',label:'Composite'},
  null
 ]}}});
 assert.equal(scan.inputInventoryAvailable,true);
 assert.deepEqual(publicAppInventory(scan),{scannedAt,apps:null,inputs:[
  {id:'HDMI_1',name:'HDMI 1',connected:false},
  {id:'HDMI_2',name:'HDMI 2',connected:null},
  {id:'HDMI_4',name:'Game Console',connected:true}
 ]});
 assert.equal(publicAppInventory(summarizeReport({results:{inputs:{unavailable:true,devices:[]}}})),null);
 assert.deepEqual(publicAppInventory(summarizeReport({results:{inputs:{devices:[]}}})).inputs,[]);
});
