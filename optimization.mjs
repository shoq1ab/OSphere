// Human-confirmed privacy and clutter review. No TV settings are remotely modified.
export const CHECKS = Object.freeze([
 {id:'live_plus',category:'Privacy',title:'Review Live Plus (viewing recognition)',instructions:'On the TV, open All Settings and look for General → Additional Settings → Live Plus. Set Off if offered and you do not want viewing recognition. Exact menu location may differ by model/firmware.',why:'Reduces optional content-recognition data collection when the feature is supported.',caution:'May reduce personalized recommendations or related smart features.'},
 {id:'agreements',category:'Privacy',title:'Review optional user agreements',instructions:'On the TV, open All Settings → General → About This TV / Additional Settings → User Agreements (wording varies). Read optional Viewing Information and Interest-Based Advertising agreements and decline those you do not want.',why:'LG distinguishes optional viewing-information and personalized advertising permissions.',caution:'Do not decline mandatory terms blindly; some smart features may require agreements.'},
 {id:'home_ads',category:'Home screen',title:'Look for Home Promotion',instructions:'Check All Settings → General → Home Settings or Additional Settings → Home Settings for a Home Promotion option. Disable it only if the toggle exists. Newer webOS menu paths do not necessarily apply to C9/CX.',why:'May reduce LG Home promotional content where available.',caution:'This toggle is firmware-dependent; mark Not available if absent.'},
 {id:'home_behavior',category:'Home screen',title:'Review power-on and home behavior',instructions:'Review the TV’s Home / General settings for available home auto-launch and recent input choices. Prefer a start-up behavior you actually want; record the original choice first.',why:'Can reduce unwanted trips through the home screen.',caution:'Names and availability vary. Never change service menus or firmware.'},
 {id:'optional_apps',category:'App clutter',title:'Review unused removable apps',instructions:'Open Applications in OLED Optimizer. Use the last audit to make a dry-run plan; remove only confirmed user-removable apps from LG Home if you no longer use them. Re-audit to compare.',why:'Reduces visible clutter and may recover app storage.',caution:'Uninstalling apps can remove their local data; no performance improvement is guaranteed.'},
 {id:'streaming_health',category:'Playback',title:'Validate Jellyfin playback after changes',instructions:'Test the existing Jellyfin app with one familiar video (including subtitles and audio). If trialing Moonfin, install it separately and compare playback before removing any client.',why:'Helps detect regressions in the streaming workflow you actually use.',caution:'No benchmark or automatic player configuration is performed.'}
]);
export const STATUSES = Object.freeze(['not_checked','needs_action','applied_unverified','verified','not_available']);
export function cleanOptimizationState(value) {
 if(!value || typeof value!=='object'||Array.isArray(value))throw Error('Invalid optimization update');
 if(!CHECKS.some(x=>x.id===value.checkId))throw Error('Unknown checklist item');
 if(!STATUSES.includes(value.status))throw Error('Invalid checklist status');
 if(typeof value.notes!=='string'||value.notes.length>1200||/[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(value.notes))throw Error('Notes must be plain text under 1200 characters');
 return {checkId:value.checkId,status:value.status,notes:value.notes.trim()};
}
export function completionSummary(entries={}){
 const items=CHECKS.map(x=>entries[x.id]?.status||'not_checked');
 return {total:items.length,verified:items.filter(x=>x==='verified').length,needsAction:items.filter(x=>x==='needs_action').length,reviewed:items.filter(x=>x!=='not_checked').length};
}
