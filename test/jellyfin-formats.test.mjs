import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {runInNewContext} from 'node:vm';

const source=await readFile(new URL('../launcher/jellyfin-formats.js',import.meta.url),'utf8');
const scope={window:{}};
runInNewContext(source,scope);
const formats=scope.window.OSphereJellyfinFormats;
const video={Type:'Video',Codec:'h264',Width:1920,Height:1080,BitDepth:8,Level:42,RealFrameRate:24,VideoRangeType:'SDR'};
const audio={Type:'Audio',Index:0,Codec:'aac',Profile:'LC',Channels:2};
const media=(Container='mp4',picture=video,sound=audio,Bitrate=4200000)=>({
 Container,Bitrate,SupportsDirectPlay:true,MediaStreams:[picture,sound].filter(Boolean)
});
const direct=value=>formats.direct(value,formats.streams(value,'Audio')[0],{canPlayType:()=> 'maybe'});

test('CX direct-play trials use valid container and codec combinations',()=>{
 for(const [container,picture,sound,expected] of [
  ['mov,mp4,m4a,3gp,3g2,mj2',video,audio,'mp4'],
  ['mpegts',{...video,Codec:'mpeg2video'},{...audio,Codec:'mp2'},'ts'],
  ['webm',{...video,Codec:'vp9'},{...audio,Codec:'opus'},'webm'],
  ['mkv',{...video,Codec:'av1'},{...audio,Codec:'ac3'},'mkv'],
  ['avi',{...video,Codec:'mpeg4'},{...audio,Codec:'mp3'},'avi'],
  ['asf',{...video,Codec:'vc1'},{...audio,Codec:'wmav2'},'asf'],
  ['vob',{...video,Codec:'mpeg2video'},{...audio,Codec:'pcm_dvd'},'vob'],
  ['avi',{...video,Codec:'hevc'},audio,''],
  ['flv',{...video,Codec:'h264'},audio,''],
  ['mov',video,null,'mov']
 ])assert.equal(direct(media(container,picture,sound)),expected,container);
 assert.equal(direct({...media(),SupportsDirectPlay:false}),'');
 assert.equal(direct(media('mp4',{...video,IsInterlaced:true})),'');
 assert.equal(direct(media('mp4',{...video,BitDepth:10})),'');
});

test('CX 4K limits and HDR eligibility distinguish codec, profile, and HDR base layer',()=>{
 const uhd={...video,Width:3840,Height:2160,Level:51,RealFrameRate:30};
 assert.equal(direct(media('mp4',uhd,audio,50000000)),'mp4');
 assert.equal(direct(media('mp4',uhd,audio,50000001)),'');
 assert.equal(direct(media('mp4',{...uhd,RealFrameRate:60})),'');
 const hevc={...uhd,Codec:'hevc',BitDepth:10,Profile:'Main 10',Level:150,RealFrameRate:60};
 assert.equal(direct(media('mkv',{...hevc,VideoRangeType:'HDR10'},audio,60000000)),'mkv');
 assert.equal(direct(media('ts',{...hevc,VideoRangeType:'HLG'})),'ts');
 assert.equal(direct(media('mp4',{...hevc,VideoRangeType:'DOVI',DvProfile:5})),'mp4');
 assert.equal(direct(media('mkv',{...hevc,VideoRangeType:'DOVI',DvProfile:5})),'');
 const hdr10Base={...hevc,VideoRangeType:'DOVIWithHDR10Plus',DvProfile:8,DvBlSignalCompatibilityId:1};
 assert.equal(direct(media('mkv',hdr10Base)),'mkv');
 assert.equal(direct(media('mkv',{...hdr10Base,DvBlSignalCompatibilityId:4})),'');
 assert.equal(direct(media('mkv',{...hevc,Level:156})),'');
});

test('unsupported and multi-track audio route to compatible AAC without unnecessary video conversion',()=>{
 for(const codec of ['dts','dca','truehd','eac3_atmos','ac4','mpegh_3d_audio']){
  const file=media('mkv',video,{...audio,Codec:codec});
  assert.equal(direct(file),'');
  assert.equal(formats.copyCodec(file), 'h264');
 }
 assert.equal(direct(media('mp4',video,{...audio,Profile:'Main'})),'');
 const multi=media();
 multi.MediaStreams.push({...audio,Index:1,Codec:'ac3'});
 assert.equal(direct(multi),'');
 assert.equal(formats.copyCodec(multi), 'h264');
 const hdr={...video,Codec:'hevc',BitDepth:10,Width:3840,Height:2160,Level:150,VideoRangeType:'HDR10'};
 assert.equal(formats.copyCodec(media('mkv',hdr)), 'hevc');
 assert.equal(formats.copyCodec(media('mkv',{...hdr,VideoRangeType:'DOVIWithHDR10'})),'');
 assert.equal(formats.copyCodec(media('mkv',{...hdr,VideoRangeType:'DOVIWithHDR10Plus',
  DvProfile:8,DvBlSignalCompatibilityId:1},{...audio,Codec:'truehd'},10800000)),'hevc');
 assert.equal(formats.copyCodec(media('mkv',{...hdr,VideoRangeType:'DOVI',DvProfile:5})),'');
 assert.equal(formats.copyCodec(media('mkv',{...video,Width:3840,Height:2160,Level:51},{...audio,Codec:'dts'},28000000)),'h264');
 assert.equal(formats.copyCodec(media('mkv',video,audio,50000001)),'');
});

test('HLS profiles cap quality, retain selected video for copy, and describe subtitle delivery',()=>{
 const medium=formats.hlsProfile(formats.qualities[2],'',{Codec:'pgssub'});
 const width=medium.CodecProfiles[0].Conditions.find(entry=>entry.Property==='Width');
 assert.equal(width.Value,'1280');
 assert.equal(medium.MaxStreamingBitrate,4000000);
 assert.equal(medium.TranscodingProfiles[0].VideoCodec,'h264');
 assert.equal(medium.TranscodingProfiles[0].AudioCodec,'aac');
 assert.equal(medium.TranscodingProfiles[0].Container,'ts');
 assert.equal(formats.hlsProfile(formats.qualities[2],'',null,'mp4').TranscodingProfiles[0].Container,'mp4');
 assert.equal(medium.SubtitleProfiles[0].Method,'Encode');
 assert.equal(formats.hlsProfile(formats.qualities[0],'hevc').TranscodingProfiles[0].VideoCodec,'hevc');
 assert.equal(formats.hlsProfile(formats.qualities[0],'h264').MaxStreamingBitrate,50000000);
 for(const Codec of ['vtt','srt','subrip','mov_text'])assert.equal(formats.textSubtitle({Codec}),true);
 for(const Codec of ['pgssub','dvdsub','ass','ssa'])assert.equal(formats.textSubtitle({Codec}),false);
});

test('Compatibility MP4 requests 720p H.264 and stereo AAC over HTTP',()=>{
 const preset=formats.qualities.find(quality=>quality.id==='compatibility');
 assert.equal(preset.height,720);
 const profile=formats.progressiveProfile(preset,{Codec:'pgssub'});
 const output=profile.TranscodingProfiles[0];
 assert.equal(output.Protocol,'http');
 assert.equal(output.Container,'mp4');
 assert.equal(output.VideoCodec,'h264');
 assert.equal(output.AudioCodec,'aac');
 assert.equal(output.MaxAudioChannels,'2');
 assert.equal(profile.MaxStreamingBitrate,4000000);
 assert.equal(profile.SubtitleProfiles[0].Method,'Encode');
});
