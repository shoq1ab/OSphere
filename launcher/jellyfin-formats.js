/* Jellyfin video negotiation for LG webOS. See docs/JELLYFIN-PLAYBACK.md. */
(function(){
 'use strict';
 var pcm='pcm_s16le,pcm_s24le,pcm_s16be,pcm_s24be';
 var wideAudio='aac,ac3,eac3,mp3';
 var legacyAudio='mp1,mp2,mp3';
 var profiles=[
  ['mp4,m4v,mov','h264,hevc,mpeg4,av1',wideAudio],
  ['mkv','h264,hevc,mpeg2video,mpeg4,vp8,vp9,av1',wideAudio+',mp1,mp2,'+pcm],
  ['ts,mpegts,mts,m2ts,trp,tp','h264,hevc,mpeg2video',wideAudio+',mp1,mp2,'+pcm],
  ['webm','vp8,vp9,av1','opus,vorbis'],
  ['avi','h264,mpeg4,mjpeg',legacyAudio+',ac3,adpcm_ms,adpcm_ima_wav,'+pcm],
  ['asf,wmv','vc1,wmv3','wmav2'],
  ['3gp,3g2','h264,mpeg4','aac,amr_nb,amr_wb'],
  ['mpg,mpeg,dat','mpeg1video,mpeg2video',legacyAudio],
  ['vob','mpeg1video,mpeg2video','ac3,'+legacyAudio+',pcm_dvd']
 ];
 var qualities=[
  {id:'auto',label:'Auto',width:1920,height:1080,bitrate:6000000},
  {id:'1080',label:'1080p · 12 Mbps',width:1920,height:1080,bitrate:12000000},
  {id:'720',label:'720p · 4 Mbps',width:1280,height:720,bitrate:4000000},
  {id:'480',label:'480p · 2 Mbps',width:854,height:480,bitrate:2000000},
  {id:'compatibility',label:'Compatibility MP4 · 720p',width:1280,height:720,bitrate:4000000}
 ];
 function includes(list,value){return list.split(',').indexOf(value)>=0;}
 function streams(source,type){
  return (Array.isArray(source.MediaStreams)?source.MediaStreams:[]).filter(function(stream){
   return stream&&stream.Type===type;
  });
 }
 function picture(source){
  return streams(source,'Video').filter(function(stream){return !stream.IsExternal&&!stream.IsAttachedPic;})[0];
 }
 function container(source){
  var name=String(source.Container||'').toLowerCase(),first=name.split(',')[0];
  if(first==='matroska')return 'mkv';
  if(first==='mpegts')return 'ts';
  if(first==='mov'&&includes(name,'mp4'))return 'mp4';
  if(first==='mpeg'&&includes(name,'vob'))return 'vob';
  return first;
 }
 function range(stream){
  return stream.VideoRangeType||stream.VideoRange||'SDR';
 }
 function hdr10BaseLayer(video){
  return Number(video.DvProfile)===8&&Number(video.DvBlSignalCompatibilityId)===1&&/^DOVI(?:With)?HDR10/.test(range(video));
 }
 function compatiblePicture(video,format){
  if(!video||video.IsInterlaced||video.IsAnamorphic||video.HasGMC||video.HasQpel||
     !(video.Width>0&&video.Height>0))return false;
  var fps=Number(video.RealFrameRate||video.AverageFrameRate)||0;
  var width=video.Width,height=video.Height,depth=Number(video.BitDepth)||8,level=Number(video.Level)||0;
  var profile=String(video.Profile||'').toLowerCase(),hdr=range(video);
  var hd=width<=1920&&height<=1080;
  if(width>3840||height>2160||fps>60)return false;
  if(video.Codec==='h264'){
   return hdr==='SDR'&&depth<=8&&(!profile||includes('baseline,constrained baseline,main,high',profile))&&
    level<=(hd?42:51)&&(hd||fps<=30);
  }
  if(video.Codec==='hevc'){
   var dolbyMp4=includes('mp4,m4v,mov',format)&&hdr==='DOVI'&&Number(video.DvProfile)===5;
   return depth<=10&&level<=153&&(!profile||includes('main,main 10,main10',profile))&&
    (includes('SDR,HDR10,HDR10Plus,HLG',hdr)||hdr10BaseLayer(video)||dolbyMp4);
  }
  if(video.Codec==='vp9'||video.Codec==='av1'){
   return depth<=10&&includes('SDR,HDR10,HLG',hdr)&&
    (!profile||(video.Codec==='av1'?profile==='main':includes('profile 0,profile 2,0,2',profile)));
  }
  return hd&&depth<=8&&hdr==='SDR';
 }
 function compatibleAudio(audio,profile){
  if(!audio)return true;
  var aacMain=audio.Codec==='aac'&&/^main$/i.test(audio.Profile||'');
  var maxChannels=/^pcm|adpcm|^mp[123]$|^amr|^vorbis$/.test(audio.Codec)?2:6;
  return !aacMain&&audio.Channels>0&&audio.Channels<=maxChannels&&includes(profile[2],audio.Codec);
 }
 function direct(source,audio,videoElement){
  var format=container(source),video=picture(source);
  var profile=profiles.filter(function(row){return includes(row[0],format);})[0];
  var bitrate=Number(source.Bitrate)||0;
  if(!profile||!compatiblePicture(video,format)||!includes(profile[1],video.Codec)||
     !compatibleAudio(audio,profile)||source.SupportsDirectPlay!==true||
     streams(source,'Audio').length>1)return '';
  if(!/^(h264|hevc|vp9|av1)$/.test(video.Codec)&&bitrate>20000000)return '';
  if(bitrate>streamCeiling(video.Codec))return '';
  // LG's 4K AVC/HEVC table names MKV, MP4 and TS with AAC or Dolby audio.
  if((video.Width>1920||video.Height>1080)&&/^(h264|hevc)$/.test(video.Codec)&&
     (!includes('mkv,mp4,ts',format)||(audio&&!includes('aac,ac3,eac3',audio.Codec))))return '';
  if(format==='webm'&&(!videoElement||!videoElement.canPlayType('video/webm')))return '';
  return format;
 }
 function streamCeiling(codec){return codec==='hevc'?60000000:50000000;}
 function copyCodec(source){
  var video=picture(source);
  if(!compatiblePicture(video,'ts')||!includes('h264,hevc',video.Codec)||
     !(source.Bitrate>0)||source.Bitrate>streamCeiling(video.Codec))return '';
  var hdr=range(video);
  return includes('SDR,HDR10,HDR10Plus,HLG',hdr)||hdr10BaseLayer(video)?video.Codec:'';
 }
 function textSubtitle(stream){
  return !!stream&&includes('vtt,webvtt,srt,subrip,mov_text,tx3g',String(stream.Codec||'').toLowerCase());
 }
 function ceiling(property,value){
  return {Condition:'LessThanEqual',Property:property,Value:String(value),IsRequired:true};
 }
 function directProfile(){
  return {Name:'OSphere LG webOS',MaxStreamingBitrate:60000000,
   DirectPlayProfiles:profiles.map(function(row){
    return {Container:row[0],VideoCodec:row[1],AudioCodec:row[2],Type:'Video'};
   }),TranscodingProfiles:[],SubtitleProfiles:[]};
 }
 function streamingProfile(quality,video,subtitle,container,progressive){
  var codecs=video?[video]:['h264'];
  return {Name:progressive?'OSphere LG webOS progressive MP4':'OSphere LG webOS HLS',
   MaxStreamingBitrate:video?streamCeiling(video):quality.bitrate,DirectPlayProfiles:[],
   SubtitleProfiles:subtitle?[{Format:subtitle.Codec,Method:'Encode'}]:[],
   CodecProfiles:video?[]:[{Type:'Video',Codec:'h264',Conditions:[
    ceiling('Width',quality.width),ceiling('Height',quality.height),ceiling('VideoLevel',42),ceiling('VideoBitDepth',8)
   ]}],
   TranscodingProfiles:[{Type:'Video',Context:'Streaming',Protocol:progressive?'http':'hls',Container:container==='mp4'?'mp4':'ts',
    VideoCodec:codecs.join(','),AudioCodec:'aac',MaxAudioChannels:'2',MinSegments:1}]
  };
 }
 function hlsProfile(quality,video,subtitle,segmentContainer){
  return streamingProfile(quality,video,subtitle,segmentContainer,false);
 }
 function progressiveProfile(quality,subtitle){
  return streamingProfile(quality,'',subtitle,'mp4',true);
 }
 window.OSphereJellyfinFormats={streams:streams,picture:picture,range:range,container:container,direct:direct,
  directProfile:directProfile,hlsProfile:hlsProfile,progressiveProfile:progressiveProfile,copyCodec:copyCodec,textSubtitle:textSubtitle,qualities:qualities};
})();
