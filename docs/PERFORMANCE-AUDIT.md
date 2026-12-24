# OSphere performance audit

Local Control 1.9.11 and OSphere Home 0.10.11 were compared with the previous release in Chromium. The dashboard fixture had three registered TVs and saved scans. Startup counts cover the first 6.5 seconds after the TV selector was populated. Jellyfin used a controlled library response with three titles in Continue Watching, five in Recently Added, and a featured title.

| Measurement | 1.9.10 | 1.9.11 |
| --- | ---: | ---: |
| TV-list requests on dashboard startup | 6 | 1 |
| Task-status requests during the startup sample | 6 | 1 |
| Preview asset requests before opening Design Home | 31 | 0 |
| Artwork requests on a progress-only Jellyfin refresh | 9 | 0 |
| Artwork requests when one visible title's image tag changes | 9 | 3 |

The initial Jellyfin load still fetched nine images in the fixture. The changed title appears in both shelves and in the hero, so updating that title generated three requests. The refresh still queried both library feeds and updated visible watch progress. The focused card kept its DOM node and remote focus.

## Local Control

- One registered-TV response populates the TV picker and management cards. The server groups saved reports by TV in one pass per registry or command-center request.
- The live TV preview waits for Design Home, and the drag-and-drop outline paints when expanded. Command Center, Privacy Settings, App Hub, and the install panel load their data when opened.
- Task status checks run every 1.2 seconds during an operation and every 15 seconds while idle. They pause while the dashboard is hidden and resume when it becomes visible.
- Static frontend resources can be revalidated and reused across preview refreshes. TV layouts and private artwork retain their existing no-store behavior.
- The current Design Home preview replaces the legacy static launcher mockup. The release removes two duplicate JPEGs, a separate preview-button script, a no-op editor control, and seven superseded release notes. The previous ZIP retains the notes.

## OSphere Home

- Media cards use Jellyfin item IDs and image tags to retain existing artwork while metadata and progress update. Removed or replaced cards release their object URLs. The hero also skips retrieval when its image is current.
- Jellyfin hero images are requested within 1920 × 1080 and thumbnails within 800 × 450. On LG UHD models, webOS web-app graphics use a 1920 × 1080 surface. Video playback has its own resolution. [LG app resolution](https://webostv.developer.lge.com/develop/specifications/app-resolution)
- The configured idle dimmer uses a one-shot timer. Unpaired sessions and hidden launcher pages pause periodic Jellyfin requests. The display clock runs only when enabled, and the embedded preview renders a static clock.
- The remaining layered TV styles contain overlapping rules. Changing their order can affect focus and layout across themes. Profile on the CX before removing those rules, using LG's compatible Web Inspector. [LG Web Inspector](https://webostv.developer.lge.com/develop/getting-started/app-debugging)

## Testing on your LG TV

Compare the same theme and shortcuts on both builds. Measure from pressing Home until the first tile accepts input, hold a directional key across the dock, and return from Jellyfin after changing watch progress. Repeat at least three times. Check the first launch after a reboot separately from a return to an already-running launcher. The Chromium results quantify work removed. Startup time and remote responsiveness on a physical CX still need measurement.

If LG Home and other apps slow down too, check for low-memory messages. LG recommends turning off Quick Start+ and power-cycling for memory-related restarts. Quick Start+ helps the TV resume sooner from standby. Remove unused apps through LG Home if storage is low. [LG memory troubleshooting](https://www.lg.com/us/support/help-library/lg-tv-memory-shortage-error-app-wont-run--20154522128317) · [LG Quick Start+ instructions](https://www.lg.com/us/support/help-library/how-to-turn-quick-start-on-or-off-on-your-lg-tv--20155512833565) · [LG app management](https://www.lg.com/us/support/help-library/how-to-install-delete-apps-on-your-lg-tv--20155331395481)

## v1.9.22 launcher performance

| Path | Change |
| --- | --- |
| Startup | Load the Jellyfin library and player only when opened. The deferred group is 49,091 bytes in the v1.9.21 startup baseline. |
| Easy Read navigation | Calculate rows once and reuse them until controls, content, or viewport dimensions change. A controlled 40-key navigation run dropped from 480 geometry reads in v1.9.21 to 12 in v1.9.22. |
| All Apps | Reuse the rendered app-button list on arrow presses. It is refreshed when the inventory, search, or editing state changes. |
| Rendering | Remove always-on tile compositing hints. Preserve the existing focus states in OSphere TV and OSphere OS. Jellyfin shelves update progress without recreating unchanged title and episode text. |
| Artwork | Limit Jellyfin panoramas to 1600×900 and thumbnails to 640×360. Each Minimal colorway loads one static 1600×900 JPEG at a time, from 27 KB to 131 KB. |
| Minimal layout | Use the app grid and control bar independent of the media shell. Skip Jellyfin, Plex and Emby initialization and background requests. |

The navigation check used the same six favorites and viewport at 1920×1080 in Chromium with 4× CPU throttling. The 40 simulated arrow presses ran without an intervening content change. Startup CPU timing varied across runs. Geometry counts and deferred bytes describe the browser checks. [Avoid forced layout](https://web.dev/articles/avoid-large-complex-layouts-and-layout-thrashing) · [Rendering performance](https://web.dev/articles/rendering-performance/)

On the LG CX, compare a cold launch and 30 seconds of D-pad navigation on the same design and app list. Repeat with the favorite tiles, All Apps, and Jellyfin shelves. Record CPU and memory in Beanviser or the webOS inspector. Test Minimal with a previously paired Jellyfin account and confirm that startup issues no media requests. [LG Beanviser](https://webostv.developer.lge.com/develop/tools/beanviser-introduction) · [LG developer workflow](https://webostv.developer.lge.com/develop/getting-started/developer-workflow)

## v1.9.24 launcher performance

| Chromium fixture | v1.9.23 | v1.9.24 |
| --- | ---: | ---: |
| Optional media and PIN script bytes loaded by Minimal | 88,431 | 0 |
| Optional media and PIN script bytes loaded by Cinematic with Jellyfin paired | 88,431 | 37,913 |
| Temporary row copies for eight D-pad presses with 24 favorites | 32 | 0 |
| Peak simultaneous Jellyfin shelf thumbnails | 8 | 3 |

The fixture compared 1920×1080 Chromium sessions at 4× CPU throttling. The script counts cover the media integrations and SJCL PIN fallback. Both Cinematic runs displayed the same eight thumbnails. The new build caps thumbnails while letting the hero start independently. Settings can still trigger manual refresh, and playback completion can update watch progress. The lower thumbnail concurrency trades some large-shelf completion time for less competing work at once. The measurements describe the browser fixture. Measure startup, navigation and memory on the LG CX as described above. [LG Beanviser](https://webostv.developer.lge.com/develop/tools/beanviser-introduction)

## v1.9.27 app list rendering

| Chromium fixture with 160 installed apps | v1.9.26 | v1.9.27 |
| --- | ---: | ---: |
| Local Control app rows created before opening Installed Apps | 160 | 0 |
| Replacement rows after filtering twice and clearing the search | 160 | 0 |
| TV app rows created on opening Search from Home | 160 | 0 |

Local Control prepares and sorts the inventory on first use, then applies the search to cached rows. The TV defers preparing its scanned inventory until a feature reads it. All Apps reuses existing tiles when results change or a scan returns the same app ID and title. Renamed and removed apps are reconciled after refresh. The Chromium checks used 4× CPU throttling and exercised selection, focus, search, and favorites. The figures count work removed. Measure startup and input latency on the physical LG CX using the procedure above.

## Cold start and offline behavior

OSphere Home now records cold-start marks. Open diagnostics with F9, or press 0 three times on the remote. The overlay shows the wall-clock time the page started loading, then the milliseconds from that point to first paint, the first focusable tile (or the profile picker), scripts done, load, the first Jellyfin and media-source refresh, and the network check. It also shows how often Home was pressed again without a reload, and the last few cold starts.

| Headless Chrome, 4× CPU throttling, 1920×1080, paired Jellyfin and Plex with the server down; median of 20 interleaved runs | v1.10.1 | This change |
| --- | ---: | ---: |
| First tile focusable | 343 ms | 311 ms |
| First tile painted | 424 ms | 381 ms |
| All startup scripts finished | 430 ms | 375 ms |
| Load event | 490 ms | 437 ms |
| Script execution before load | 87 ms | 76 ms |
| Network requests before the first tile is focusable | 0 | 0 |

The Jellyfin, Plex and Emby scripts now load after the first frame, and the TV network check runs 1.2 seconds after startup. The largest remaining cost is the first style and layout pass, about 130 ms in this fixture, which comes from the layered stylesheets. These are desktop browser figures, not LG CX measurements. The CX CPU is slower than a 4× throttled desktop.

Just after power-on the network or the media server is often not ready yet. To model that, the same fixture was run against a Jellyfin and Plex address that accepts connections but never answers. In two rounds of 5 runs, the first tile was focusable after 232–267 ms (v1.10.1: 288–299 ms), with no requests before it. All media requests are asynchronous and run in the background until they time out: 9 seconds for Jellyfin, 6.5 seconds for Plex and Emby. A pending request cannot hold up the first tile.

These figures are OSphere's own share: the time from webOS starting to load the page to the first usable tile. They do not include the time between power-on and the Home press, and this change does not shorten that part.

Pressing Home while OSphere is running does not reload the page. webOS relaunches the launcher on every Home press, with `launchType: "homeKey"`. OSphere merges the relaunch and visibility events of one press into a single refresh about a second after the launcher is back on screen. A Home press while OSphere is already on screen does no refresh work, unless a minute has passed since the last one. Unlocking Adult, and an Adult session expiring, reload the page on purpose.

When Jellyfin is unreachable, the home screen keeps its last shelves and says so, and retries after 15, 30, 60 and 120 seconds before returning to the 3-minute refresh. The last successful shelves are stored per account and shown at the next launch before any request. An expired token in the library or player now signs out with a reconnect message.

### Slow after power-on

How long Home takes to open a chosen launcher after power-on depends mostly on the webOS version and on Home Chooser, not on the launcher:

- **webOS 4.0 and 6–9:** the Home button mapping does not survive a reboot. Home Chooser sets it again at every boot, so Home cannot open any chosen launcher before that step has run. Reports describe about 45 seconds from a cold boot on webOS 6 (LG C1), with other launchers as well ([home-chooser#18](https://github.com/webosbrew/home-chooser/issues/18), [#19](https://github.com/webosbrew/home-chooser/issues/19), [#20](https://github.com/webosbrew/home-chooser/issues/20)).
- **webOS 4.5–5.x, which includes the LG CX:** the choice is stored on the TV, so that wait should not apply. One report measured 8.9 seconds from power-on to the launcher on webOS 5.6.2 with Quick Start+ on ([home-chooser#25](https://github.com/webosbrew/home-chooser/issues/25)). Another measured 2.7 seconds for the first Home press after waking on HDMI ([lg-luma#426](https://github.com/ecklf/lg-luma/issues/426)). A 45–50 second wait on a CX needs another explanation.
- **Keep-alive:** Home Chooser 0.3.0 puts the chosen launcher on the TV's keep list (Home Chooser's `docs/research/launcher-keepalive.md`), so OSphere is usually still running when Home is pressed. webOS can still close it under real memory pressure, and the next Home press is then a cold start. OSphere keeps background work small: its refresh timers stop while it is hidden, and a paused Jellyfin video is closed after 10 minutes in the background so it releases the TV's video decoder.
- **Launch feedback:** `appinfo.json` declares a small splash image (`splash.png`, a dark screen with a thin ring). As soon as webOS accepts the launch, the TV shows it instead of the current input. If the current input stays on screen for the whole wait and the splash never appears, webOS has not acted on the Home press yet, and the time is spent before OSphere starts.

OSphere ships no boot scripts and changes nothing in the TV's system configuration.

### Measure on the TV

1. Turn the TV fully off with Quick Start+ disabled, or unplug it for 30 seconds. Start a stopwatch when you turn it on.
2. Note when the picture first appears, when you press Home, when the OSphere splash (dark screen, thin ring) appears, and when OSphere Home appears.
3. Open diagnostics with F9, or press 0 three times. The first line shows **Started** (the wall-clock time webOS began loading OSphere) and how it was launched, for example `homeKey`. The second line gives OSphere's own timings. **tile** is the time to the first focusable tile. One photo of this overlay, next to the stopwatch times, splits the wait between OSphere and the rest.
4. Time between pressing Home and **Started** is spent outside OSphere, in webOS or the Home-button mapping.
5. Press Home again while OSphere is open. **Home pressed again** should go up while **Started** stays the same, which shows that no reload happened.
6. Repeat three times, and once with Quick Start+ on. Compare with **Earlier cold starts** in the overlay.
