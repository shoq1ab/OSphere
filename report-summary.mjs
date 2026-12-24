/** Return only ports reported by the TV, keeping unavailable status distinct. */
export function normalizeHdmiInputs(devices){
 const ports=new Map();
 for(const device of Array.isArray(devices)?devices:[]){
  const match=typeof device?.id==='string'&&/^HDMI_([1-9][0-9]?)$/.exec(device.id);
  if(!match||ports.has(device.id))continue;
  const name=typeof device.label==='string'?device.label.trim().slice(0,60):'';
  ports.set(device.id,{id:device.id,name:name||'HDMI '+match[1],
   connected:typeof device.connected==='boolean'?device.connected:null});
 }
 return [...ports.values()].sort((a,b)=>Number(a.id.slice(5))-Number(b.id.slice(5)));
}

/* Redact and normalize data returned by read-only TV audits. */
export function summarizeReport(raw) {
  const r = raw?.results || {};
  const items = Array.isArray(r.apps?.launchPoints) ? r.apps.launchPoints : [];
  const apps = items.filter(x => x && typeof x.id === 'string').map(x => ({
    id: x.id, title: String(x.title || x.id), systemApp: x.systemApp === true,
    removable: x.removable === true, ...(x.lptype==='bookmark'?{lptype:'bookmark'}:{}),
  }));
  const inputInventoryAvailable=Array.isArray(r.inputs?.devices)&&r.inputs?.unavailable!==true;
  return {
    scannedAt: raw?.scannedAt || null,
    host: raw?.host || null,
    model: r.system?.modelName || r.system?.model_name || 'Unknown',
    webos: r.firmware?.product_name || 'Unknown',
    firmware: [r.firmware?.major_ver, r.firmware?.minor_ver].filter(Boolean).join('.') || r.firmware?.deviceVersion || 'Unknown',
    appInventoryAvailable: Array.isArray(r.apps?.launchPoints) && r.apps?.unavailable !== true,
    apps, inputInventoryAvailable, inputs:inputInventoryAvailable?normalizeHdmiInputs(r.inputs.devices):[],
    warnings: Object.entries(r).filter(([,v])=>v?.unavailable).map(([k])=>k),
  };
}

