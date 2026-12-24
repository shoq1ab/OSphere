# LG CX validation checklist

Record the TV model, firmware version from **Local Control → Overview**, OSphere launcher version, and connection type. Use the same TV and report for the build. After the CX, repeat the checks on a C9 or C1 if available.

| Check | What to verify |
| --- | --- |
| Upgrade | Reinstall OSphere Home over the current build. Check that Adult favorites and the Kids profile carry over. |
| Developer install | Confirm Key Server pairing and successful connection check. Build and install the same TV’s IPK. Confirm Local Control reports **Verified OSphere Home 0.12.0**. Open it from LG Home, then press **0** three times to confirm the version and check that your design loads. |
| Existing Homebrew | Confirm the SSH port responds, install via Dev Manager, select OSphere Home in Home Chooser, then restart the TV and press Home. |
| Startup | Open OSphere Home from the apps screen. If household profiles are enabled, confirm the picker appears. |
| Remote arrows | Move across the app dock, shelves, Settings, and TV Inputs. Press OK and Back, then confirm focus returns to the control that opened the panel. |
| Magic Remote | Hover over Kids apps and select an approved app. Switch back to the arrow buttons and check that the selection ring moves with focus. |
| App discovery | Compare All Apps with the TV’s installed apps. Search for and launch an installed app. |
| Network and native settings | Compare the network indicator with LG Network settings. Open Picture, Sound, and Network from TV Settings. Record any page that opens LG All Settings instead. |
| HDMI | Test a named connected device and a port with no device. Check direct switching, returning to Home, and opening LG Inputs. With Home Chooser integration enabled, use Refresh inputs after changing the connection. |
| Jellyfin library | Pair in Adult on the TV. Open Browse Library, page through Movies, then browse TV Shows → season → episode. Check D-pad focus and Magic Remote hover. |
| Jellyfin playback | Resume a known H.264 movie, seek, then press Back. Check that the shelf updates and focus returns to the same card. Play an episode from the library and check focus restoration. |
| Jellyfin Direct Play and HLS | Retry the Profile 8.1 HEVC Main 10 title. Record the container, audio codec, player mode, first-frame time, and LG picture mode. For an HLS failure, record the exact TV message and check the corresponding Jellyfin FFmpeg log. |
| Jellyfin compatibility MP4 | For a title that fails over HLS, open Playback options → Quality → Compatibility MP4 · 720p. Verify the selected audio and subtitles, saved position, seek and exit. Record Playback details and the Jellyfin FFmpeg log on failure. |
| Plex | Enter the linking code on your phone. Choose a server, check artwork and progress, and use a card to open Plex on the TV. |
| Emby | Sign in to an Emby server, check the shelves, and use a card to open Emby on the TV. |
| Account change or outage | Refresh one source while another is offline. Confirm its shelves still update. Switch accounts or disconnect and verify that the previous account’s titles clear. |
| Kids access | Return to the picker and enter Kids. Check the approved apps and Kids Jellyfin, then verify that Plex and Emby shelves and settings are unavailable from Kids. |

Mark each result **Pass**, **Fail**, or **Unavailable**. For a failure, record the source, the action, and the exact text on the TV. The browser fixtures exercise the controls and simulated responses. The physical checks establish how your firmware and media servers behave.

## Measure launch and navigation

Open OSphere Home after leaving it fully closed. Press **0** three times quickly to open diagnostics, then tap an arrow and record **Dock ready** and **Arrow to frame**. Dock ready measures from web navigation until the favorite buttons have been created. Arrow to frame measures from the key event to the browser’s next frame callback. Neither includes time spent delivering the remote event to the app.

Use the same theme, profile configuration, favorite shortcuts and firmware for each release. Record five cold launches and five arrow moves with the same TV settings. Report the median and slowest result. For the failed title, note container, video codec and HDR mode, selected audio codec, subtitle type, playback route, and timing from **Playback options → Playback details**. For conversion failures, review the server’s FFmpeg log for that attempt. Remove tokens and private hostnames before sharing a log.
