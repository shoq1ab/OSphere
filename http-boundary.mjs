/* Local-only administration boundary; no TV-specific behavior. */
function requestError(status,message,code){return Object.assign(Error(message),{status,code});}

/**
 * Read a JSON object body of at most `limit` UTF-8 bytes.
 * Arrays, strings, numbers and null are rejected: every route expects an object,
 * and property access on anything else would fail later with a confusing error.
 */
export async function readJsonBody(req, limit=65536) {
 if(!Number.isSafeInteger(limit)||limit<1)throw Error('Invalid request size limit');
 const length=Number(req.headers?.['content-length']);
 if(Number.isFinite(length)&&length>limit)throw requestError(413,'Request too large','BODY_TOO_LARGE');
 const chunks=[];let bytes=0;
 for await(const chunk of req){
  bytes+=chunk.length;
  if(bytes>limit)throw requestError(413,'Request too large','BODY_TOO_LARGE');
  chunks.push(chunk);
 }
 const raw=Buffer.concat(chunks,bytes).toString('utf8');
 let value;
 try{ value=JSON.parse(raw||'{}'); }
 catch{ throw requestError(400,'Invalid JSON request body','INVALID_JSON'); }
 if(!value||typeof value!=='object'||Array.isArray(value))throw requestError(400,'Send a JSON object','INVALID_JSON');
 return value;
}
export function isLoopbackHost(value){
 return typeof value==='string'&&/^(?:127\.0\.0\.1|localhost):[0-9]{1,5}$/.test(value);
}
export function allowLocalRequest(req){
 // Protect the loopback administration API against DNS rebinding and browser
 // requests sent from an unrelated website. Requests by CLI tools without
 // Origin still require JSON content type for mutating operations.
 const hostHeader=req.headers.host;
 if(!isLoopbackHost(hostHeader))return {status:403,error:'OSphere administration is available only through localhost'};
 const port=String(req.socket.localPort);
 if(hostHeader.split(':')[1]!==port)return {status:403,error:'Invalid local server port'};
 if(req.headers.origin){
  let origin;try{origin=new URL(req.headers.origin);}catch{return {status:403,error:'Invalid request origin'};}
  if(origin.protocol!=='http:'||!['localhost','127.0.0.1'].includes(origin.hostname)||origin.port!==port)return {status:403,error:'Cross-site administration requests are blocked'};
 }
 if(['POST','PUT','PATCH','DELETE'].includes(req.method)){
  const expected=req.url?.startsWith('/api/ipk/inspect')?'application/octet-stream':'application/json';
  const actual=String(req.headers['content-type']||'').split(';')[0].trim().toLowerCase();
  if(actual!==expected)return {status:415,error:'Use '+expected+' for administration requests'};
 }
 return null;
}

// Errors from JavaScript itself mean a defect, not bad input. Their messages can
// contain internal details, so the client gets a generic message instead.
const INTERNAL_ERRORS=new Set(['TypeError','ReferenceError','RangeError','SyntaxError','EvalError','URIError']);
const FILE_SYSTEM_CODES=new Set(['EACCES','EPERM','EBUSY','EISDIR','ENOTDIR','EMFILE','ENOSPC','EROFS']);

/** Map a thrown error to an HTTP status and a client-safe JSON payload. */
export function errorResponse(error){
 const code=error?.code||null;
 if(Number.isInteger(error?.status)&&error.status>=400&&error.status<600){
  return {status:error.status,payload:{error:String(error.message),code},internal:error.status>=500};
 }
 // A missing file's message includes its absolute path; do not echo that.
 if(code==='ENOENT')return {status:404,payload:{error:'Not found',code},internal:false};
 if(code==='TASK_BUSY'||code==='TASK_CANCELLED')return {status:409,payload:{error:String(error.message),code},internal:false};
 if(FILE_SYSTEM_CODES.has(code))return {status:500,payload:{error:'OSphere could not read or write its data folder. Check its permissions and free space.',code},internal:true};
 if(!(error instanceof Error)||INTERNAL_ERRORS.has(error.constructor?.name)){
  return {status:500,payload:{error:'Unexpected error in Local Control. Check the console output and try again.',code:'INTERNAL'},internal:true};
 }
 return {status:400,payload:{error:String(error.message),code},internal:false};
}
