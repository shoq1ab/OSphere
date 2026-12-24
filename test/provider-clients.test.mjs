import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {runInNewContext} from 'node:vm';

const script=await readFile(new URL('../launcher/provider-clients.js',import.meta.url),'utf8');
function fixture(responses){
 const requests=[];
 class XMLHttpRequest {
  headers={};
  open(method,url){this.method=method;this.url=url;}
  setRequestHeader(name,value){this.headers[name]=value;}
  send(body){
   requests.push({method:this.method,url:this.url,headers:this.headers,body});
   const {status=200,value}=responses.shift()||{status:404};
   this.status=status;this.responseText=JSON.stringify(value);
   this.onload();
  }
 }
 const context={window:{},URL,XMLHttpRequest};
 runInNewContext(script,context);
 return {api:context.window.OSphereProviderClients,requests};
}

test('provider connection URLs reject embedded credentials and restrict plain HTTP to Emby LAN addresses',()=>{
 const {api}=fixture([]);
 assert.equal(api.baseAddress('https://server.example/emby/',true),'https://server.example/emby');
 assert.equal(api.baseAddress('http://10.12.1.2:8096',true),'http://10.12.1.2:8096');
 assert.equal(api.baseAddress('http://172.16.4.32:8096',true),'http://172.16.4.32:8096');
 assert.equal(api.baseAddress('http://emby.local:8096',true),'http://emby.local:8096');
 for(const url of ['http://server.example','http://172.32.1.2','https://user:pass@server.example','https://server.example/?token=secret','https://server.example/#secret','file:///etc/passwd']){
  assert.equal(api.baseAddress(url,true),'');
 }
 assert.equal(api.baseAddress('http://192.168.1.2:32400',false),'');
 assert.equal(api.token('invalid\r\nheader'),null);
});

test('Plex metadata normalizes account-scoped progress and accepts only server-relative artwork',()=>{
 const {api,requests}=fixture([{status:404},{value:{MediaContainer:{size:2,Metadata:[
  {ratingKey:'42',title:'Example',type:'movie',duration:10000,viewOffset:3500,art:'https://elsewhere.example/unsafe',thumb:'/library/metadata/42/thumb/1'},
  {ratingKey:'99',title:'Music album',type:'album'}
 ]}}}]);
 let items=null,status=null;
 api.shelf('plex','example-device',{base:'https://plex.fixture',token:'pms-token'},'resume',(data,code)=>{items=data;status=code;});
 assert.equal(status,200);
 assert.equal(items.length,1);
 assert.equal(items[0].UserData.PlaybackPositionTicks,3500);
 assert.equal(items[0].artwork,'/library/metadata/42/thumb/1');
 assert.equal(items[0].portrait,true);
 assert.match(requests[0].url,/\/hubs\/continueWatching\?/);
 assert.match(requests[1].url,/\/hubs\/home\/continueWatching\?/);
 for(const request of requests){
  assert.equal(request.headers['X-Plex-Token'],'pms-token');
  assert.doesNotMatch(request.url,/pms-token/);
 }
});

test('Emby signs in through the configured server and scopes shelves to the authenticated user',()=>{
 const {api,requests}=fixture([{value:{AccessToken:'emby-session',User:{Id:'user-42',Name:'Home'}}},{value:{Items:[]}}]);
 let session=null;
 api.signinEmby('example-device','https://emby.fixture/emby/','Home','secret',(value)=>{session=value;});
 api.shelf('emby','example-device',session,'resume',()=>{});
 assert.equal(new URL(requests[0].url).pathname,'/emby/Users/AuthenticateByName');
 assert.deepEqual(JSON.parse(requests[0].body),{Username:'Home',Pw:'secret'});
 assert.equal(requests[1].headers['X-Emby-Token'],'emby-session');
 assert.equal(new URL(requests[1].url).pathname,'/emby/Users/user-42/Items/Resume');
 assert.doesNotMatch(requests[1].url,/secret|emby-session/);
});
