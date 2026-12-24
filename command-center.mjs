// Pure, read-only helpers for the v0.7 Command Center.
export const OPTIONAL_APP_IDS = new Set([
  'lgchannels.us', 'com.twin.app.gamingportal', 'epoxyaisports',
  'com.volley.lgshell', 'youtube.leanback.kids.v4', 'com.geforcenow.play'
]);
export function reviewOpportunities(scan) {
  const apps = Array.isArray(scan?.apps) ? scan.apps : [];
  const optional = apps.filter(a=>OPTIONAL_APP_IDS.has(a.id) && a.removable === true && a.systemApp !== true);
  return {count:optional.length, candidates:optional.map(a=>({id:a.id,title:a.title})),
    meaning:'Optional app review candidates, not a speed benchmark or evidence of background CPU usage',
    advisory:'Removing unused apps may reduce clutter/storage but is not guaranteed to make webOS faster. Nothing is removed automatically.'};
}
export function diffReports(older, newer) {
  if(older.host!==newer.host)throw Error('Cannot compare audits from different TV IPs');
  const before=new Map(older.apps.map(a=>[a.id,a.title]));
  const after=new Map(newer.apps.map(a=>[a.id,a.title]));
  return {olderAt:older.scannedAt,newerAt:newer.scannedAt,
    installed:[...after].filter(([id])=>!before.has(id)).map(([id,title])=>({id,title})),
    removed:[...before].filter(([id])=>!after.has(id)).map(([id,title])=>({id,title})),
    firmwareChanged:older.firmware!==newer.firmware ? {from:older.firmware,to:newer.firmware}:null,
    note:'Changes reflect differences in launcher-visible inventory, not proof of uninstall or full system state.'};
}
export function batchSummary(job) {
  const completed=job.devices.filter(d=>['success','failed','cancelled','skipped'].includes(d.state)).length;
  return {id:job.id,startedAt:job.startedAt,finishedAt:job.finishedAt||null,state:job.state,total:job.devices.length,completed,devices:job.devices};
}
