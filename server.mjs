/**
 * OSphere Local Control entry point.
 * The HTTP boundary (loopback host, origin and content-type checks) runs first,
 * then the request goes to the route table assembled from `server/routes/`.
 * Shared state and helpers live in `server/context.mjs`; to add routes, see
 * `server/routes/index.mjs`.
 */
import http from 'node:http';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {validateLayout} from './layout-schema.mjs';
import {suggestDeveloperAlias,developerAliasesForHost} from './developer-targets.mjs';
import {summarizeReport} from './report-summary.mjs';
import {allowLocalRequest,errorResponse} from './http-boundary.mjs';
import {send,desktopSession,packageVersion} from './server/context.mjs';
import {createRouter} from './server/router.mjs';
import {routeModules} from './server/routes/index.mjs';
export {validateLayout,suggestDeveloperAlias,developerAliasesForHost,summarizeReport};

const port=Number(process.env.PORT||4177);
const host='127.0.0.1'; // Main administration API always remains loopback-only.

export const router=createRouter();
for(const register of routeModules)register(router.route);

// TV-side Jellyfin refresh uses account-scoped Quick Connect, without any Mac listener.
const server=http.createServer(async(req,res)=>{
 try{
  const blocked=allowLocalRequest(req);
  if(blocked)return send(res,blocked.status,{error:blocked.error});
  if(desktopSession&&req.headers['x-osphere-desktop-session']!==desktopSession){
   return send(res,403,{error:'Open Local Control from the OSphere desktop app.'});
  }
  const url=new URL(req.url,'http://localhost');
  if(await router.dispatch(req,res,url))return;
  return send(res,404,{error:'Not found'});
 }catch(e){
  const {status,payload,internal}=errorResponse(e);
  if(internal)console.error('OSphere request failed:',req.method,String(req.url||'').split('?')[0],e);
  if(res.headersSent){res.destroy();return;}
  return send(res,status,payload);
 }
});
// Slow or stalled clients cannot hold a connection open indefinitely.
server.headersTimeout=20000;
server.requestTimeout=120000;

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 server.listen(port,host,()=>console.log(`OSphere v${packageVersion}: http://${host}:${port}`));
}

export {server};
