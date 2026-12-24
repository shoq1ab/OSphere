/** Guided setup wizard routes (/api/setup/*). The logic lives in setup-wizard.mjs. */
import {createSetupRoutes} from '../../setup-wizard.mjs';
import {root,dataRoot,tvs,command,resolveDeveloperTarget,send,body} from '../context.mjs';

export default function register(route){
 const setupRoutes=createSetupRoutes({root,dataRoot,tvs,command,resolveDeveloperTarget,send,readBody:body});
 const handle=async(req,res,url)=>{
  if(!await setupRoutes(req,res,url))send(res,404,{error:'Not found'});
 };
 for(const method of ['GET','POST','PUT','DELETE'])route(method,{prefix:'/api/setup/'},handle);
}
