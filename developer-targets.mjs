/* LG CLI alias parsing and unique name suggestions; no remote operations. */
import {isPrivateIPv4} from './tv-network.mjs';
export function validAlias(x){return typeof x==='string'&&/^[a-zA-Z0-9_-]{1,40}$/.test(x);}
// An alias suggestion is NOT a CLI registration or a verified pairing.
export function suggestDeveloperAlias(name, reserved=[]) {
  const base=String(name||'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'').slice(0,40)||'lgtv';
  const used=new Set(reserved.map(v=>String(v).toLowerCase()));
  if(!used.has(base))return base;
  for(let i=2;i<1000;i++){const suffix=String(i);const candidate=base.slice(0,40-suffix.length)+suffix;if(!used.has(candidate))return candidate;}
  throw Error('Cannot find an available developer connection name');
}
export function developerAliasesForHost(list, host) {
  if (!isPrivateIPv4(host) || typeof list !== 'string') return [];
  const escaped=host.replaceAll('.', '\\.');
  const re=new RegExp('(?:^|\\s)prisoner@'+escaped+':9922(?:\\s|$)');
  return list.split(/\r?\n/).map(line=>line.trim())
    .filter(line=>re.test(line))
    .map(line=>line.split(/\s+/)[0])
    .filter(validAlias);
}

// ares-install --listfull prints each app ID before its top-level fields.
export function installedApp(list, appId) {
  const result={found:false,version:null};
  let matching=false;
  for(const line of list.split(/\r?\n/)){
    const id=/^id\s*:\s*(\S+)\s*$/.exec(line);
    if(id){
      if(matching)break;
      matching=id[1]===appId;
      if(matching)result.found=true;
    }else if(matching){
      const version=/^version\s*:\s*(\d+\.\d+\.\d+)\s*$/.exec(line);
      if(version){result.version=version[1];break;}
    }
  }
  return result;
}
