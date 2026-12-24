/**
 * Minimal method + path routing table.
 *
 *   route('GET','/api/tvs',handler)          exact path
 *   route('PATCH',{prefix:'/api/tvs/'},h)    path prefix; h receives the remainder as `rest`
 *   route('GET',/^\/app-badges\/.+$/,h)      regular expression; h receives the match
 *
 * Handlers are called as handler(req,res,url,extra). Exact routes win over
 * prefix and pattern routes; those are tried in registration order. A known
 * exact path requested with another method answers 405.
 */
export function createRouter(){
 const exact=new Map();
 const matchers=[];
 function route(method,path,handler){
  if(typeof handler!=='function')throw TypeError('Route handler must be a function');
  method=String(method).toUpperCase();
  if(typeof path==='string'){
   if(!exact.has(path))exact.set(path,new Map());
   const methods=exact.get(path);
   if(methods.has(method))throw Error(`Duplicate route ${method} ${path}`);
   methods.set(method,handler);
  }else if(path instanceof RegExp){
   matchers.push({method,handler,match:pathname=>pathname.match(path)});
  }else if(path&&typeof path.prefix==='string'){
   const prefix=path.prefix;
   matchers.push({method,handler,match:pathname=>pathname.startsWith(prefix)?pathname.slice(prefix.length):null});
  }else throw TypeError('Route path must be a string, RegExp or {prefix}');
 }
 /** Returns true when a route answered the request. */
 async function dispatch(req,res,url){
  const methods=exact.get(url.pathname);
  const direct=methods?.get(req.method);
  if(direct){await direct(req,res,url);return true;}
  for(const entry of matchers){
   if(entry.method!==req.method)continue;
   const found=entry.match(url.pathname);
   if(found!==null&&found!==undefined){await entry.handler(req,res,url,found);return true;}
  }
  if(methods){
   const allow=[...methods.keys()].join(', ');
   res.writeHead(405,{'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff',allow});
   res.end(JSON.stringify({error:'Method not allowed',allow}));
   return true;
  }
  return false;
 }
 function routes(){
  return [...exact].flatMap(([path,methods])=>[...methods.keys()].map(method=>method+' '+path));
 }
 return {route,dispatch,routes};
}
