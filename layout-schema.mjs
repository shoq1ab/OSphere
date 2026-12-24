import {validatePinVerifier} from './household-pin.mjs';
import {validIconRef} from './launcher-icons.mjs';

/* Validated launcher layouts. UI controls and TV publishing share this schema. */
export const youtubeAppId='youtube.leanback.v4';
export const defaultTiles=[
 {label:'Jellyfin',appId:'org.jellyfin.webos',glyph:'▶'},
 {label:'YouTube',appId:youtubeAppId,glyph:'▷'},
 {label:'Netflix',appId:'netflix',glyph:'N'},
 {label:'Prime Video',appId:'amazon',glyph:'◉'},
 {label:'HDMI 1',appId:'com.webos.app.hdmi1',glyph:'▣'},
 {label:'LG Home',appId:'com.webos.app.home',glyph:'⌂'}
];
export const THEMES = ['cinematic','minimal','entertainment','neon','glass','retro','family','easy-read','contrast','osphere-tv','osphere-tv-minimal','osphere-tv-glass','osphere-tv-neon','osphere-tv-family','osphere-minimal','osphere-minimal-ember','osphere-minimal-white','osphere-minimal-obsidian','osphere-minimal-spatial'];
const ELEMENTS = ['hero','apps','inputs','clock','divider'];
const TILE_STYLES = ['rounded','square','pill','poster'];
const TYPOGRAPHY = ['modern','elegant','bold','retro'];
const WALLPAPERS = ['aurora','midnight','sunset','none','custom'];
const SECTION_SIZES=['compact','normal','spacious'];
const TILE_SIZES=['normal','wide'];
const LAYOUT_MODES=['grid','ambientDock'];
const DOCK_STYLES=['glass','solid','transparent'];
const DOCK_POSITIONS=['center','left','full'];
const DOCK_SIZES=['compact','regular','large','xl'];
const DOCK_HEIGHTS=['low','normal','raised'];
const WALLPAPER_POSITIONS=['top','center','bottom'];
const IDLE_MINUTES=[0,2,5,10];
const FOCUS_EFFECTS=['glow','zoom','outline'];
const HERO_MODES=['auto','theme','resume','latest'];
const KIDS_THEMES=['playroom-pop','space-explorer','bright'];
const DEFAULT_PROFILE_ENTRIES=[{name:'Kids',type:'kids'},{name:'Adult',type:'adult'}];
export function canAllowKidsApp(id,allowYouTube=false){
 const key=id.toLowerCase();
 if(/^(com\.(webos|palm)\.|luna\.)/.test(key))return false;
 const compact=key.replace(/[^a-z0-9]/g,'');
 return !compact.includes('youtube')||compact.includes('youtubekids')||(allowYouTube&&id===youtubeAppId);
}
function validateProfiles(value,tiles){
 if(!value||value.enabled===false)return null;
 if(value.enabled!==true)throw Error('Enable or disable household profiles');
 const allowYouTube=value.allowYouTube===undefined?false:value.allowYouTube;
 if(typeof allowYouTube!=='boolean')throw Error('Choose whether Kids can use standard YouTube');
 const kidsAppIds=value.kidsAppIds;
 if(!Array.isArray(kidsAppIds)||new Set(kidsAppIds).size!==kidsAppIds.length||
    kidsAppIds.some(id=>typeof id!=='string'||!canAllowKidsApp(id,allowYouTube)||!tiles.some(tile=>tile.appId===id))){
  throw Error('Choose eligible Kids apps from the saved shortcuts');
 }
 const kidsTheme=value.kidsTheme===undefined?KIDS_THEMES[0]:value.kidsTheme;
 if(!KIDS_THEMES.includes(kidsTheme))throw Error('Choose a built-in Kids theme');
 const entries=value.entries===undefined?DEFAULT_PROFILE_ENTRIES:value.entries;
 if(!Array.isArray(entries)||entries.length!==DEFAULT_PROFILE_ENTRIES.length)throw Error('Configure both household profiles');
 const profiles=entries.map(entry=>{
  const name=typeof entry?.name==='string'?entry.name.trim():'';
  if(!name||name.length>24||/[\p{Cc}\u202a-\u202e\u2066-\u2069]/u.test(name))throw Error('Profile names must contain 1–24 characters');
  if(!['kids','adult'].includes(entry.type))throw Error('Choose Kids or Adult for each profile type');
  return {name,type:entry.type};
 });
 if(new Set(profiles.map(profile=>profile.name.normalize('NFC').toLowerCase())).size!==profiles.length)throw Error('Choose different names for the two profiles');
 const kidsJellyfin=value.kidsJellyfin===undefined?false:value.kidsJellyfin;
 if(typeof kidsJellyfin!=='boolean')throw Error('Choose whether Kids can display Jellyfin artwork');
 const needsPin=kidsJellyfin||profiles.some(profile=>profile.type==='adult');
 const pinVerifier=needsPin||value.pinVerifier!=null?validatePinVerifier(value.pinVerifier):null;
 return {enabled:true,kidsAppIds,pinVerifier,kidsTheme,entries:profiles,kidsJellyfin,...(allowYouTube?{allowYouTube:true}:{})};
}
export function validateLayout(value){
 if(!value || typeof value!=='object'||Array.isArray(value))throw Error('Invalid launcher design');
 const title=String(value.title||'My TV').trim();
 if(title.length<1||title.length>45)throw Error('Title must be 1–45 characters');
 const accent=String(value.accent||'#65d9cd'),background=String(value.background||'#0b1524');
 if(!/^#[0-9a-fA-F]{6}$/.test(accent)||!/^#[0-9a-fA-F]{6}$/.test(background))throw Error('Choose valid color values');
 if(![3,4,5,6].includes(value.columns))throw Error('Choose 3–6 columns');
 const theme=value.theme===undefined?'cinematic':String(value.theme);
 const wallpaper=value.wallpaper===undefined?'aurora':String(value.wallpaper);
 if(!THEMES.includes(theme)||!WALLPAPERS.includes(wallpaper))throw Error('Choose a built-in theme and wallpaper');
 const showClock=value.showClock===undefined?true:value.showClock;
 if(typeof showClock!=='boolean')throw Error('Clock setting must be on or off');
 const elements=value.elements===undefined?['hero','apps']:value.elements;
 if(!Array.isArray(elements)||elements.length<1||elements.length>5||elements.some(x=>!ELEMENTS.includes(x))||new Set(elements).size!==elements.length||!elements.includes('apps'))throw Error('Choose valid home elements (app grid required)');
 const tileStyle=value.tileStyle===undefined?'rounded':String(value.tileStyle);
 const typography=value.typography===undefined?'modern':String(value.typography);
 if(!TILE_STYLES.includes(tileStyle))throw Error('Choose a valid tile shape');
 if(!TYPOGRAPHY.includes(typography))throw Error('Choose a valid text style');
 if(!Array.isArray(value.tiles)||value.tiles.length<1||value.tiles.length>24)throw Error('Choose 1–24 shortcuts');
 const sectionSizes={};for(const element of ELEMENTS){const size=value.sectionSizes?.[element]||'normal';if(!SECTION_SIZES.includes(size))throw Error('Invalid section size');sectionSizes[element]=size;}
 const layoutMode=value.layoutMode===undefined?'grid':String(value.layoutMode);
 if(!LAYOUT_MODES.includes(layoutMode))throw Error('Choose a valid home screen layout');
 const dockStyle=value.dockStyle===undefined?'glass':String(value.dockStyle);
 const dockPosition=value.dockPosition===undefined?'center':String(value.dockPosition);
 const dockSize=value.dockSize===undefined?'regular':String(value.dockSize);
 const focusEffect=value.focusEffect===undefined?'glow':String(value.focusEffect);
 const showLabels=value.showLabels===undefined?true:value.showLabels;
 const showGreeting=value.showGreeting===undefined?false:value.showGreeting;
 const dimLevel=value.dimLevel===undefined?24:value.dimLevel;
 const dockHeight=value.dockHeight===undefined?'normal':String(value.dockHeight);
 const wallpaperPosition=value.wallpaperPosition===undefined?'center':String(value.wallpaperPosition);
 const idleMinutes=value.idleMinutes===undefined?0:value.idleMinutes;
 if(!DOCK_STYLES.includes(dockStyle)||!DOCK_POSITIONS.includes(dockPosition)||!DOCK_SIZES.includes(dockSize)||!FOCUS_EFFECTS.includes(focusEffect))throw Error('Choose valid dock settings');
 if(typeof showLabels!=='boolean'||typeof showGreeting!=='boolean'||!Number.isInteger(dimLevel)||dimLevel<0||dimLevel>70)throw Error('Choose valid dock display settings');
 if(!DOCK_HEIGHTS.includes(dockHeight)||!WALLPAPER_POSITIONS.includes(wallpaperPosition)||!IDLE_MINUTES.includes(idleMinutes))throw Error('Choose valid dock position, wallpaper framing, and idle dimming settings');
 const tiles=value.tiles.map(t=>{
  if(!t||typeof t.label!=='string'||!t.label.trim()||t.label.length>28||typeof t.appId!=='string'||!/^[a-zA-Z0-9._-]{2,110}$/.test(t.appId))throw Error('Invalid app shortcut');
  const size=t.size||'normal';
  if(!TILE_SIZES.includes(size))throw Error('Invalid shortcut size');
  if(t.icon!==undefined&&!validIconRef(t.icon))throw Error('Invalid shortcut icon');
  return {label:t.label.trim(),appId:t.appId,glyph:String(t.glyph||'▶').slice(0,4),size,...(t.icon?{icon:t.icon}:{})};
 });
 if(new Set(tiles.map(t=>t.appId)).size!==tiles.length)throw Error('Remove duplicate shortcuts');
 const iconFinish=value.iconFinish===undefined?'auto':String(value.iconFinish);
 if(!['auto','cinematic','oled','glass','arcade','family'].includes(iconFinish))throw Error('Choose a valid icon finish');
 // Older builds stored "off" for the untouched setting as well as the
 // wallpaper option. A paired TV now defaults to its live library.
 const jellyfinHero=value.jellyfinHero===undefined||value.jellyfinHero==='off'?'auto':String(value.jellyfinHero);
 if(!HERO_MODES.includes(jellyfinHero))throw Error('Choose a valid Jellyfin hero mode');
 const profiles=validateProfiles(value.profiles,tiles);
 if(value.liveHomeChooserApps!==undefined&&typeof value.liveHomeChooserApps!=='boolean')throw Error('Choose whether to use the Home Chooser app list');
 return {title,accent,background,columns:value.columns,theme,wallpaper,showClock,tileStyle,typography,elements,sectionSizes,layoutMode,dockStyle,dockPosition,dockSize,focusEffect,showLabels,showGreeting,dimLevel,dockHeight,wallpaperPosition,idleMinutes,iconFinish,jellyfinHero,tiles,...(profiles?{profiles}:{}),...(value.liveHomeChooserApps?{liveHomeChooserApps:true}:{})};
}
