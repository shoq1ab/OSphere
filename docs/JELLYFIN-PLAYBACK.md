# Jellyfin video playback on LG CX

OSphere Home uses the webOS media element for direct playback and Jellyfin HLS. The CX is a 4K webOS 5.0 TV. This profile targets the app playback limits LG publishes for that platform. Individual files can behave differently based on metadata, firmware, the audio output chain, and the Jellyfin server. [LG CX specifications](https://www.lg.com/uk/tvs/oled-tv/oled65cx5lb/) · [webOS 5.0 AV specification](https://webostv.developer.lge.com/develop/specifications/video-audio-50)

## What Auto tries

| Source container | Video considered for Direct Play | Audio considered for Direct Play |
| --- | --- | --- |
| MP4, M4V, MOV | H.264, HEVC, MPEG-4 Part 2, AV1 | AAC, AC-3, E-AC-3, MP3 |
| MKV | H.264, HEVC, VP8, VP9, AV1, MPEG-2, MPEG-4 Part 2 | AAC, AC-3, E-AC-3, MPEG audio layers I–III, selected PCM |
| MPEG transport stream (TS, MTS, M2TS, TRP, TP) | H.264, HEVC, MPEG-2 | AAC, AC-3, E-AC-3, MPEG audio layers I–III, selected PCM |
| WebM | VP8, VP9, AV1 | Opus, Vorbis, subject to the media element’s WebM capability |
| AVI | H.264, MPEG-4 Part 2 including Xvid, Motion JPEG | MPEG audio layers I–III, AC-3, selected PCM and ADPCM |
| ASF, WMV | Supported VC-1 and WMV3 | WMA Standard where reported as WMAv2 |
| 3GP, 3G2 | H.264, MPEG-4 Part 2 | AAC, AMR-NB, AMR-WB |
| MPG, MPEG, DAT | MPEG-1, MPEG-2 | MPEG audio layers I–III |
| VOB | MPEG-1, MPEG-2 | AC-3, MPEG audio layers I–III, DVD LPCM |

Direct Play also requires Jellyfin to authorize it and the selected source to have one audio track or be silent. Selecting audio in a multi-track source requests a Jellyfin stream with the chosen track. The player applies LG’s narrower 4K AVC/HEVC container and audio table. It requests AVC up to 4K30 at Level 5.1 or 1080p60 at Level 4.2. HEVC Main/Main 10, VP9 and AV1 can be attempted up to 4K60. The ceiling is 50 Mbps for AVC, VP9 and AV1 and 60 Mbps for HEVC. Interlaced, anamorphic, GMC/Qpel and other unusual profiles go through conversion. [webOS 5.0 AV specification](https://webostv.developer.lge.com/develop/specifications/video-audio-50)

- **HDR**. OSphere attempts compatible HDR10 and HLG. Dolby Vision Profile 5 is attempted in compatible MP4-family sources, subject to the 4K container check. Profile 8.1 is eligible when Jellyfin reports an HDR10-compatible base layer. Playback details shows source metadata. The TV’s picture mode is the check for the actual output signal. When Jellyfin re-encodes HDR for the fallback, SDR tone mapping depends on the server. [LG CX specifications](https://www.lg.com/uk/tvs/oled-tv/oled65cx5lb/) · [Jellyfin transcoding](https://jellyfin.org/docs/general/post-install/transcoding/)
- **Audio conversion**. The CX model year excludes DTS. DTS, DTS-HD, TrueHD and other unsupported or unconfirmed tracks are sent through Jellyfin for AAC output. Auto can request video copy for eligible 4K AVC and HEVC, including HDR10, HLG, and Dolby Vision Profile 8.1 when Jellyfin identifies an HDR10-compatible base layer. Profile 5 stays eligible for Direct Play in supported MP4 files. Jellyfin decides whether it can copy the video, and the TV’s picture mode shows the resulting HDR signal. LG lists AC-4 and MPEG-H support for selected models. OSphere requests conversion for these tracks. [LG model-year codec notes](https://www.lg.com/us/support/help-library/lg-tv-supported-video-codecs-for-connected-usb-devices-CT10000018-20153095976198) · [Jellyfin codec support](https://jellyfin.org/docs/general/clients/codec-support/)
- **Subtitles**. SRT, WebVTT and supported MP4 text tracks are requested through Jellyfin as WebVTT. Image subtitles such as PGS and VobSub, and styled ASS/SSA, use Jellyfin burn-in when the server can render them. The player lets you change the track or turn it off. [Jellyfin subtitle API](https://typescript-sdk.jellyfin.org/functions/generated-client.SubtitleApiFp.html) · [webOS 5.0 AV specification](https://webostv.developer.lge.com/develop/specifications/video-audio-50)
- **Video conversion**. The compatibility route requests H.264 and stereo AAC in MPEG-TS HLS. Select 1080p, 720p or 480p yourself under **Playback options → Quality**. Each setting is a ceiling. Auto tries up to 1080p H.264 when video copy is unavailable or fails. If that stream fails to start or times out during playback, Auto tries 720p once. If the TV then rejects the format or cannot decode it, the player requests H.264/AAC in fragmented MP4 HLS once. If the TV rejects the HLS formats or fails while seeking to the saved position, OSphere can ask Jellyfin for a single progressive H.264/AAC MP4 stream starting at that position. Manual quality retains its resolution ceiling for each route. Jellyfin decides the available output, and the player shows the actual dimensions once frames arrive. LG publishes 1× playback and seeking for this path. [LG streaming specification](https://webostv.developer.lge.com/develop/specifications/streaming-protocol-drm) · [Jellyfin PlaybackInfo](https://typescript-sdk.jellyfin.org/interfaces/generated-client.PlaybackInfoDto.html)

The format table covers video files in the Jellyfin Movies and TV Shows player. LG also lists standalone MP3, WAV, Ogg Vorbis, WMA and FLAC support. Those file types belong to a separate music-library workflow. [webOS 5.0 audio specification](https://webostv.developer.lge.com/develop/specifications/video-audio-50)

## Watching on the TV

Open a title from the hero, Continue Watching, or Browse Library. Playback resumes from your saved position. Changing the audio track or quality, or recovering from a failed stream, carries the position into the new stream. The player seeks on the TV for HLS and requests a new server offset for progressive MP4 when the desired position is outside the current seekable range. Use the D-pad or Magic Remote to show the controls, seek, pause, or jump ten seconds. Open **Audio** or **Subtitles** directly from the playback bar. The check mark identifies the active track. Choose **Off** to remove subtitles. Text subtitle changes keep the current stream running. Audio and burn-in changes may reload the stream at the current position and preserve a paused player. Use **Playback options** for version selection, quality, or **Start over**. The player shows **Next episode** when Jellyfin returns a following episode. Back closes the options first and returns focus to the original card when you exit the player. The LG Play and Pause keys control playback, and Stop pauses in place. [LG Magic Remote key codes](https://webostv.developer.lge.com/develop/guides/magic-remote) Active playback keeps the current Adult session open. The normal PIN expiry resumes after playback activity stops.

If playback fails, the recovery screen shows the resume position and offers **Retry**, **Play from beginning** when there is saved progress, **Playback options**, and **Open Jellyfin app**. Under **Playback details**, the player shows the source codec, range, selected audio and subtitles, requested stream route, output resolution, first-frame timing, and failed routes. The display excludes account tokens and stream URLs.

## Physical CX validation

| Try | Confirm on the TV |
| --- | --- |
| AVC/AAC MP4 | Direct Play, timeline seeking, playback beyond 30 minutes, resume, and focus on Back |
| HEVC Main 10 HDR10 and HLG | Direct Play and LG picture mode |
| Dolby Vision Profile 5 MP4 and Profile 8.1 MKV/MP4 | Exact container and audio codec, stream route, first-frame timing, and LG picture mode |
| DTS or TrueHD with otherwise compatible video | Selected audio is audible and the Jellyfin dashboard shows whether video was copied |
| VP9 and AV1 | Exact container, pixel format and resolution, audio output, and correct colors |
| MPEG-2 or VC-1 | Direct attempt or playable conversion with the correct aspect ratio |
| SRT, PGS, ASS, and two audio languages | Track changes preserve position, subtitle off removes captions, burn-in reports video conversion |
| Poor network and high-bitrate media | Buffering state, lower quality, Retry, and normal Return focus |
| Two consecutive episodes | End screen or Next episode, completed state and start/stop updates associated with the correct items |

A browser fixture verifies negotiation, reports, and player controls. Native HLS, HDR and hardware audio decoding still require the physical CX. If HLS does not play, record the exact error and check the Jellyfin dashboard and corresponding FFmpeg log. [Jellyfin troubleshooting](https://jellyfin.org/docs/general/administration/troubleshooting/)
