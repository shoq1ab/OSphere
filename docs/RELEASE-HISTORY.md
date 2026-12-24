# OSphere release history

## What changed

### v1.11.0 with OSphere Home 0.12.0

- **Guided setup.** **Set up & install** checks your computer and TV in seven steps. Common errors now say what happened and what to do next.
- **Developer Mode reminder.** Local Control warns you before the timer runs out, once it knows the time left.
- **Themes.** All themes share one set of design tokens. Each classic theme has its own accent color, the remote focus outline is clearer, small text is larger, and High Contrast is new.
- **Design Home.** The selected theme is easier to see, and the TV preview stays in view while you scroll.
- **Startup.** OSphere Home draws its first screen before loading media, shows a loading screen, and reports its own startup times in diagnostics.
- **Media servers.** Slow or offline Jellyfin, Plex and Emby servers are handled better, and pressing Home no longer reloads every row.
- **Slow computers.** LG's tools are no longer reported as missing when they are only slow to start.
- **Desktop builds.** There is a portable Windows app, and a workflow that builds for macOS.
- **Code.** The server is split into route modules, and tests are in `test/`.

This version has not been tested on a real TV yet.

### Earlier versions

- v1.10.1 checks the installed OSphere Home version after an LG Developer Mode install. Use **Check installed version** to repeat the check for the selected TV.
- The [Windows release workflow](RELEASING.md) builds an installer on Windows, checks a clean installation and stages tagged builds in GitHub Releases.

- v1.10.0 adds a guided Install page, in-app LG Developer Mode pairing, and an Electron desktop build with the LG webOS CLI bundled.
- OSphere Home 0.11.0 adds an explicit **Compatibility MP4 · 720p** mode in Jellyfin playback options, can retry with MP4 when Jellyfin cannot offer an HLS stream, and displays startup and remote timing in diagnostics.
- See [desktop setup](DESKTOP.md), [CX validation](CX-VALIDATION.md), and the [Adult unlock options](ADULT-AUTHENTICATION.md).
- v1.9.35 puts secondary All Apps controls under **More** and restores remote focus when returning from TV Settings or Inputs.
- **Install OSphere Home** now shows the relevant setup for LG Developer Mode or an already-rooted TV with Homebrew SSH. See the [webOS setup guide](WEBOS-SETUP.md) and [UI audit](UI-AUDIT.md).
- v1.9.33 adds pictograms for Amazon Alexa, Art Gallery, LG Channels, LG Content Store, LG Gaming Portal, OSphere Media Test, Sports Alert, and Web Browser. App lists use the compact Prime Video mark, and unrecognized apps fall back to a grid symbol.
- v1.9.32 can request progressive MP4 from Jellyfin at the saved position when HLS fails. The recovery screen also offers **Play from beginning** for a title with saved progress.
- v1.9.31 separates playback from Back on the TV remote, adds a themed recovery screen, and offers one more Jellyfin compatibility route when webOS rejects the standard stream format.
- v1.9.30 matches the integrated Jellyfin player and library to the current launcher theme. Use the **Audio** and **Subtitles** buttons to change tracks from the playback bar.
- v1.9.29 improves integrated Jellyfin playback. Auto can keep eligible 4K video when Jellyfin converts audio, retry a smaller compatibility stream, and retain the watch position while switching streams.
- v1.9.28 gives **OSphere Minimal** a large centered clock and full date, a single row of compact shortcuts, and a new **Ember Drift** colorway. Press Down from a favorite to reach All Apps, or move right past your favorites to reach the launcher controls.
- v1.9.27 defers the Installed Apps list until you open it in Local Control. The TV can open Search without creating the All Apps grid, and both UIs reuse app rows as filters change.

- v1.9.26 expands the built-in catalog with 37 app marks, including LG utilities, YouTube Kids, streaming services, and media players. All TV themes and Local Control use the same bundled artwork. Custom PNG icons take precedence.

- v1.9.25 adds custom PNG icons to **Design Home → App shortcuts**. Choose **Upload icon** or **Restore default**, then save the design. The live preview shows your draft. A TV build includes the saved icon and uses it offline.

- v1.9.24 skips media scripts entirely in OSphere Minimal, loads Plex and Emby only when connected or opened, and fetches the PIN fallback only when needed. Jellyfin limits concurrent thumbnail work and pauses automatic background shelf refresh during playback. Minimal uses its existing app grid directly for D-pad navigation.

- v1.9.23 rounds the OSphere Minimal app selection highlight. The dark colorways use a soft glow and Pure White uses a charcoal rim. The same shape appears with the remote, pointer, and Local Control preview.

- v1.9.22 adds **OSphere Minimal** with Liquid Horizon, Pure White, Obsidian, and Spatial Flow. Minimal builds omit the Jellyfin integration, and the integrated player and library load on demand in other layouts.

- v1.9.21 adds a full-screen Jellyfin video player with a seekable timeline, audio and subtitle selection, quality and version controls, replay, and next-episode navigation. The expanded CX format profile can try Direct Play, HLS with original video, or HLS video conversion. See the [format matrix and LG CX validation guide](JELLYFIN-PLAYBACK.md).

- v1.9.20 adds in-launcher Jellyfin playback and a paginated Adult library. Play from the hero or a Jellyfin shelf, or open **Browse Library** to find a movie or drill from a show into a season and episode. Jellyfin saves your position and updates Continue Watching.

- v1.9.19 removes the household PIN cooldown and adds a Forgot PIN guide on the TV. Use Reset PIN and build in Local Control to set a new PIN.
- v1.9.18 introduces Adult Plex and Emby connections and a release validation checklist for the LG CX.
- v1.9.17 adds an Adult TV Inputs picker backed by the last TV scan, with live status available through the optional Home Chooser integration.
- v1.9.16 adds a high-contrast Kids selection ring for the remote arrows and Magic Remote pointer. The highlight follows the current input.
- v1.9.15 lets theme presets control the launcher’s appearance. Choose a theme to see it in the live preview, and use the shortcut list to reorder apps. Existing designs retain the saved theme, shortcuts, and profiles.
- v1.9.14 redesigns OSphere OS and Kids around the panoramic reference layouts, adds locally rendered badges throughout the launcher and editor, and loads off-screen icon images as they come into view.
- v1.9.13 adds optional standard YouTube approval for Kids, a remote-operated app search, and on-TV favorites editing.
- v1.9.12 adds an All Apps library, native LG settings shortcuts, and a network status indicator on the TV. Favorites stay in the home dock.
- v1.9.11 defers the hidden TV preview, reduces duplicate Local Control requests, and keeps TV artwork and remote focus in place during Jellyfin progress refreshes.
- v1.9.10 adds per-TV installation guidance for LG Developer Mode and already-rooted TVs, a Homebrew SSH reachability check, and a download for the verified launcher IPK.
- v1.9.9 adds a saved-scan Firmware & Homebrew panel and declares OSphere Home as a selectable Home app.
- v1.9.8 adds Easy Read with a three-column app grid, larger text and labels, and solid remote focus.
- v1.9.7 restores the default live Adult hero and adds PIN-protected Kids Jellyfin pairing.
- v1.9.6 redesigns the TV profile picker and adds an editable name and Kids or Adult type for each profile.
- v1.9.5 adds three illustrated Kids themes with a live profile preview in Local Control.
- v1.9.4 saves current design and profile edits from every build entry and requires a reviewed package before installation.
- v1.9.3 adds a visible Profiles button with setup instructions and reports whether the build includes profiles.
- v1.9.2 accepts Adult PINs with 4–12 digits. Existing PINs continue to work.
- v1.9.1 adds optional **Kids and Adult** profiles with a startup picker, per-TV app approvals, and an offline Adult PIN.
- v1.9.0 adds on-TV Jellyfin account switching, Refresh now, a last-successful-update timestamp, and Disconnect.
- v1.8.29 adds four OSphere TV colorways, groups themes by layout in Design Home and Appearance, and removes the category bar from the launcher.
- v1.8.28 adds **OSPhere TV**, an edge-to-edge hero, glass app dock, and dedicated 3-card and 5-card media rows.
- v1.8.27 rebuilds the featured panorama and Jellyfin shelves. Recently Added requests individual titles and shows up to four cards.
- v1.8.26 redraws the navigation glyphs and app marks, with distinct icon materials for Minimal OLED, Cinematic Glass, Family Hub, and Neon Pulse. Focus motion still follows reduced-motion settings.

- v1.8.25 consolidates the Ambient Dock and Classic Grid choices into Theme settings. The embedded launcher preview updates from your unsaved edits. The separate Preview saved layout action still opens the saved version.

- v1.8.24 animates app marks once on focus and follows the TV browser’s reduced-motion setting.
- Design Home previews theme and shortcut edits as you make them. **Preview saved layout** opens the last saved design in a separate window.
- On OSphere Home, select **Connect Jellyfin** beside **Open Jellyfin**, enter the server address reachable from your TV, and approve Quick Connect. Local Control’s Jellyfin connection and API key are optional for desktop snapshots. The authenticated TV connection supplies Jellyfin progress even when the featured media banner is disabled. Open **Jellyfin settings** beside the hero action or from the **Apps** menu in OSphere TV to manage the live account. Once paired, the TV uses its live account for media. During an outage it keeps that account’s current shelves until the launcher restarts.
- Other streaming apps still open from the dock and appear in Recently Opened. Provider-authorized title and position data is required to add their progress to Continue Watching.

- v1.8.23 hides the TV launcher’s scrollbar while keeping off-screen rows reachable with the remote.

- v1.8.22 updates launcher app marks and navigation icons, aligns the editor previews, simplifies mobile dashboard navigation, and makes Close reachable from the Appearance theme grid with the remote. The dock’s Zoom selection setting now enlarges the focused app mark.

- v1.8.21 uses rounded remote-focus highlights across the launcher, with updated cinematic, warm monochrome, glass, and neon palettes. Continue Watching and Recently Added are stacked, with up to four landscape cards per shelf. Use Up and Down to move between shelf rows.

- v1.8.20 replaces the rectangular focus outline around the Jellyfin hero button with a rounded highlight. Kids and Adult profiles are planned in the [roadmap](ROADMAP.md).

- Local Control uses the same seven theme names as OSphere Home. **Dashboard theme → Match saved TV theme** follows the selected TV’s published design. Choose any theme separately to change this browser’s dashboard only. Theme overrides made with the TV remote are stored on the TV.
- The dashboard exposes Design Home, installation, and Developer Mode setup in the sidebar. Design Home puts **Save design**, **Open actual TV preview**, and **Build TV app** together. Switching to an unscanned TV clears the previous TV’s app list and audit.
- On the launcher, media shelf refreshes preserve focus when the selected title remains and move to a nearby control when it disappears. Recently Opened supports Left and Right, with an Up path to the dock when both media shelves are empty.
- **Actual TV Preview** loads the same LG CX compatibility stylesheet as the IPK. The manifest declares **1920 × 1080** app graphics, the webOS target for UHD sets such as the LG CX, C9, and C1.
