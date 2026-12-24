const {app,BrowserWindow,dialog,Menu,session,shell}=require('electron');
const {randomBytes}=require('node:crypto');
const {mkdirSync}=require('node:fs');
const {resolve,join}=require('node:path');
const {pathToFileURL}=require('node:url');

const host='127.0.0.1';
const port=4178;
const origin='http://'+host+':'+port;
let window,server,cancelActiveTask,quitting=false;

function showWindow(browserSession){
 window=new BrowserWindow({
  width:1340,height:920,minWidth:640,minHeight:560,backgroundColor:'#0e101a',
  title:'OSphere Local Control',
  webPreferences:{session:browserSession,sandbox:true,contextIsolation:true,nodeIntegration:false}
 });
 window.on('closed',()=>{window=null;});
 const contents=window.webContents;
 contents.setWindowOpenHandler(({url})=>{
  if(new URL(url).origin===origin)return {action:'allow'};
  if(/^https:\/\//i.test(url))void shell.openExternal(url);
  return {action:'deny'};
 });
 contents.on('will-navigate',(event,url)=>{
  if(new URL(url).origin!==origin)event.preventDefault();
 });
 void window.loadURL(origin);
}

async function start(){
 const bundledRoot=app.isPackaged?app.getAppPath():resolve(__dirname,'..');
 const dataDirectory=join(app.getPath('userData'),'library');
 mkdirSync(dataDirectory,{recursive:true,mode:0o700});
 const secret=randomBytes(32).toString('hex');
 process.env.OSPHERE_DATA_DIR=dataDirectory;
 process.env.OSPHERE_DESKTOP_SESSION=secret;
 process.env.OSPHERE_BUNDLED_WEBOS_TOOLS=join(app.getAppPath(),'node_modules');

 const browserSession=session.fromPartition('persist:osphere');
 browserSession.setPermissionRequestHandler((_contents,_permission,reply)=>reply(false));
 browserSession.setPermissionCheckHandler(()=>false);
 browserSession.webRequest.onBeforeSendHeaders({urls:[origin+'/*']},(details,reply)=>{
  reply({requestHeaders:{...details.requestHeaders,'X-OSphere-Desktop-Session':secret}});
 });
 const moduleUrl=pathToFileURL(join(bundledRoot,'server.mjs')).href;
 ({server}=await import(moduleUrl));
 const {taskSnapshot,cancelTask}=await import(pathToFileURL(join(bundledRoot,'task-control.mjs')).href);
 cancelActiveTask=()=>{
  const task=taskSnapshot();
  if(task.cancellable)cancelTask(task.id);
 };
 await new Promise((ready,reject)=>{
  server.once('error',reject);
  server.listen(port,host,()=>{server.removeListener('error',reject);ready();});
 });
 Menu.setApplicationMenu(Menu.buildFromTemplate([
  ...(process.platform==='darwin'?[{role:'appMenu'}]:[]),
  {label:'File',submenu:[
   {label:'Open OSphere data folder',click:()=>shell.openPath(dataDirectory)},
   {role:process.platform==='darwin'?'close':'quit'}
  ]},
  {role:'editMenu'},
  {role:'viewMenu',submenu:[{role:'reload'},{role:'resetZoom'},{role:'zoomIn'},{role:'zoomOut'}]}
 ]));
 showWindow(browserSession);
 app.on('activate',()=>{if(!window)showWindow(browserSession);});
}

if(!app.requestSingleInstanceLock())app.quit();
else{
 app.on('second-instance',()=>{
  if(!window)return;
  if(window.isMinimized())window.restore();
  window.focus();
 });
 app.whenReady().then(start).catch(error=>{
  const detail=error.code==='EADDRINUSE'?'Another app is using local port '+port+'. Close it and reopen OSphere.':error.message;
  dialog.showErrorBox('Could not start OSphere Local Control',detail);
  app.quit();
 });
 app.on('window-all-closed',()=>app.quit());
 app.on('before-quit',event=>{
  if(quitting||!server?.listening)return;
  event.preventDefault();
  quitting=true;
  cancelActiveTask();
  server.close(()=>app.quit());
  setTimeout(()=>app.quit(),2500).unref();
 });
}
