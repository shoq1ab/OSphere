import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,access} from 'node:fs/promises';
import {runInNewContext} from 'node:vm';

test('app marks resolve bundled brands and use a bundled symbol for unfamiliar apps',async()=>{
 const script=await readFile(new URL('../launcher/app-icons.js',import.meta.url),'utf8');
 const context={window:{}};
 runInNewContext(script,context);
 const {lookup}=context.window.OSphereAppIcons;
 for(const [id,label,expected] of [
  ['com.google.youtubekids','YouTube Kids','youtube-kids'],
  ['youtube.leanback.v4','YouTube','youtube'],
  ['com.hulu.plus','Hulu','hulu'],['com.wbd.max','Max','max'],
  ['com.paramount.plus','Paramount+','paramount'],['org.pbs.pbskids','PBS Kids','pbskids'],
  ['com.spotify.kids','Spotify Kids','spotifykids'],['com.webos.app.home','LG Home','home'],
  ['amazon','Prime Video','prime'],['com.webos.app.discovery','LG Content Store','lgstore']
 ]){
  const mark=lookup(id,label);
  assert.equal(mark.id,expected);
  await access(new URL('../launcher/'+(mark.legacy?'icons/'+mark.legacy:'app-icons/'+mark.asset),import.meta.url));
 }
 for(const [id,title] of [['com.example.museum','Museum Explorer'],['com.example.local','Local Weather'],['123456','Unlisted app']]){
  const mark=lookup(id,title);
  assert.equal(mark.id,'custom');
  assert.equal(mark.asset,'app-grid.png');
 }
 await access(new URL('../launcher/app-icons/app-grid.png',import.meta.url));
});

test('catalog additions resolve real IDs and service aliases to local PNG artwork',async()=>{
 const script=await readFile(new URL('../launcher/app-icons.js',import.meta.url),'utf8');
 const context={window:{}};
 runInNewContext(script,context);
 const {lookup}=context.window.OSphereAppIcons;
 const fixtures=[
  ['com.afs.oledlauncher','OSphere Home','osphere'],
  ['amazon','Amazon Alexa','alexa'],['com.webos.app.alexa','Amazon Sprachassistent','alexa'],
  ['com.webos.app.gallery','Art Gallery','gallery'],['91812','Art Gallery','gallery'],
  ['90011','LG Channels','lgchannels'],['com.webos.app.discovery','LG Content Store','lgstore'],
  ['90012','LG Gaming Portal','lg-gaming-portal'],['com.webos.app.gameportal','Jeux','lg-gaming-portal'],
  ['com.afs.ospheremediatest','OSphere Media Test','osphere-media-test'],
  ['90013','Sports Alert','sports-alert'],['com.webos.app.sportsalert','알림','sports-alert'],
  ['com.webos.app.browser','Web Browser','browser'],
  ['com.palm.app.settings','Einstellungen','settings'],
  ['com.webos.app.livetv','Télévision','live-tv'],
  ['com.webos.app.photovideo','Photos & Videos','media-player'],
  ['com.webos.app.music','Musique','music-player'],
  ['com.webos.app.miracast','Screen Share','screen-share'],
  ['com.webos.app.homeconnect','Home Hub','home-dashboard'],
  ['webos.airplay','AirPlay','airplay'],
  ['lge.multiview','Multi View','multi-view'],
  ['com.webos.app.tvguide','TV Guide','tv-guide'],
  ['com.webos.app.tvuserguide','User Guide','user-guide'],
  ['org.webosbrew.hbchannel','Homebrew Channel','homebrew'],
  ['org.webosbrew.homechooser','Home Chooser','home-chooser'],
  ['com.google.youtubekids','YouTube Kids','youtube-kids'],
  ['vudu','Fandango at Home','fandango'],
  ['50001','Kanopy','kanopy'],['50002','Hoopla','hoopla'],['org.pbs.video','PBS','pbs'],
  ['50003','Vevo','vevo'],['50004','TuneIn','tunein'],['50005','Sirius XM','siriusxm'],
  ['50006','Qobuz','qobuz'],['50007','Filmzie','filmzie'],['50008','AMC+','amc-plus'],
  ['50009','Angel Studios','angel'],['org.moonlight_stream.moonlight','Moonlight','moonlight'],
  ['50010','Steam Link','steam-link'],['50011','RetroArch','retroarch'],['org.xbmc.kodi','Kodi','kodi'],
  ['50012','SmartOne IPTV','smartone'],['50013','SS IPTV','ss-iptv'],
  ['50014','Smarters Player Lite','iptv-smarters'],['50015','DuplexPlay','duplexplay'],
  ['50016','OTTPlayer','ottplayer'],['50017','Stremio','stremio'],['50018','TikTok','tiktok'],
  ['com.instantbits.cast.receiver','Web Video Caster','web-video-caster']
 ];
 for(const [id,title,expected] of fixtures){
  const mark=lookup(id,title);
  assert.equal(mark.id,expected,title);
  assert.equal(mark.asset,expected+'.png',title);
  const png=await readFile(new URL('../launcher/app-icons/'+mark.asset,import.meta.url));
  assert.equal(png.toString('hex',0,8),'89504e470d0a1a0a',title);
  assert.ok(png.readUInt32BE(16)<=176&&png.readUInt32BE(20)<=176,title);
 }
 assert.equal(lookup('cdp-30','Lecteur média').id,'plex');
 assert.equal(lookup('org.pbs.pbskids','PBS Kids').id,'pbskids');
 assert.equal(lookup('com.webos.app.inputpicker','Entrées').id,'hdmi');
});
