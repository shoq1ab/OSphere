import dgram from 'node:dgram';
import os from 'node:os';
import {isPrivateIPv4, checkConnection} from './tv-network.mjs';

const DEST='239.255.255.250', PORT=1900;
const TYPES=['urn:lge-com:service:webos-second-screen:1','ssdp:all'];
const deviceSignature=/(webos|web-os|lge-com|lge[_/-]|lg electronics|lg smart tv|lg webos|lg-tv)/i;
export function parseSsdp(packet, remoteHost){
  if(!isPrivateIPv4(remoteHost)) return null;
  const str=Buffer.isBuffer(packet)?packet.toString('utf8'):String(packet);
  if(str.length>16384 || !/^HTTP\/1\.[01] 200\b/i.test(str.split(/\r?\n/,1)[0]))return null;
  const headers={};
  for(const line of str.split(/\r?\n/).slice(1,70)){
    const ix=line.indexOf(':');if(ix>0){const k=line.slice(0,ix).trim().toLowerCase();if(!headers[k])headers[k]=line.slice(ix+1).trim().slice(0,512);}
  }
  const signature=[headers.st,headers.usn,headers.server,headers['x-user-agent'],headers.location].filter(Boolean).join(' ');
  if(!deviceSignature.test(signature))return null;
  return {host:remoteHost,st:headers.st||'',server:headers.server||'',usn:headers.usn||'',source:'SSDP'};
}
export function localInterfaces(){
  const entries=[];
  for(const [name,addrs] of Object.entries(os.networkInterfaces()))for(const a of addrs||[]){
    if(a.family==='IPv4'&&!a.internal&&isPrivateIPv4(a.address)&&a.netmask)entries.push({name,address:a.address});
  }
  return entries;
}
/** Local multicast only: no subnet sweep, no fetching untrusted LOCATION URLs. */
export async function discoverTvs({durationMs=4500, interfaces=localInterfaces()}={}){
  const ifaces=interfaces.filter(i=>isPrivateIPv4(i.address));
  if(!ifaces.length)return {devices:[],checkedAt:new Date().toISOString(),interfaces:[],note:'No active private IPv4 LAN adapter detected. Connect the computer to the same network as your TVs.'};
  const candidates=new Map();
  const sockets=[];
  await Promise.all(ifaces.map(async iface=>{
    const socket=dgram.createSocket({type:'udp4',reuseAddr:true});sockets.push(socket);
    socket.on('message',(data,rinfo)=>{const found=parseSsdp(data,rinfo.address);if(found){const old=candidates.get(found.host);if(!old||found.st.includes('webos-second-screen'))candidates.set(found.host,found);}});
    try {
      await new Promise((resolve,reject)=>{socket.once('error',reject);socket.bind(0,iface.address,()=>{socket.removeListener('error',reject);resolve();});});
      for(const st of TYPES){const payload=Buffer.from(`M-SEARCH * HTTP/1.1\r\nHOST: ${DEST}:${PORT}\r\nMAN: "ssdp:discover"\r\nMX: 2\r\nST: ${st}\r\n\r\n`);socket.send(payload,PORT,DEST,()=>{});}
    } catch { /* disconnected/unusable interface; continue others */ }
  }));
  try {await new Promise(resolve=>setTimeout(resolve,Math.max(500,Math.min(10000,durationMs))));}
  finally {for(const socket of sockets)try{socket.close();}catch{}}
  const devices=await Promise.all([...candidates.values()].slice(0,32).map(async candidate=>{
    const state=await checkConnection(candidate.host);
    return {...candidate,reachable:state.reachable,ports:state.ports,paired:null};
  }));
  devices.sort((a,b)=>a.host.localeCompare(b.host,undefined,{numeric:true}));
  return {devices,checkedAt:new Date().toISOString(),interfaces:ifaces.map(i=>i.name),note:'SSDP discovery finds devices that advertise themselves. Reachability is a port test; pairing, model and firmware require an audit. Nothing was added automatically.'};
}
