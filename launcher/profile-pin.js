/* Native PBKDF2 where available, with an offline SJCL fallback for webOS. */
(function () {
 'use strict';
 var pinScript=document.currentScript;
 var pending=[];
 function withFallback(done){
  if(typeof sjcl!=='undefined'){done();return;}
  pending.push(done);
  if(pending.length>1)return;
  var script=document.createElement('script');
  var source=new URL(pinScript.src);
  var url=new URL('sjcl.js',source);
  url.search=source.search;
  script.src=url.href;
  function finish(error){
   var callbacks=pending;
   pending=[];
   callbacks.forEach(function(callback){callback(error);});
  }
  script.onload=function(){finish(typeof sjcl==='undefined'?new Error('PIN verifier unavailable'):null);};
  script.onerror=function(){
   script.parentNode.removeChild(script);
   finish(new Error('PIN verifier could not load'));
  };
  document.head.appendChild(script);
 }
 function bytes(hex){
  var result=new Uint8Array(hex.length/2);
  for(var i=0;i<result.length;i++)result[i]=parseInt(hex.substr(i*2,2),16);
  return result;
 }
 function matches(actual,expected){
  var difference=actual.length^expected.length;
  for(var i=0;i<expected.length;i++)difference|=actual[i]^expected[i];
  return difference===0;
 }
 window.OSphereVerifyAdultPin=function(pin,verifier,done){
  if(!verifier||!/^[a-f0-9]{32}$/.test(verifier.salt)||!/^[a-f0-9]{64}$/.test(verifier.digest)||
     verifier.iterations!==600000||!/^[0-9]{4,12}$/.test(pin)){
   done(new Error('Invalid PIN configuration'));return;
  }
  var subtle=window.crypto&&window.crypto.subtle;
  function fallback(){
   withFallback(function(error){
    if(error){done(error);return;}
    window.setTimeout(function(){
     var result;
     try{
      var derived=sjcl.misc.pbkdf2(pin,sjcl.codec.hex.toBits(verifier.salt),verifier.iterations,256);
      result=matches(bytes(sjcl.codec.hex.fromBits(derived)),bytes(verifier.digest));
     }catch(error){done(error);return;}
     done(null,result);
    },15);
   });
  }
  if(!subtle){fallback();return;}
  var pinBytes=new Uint8Array(pin.length);
  for(var i=0;i<pin.length;i++)pinBytes[i]=pin.charCodeAt(i);
  try{
   subtle.importKey('raw',pinBytes,'PBKDF2',false,['deriveBits']).then(function(key){
    return subtle.deriveBits({name:'PBKDF2',salt:bytes(verifier.salt),iterations:verifier.iterations,hash:'SHA-256'},key,256);
   }).then(function(bits){done(null,matches(new Uint8Array(bits),bytes(verifier.digest)));},fallback);
  }catch(error){fallback();}
 };
})();
