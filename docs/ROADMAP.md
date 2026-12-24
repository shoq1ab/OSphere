# OSphere roadmap

## Product mission

A simple, local-first command center that makes supported LG webOS TVs easier to discover, manage, clean up, protect from optional ad/tracking settings, and customize. TV compatibility is determined by model and actual webOS capabilities, not just a claimed year range. Designed for LG C9/CX/C1/G4 and similar devices, but features may differ.

## Core principles

1. **One TV selection across the app**. Manage details centrally in My TVs.
2. **Safe by default**. Read-only discovery and audits first. Show exact changes, ask consent, protect system apps, and offer an exit path.
3. **Truthful statuses**. Distinguish reachable network, paired API, developer pairing, last audit, and installed-app verification.
4. **Local-first privacy**. Credentials remain on host; no cloud account required for core operations.
5. **Never promise speedups or privacy blocks that cannot be verified**.

## Near-term phases

### v1.1 — Smart developer connections

Auto-suggest unique connection names, keep editable overrides and exact-IP developer pairing safeguards. Do not silently rename existing CLI devices.

### v1.2 — Installed App Manager

Per-TV refresh of app inventory, display installed vs. available app status, launch verified apps, show versions when API provides them. Separate LG Store user-removable apps from Developer Mode installs. Pilot on CX, then C9/C1/G4. **Definition of done:** verified installed state, actionable errors, no app removal by default.

### v1.3 — Safe Cleanup Assistant

Guide users through uninstalling optional user apps and organizing Home shortcuts. Only expose remote deletion where officially supported; otherwise use an illustrated on-TV walkthrough. Preserve essential apps (LG Home, TV settings, HDMI, store). **Definition of done:** dry run, explicit confirmation, post-action rescan, honest rollback guidance.

### v1.4 — Privacy Center

Model/firmware-specific tutorials for advertising preferences, Live Plus, data collection and recommendations. Where supported, detect or apply reversible settings; otherwise label as user-reported. **Definition of done:** source-supported per-model steps, verifiable outcomes or manual-confirmation labels.

### v1.5 — OSphere Home launcher

TV-remote friendly optional launcher with editable favorites, input shortcuts, Jellyfin/Moonfin, per-TV profiles. Test as separate webOS app first. Replacing LG Home or binding the Home button requires independent research and must never be assumed to work without root.

### v1.6 — Settings and Profiles

Conservative gaming/movie/convenience profiles for supported documented controls, with preview and restore. Do not touch OLED panel safety, service menu, calibration values, or firmware. Measure improvements before claiming performance gains.

### v2.0 — Unified multi-TV command center

Simple onboarding, shared device status, backup/import, audit diffs, batch safe operations, clear security and permission model, and regression tests against C9/CX/C1/G4 examples.

## Prioritization

First ship usability and reliable installation, then **safe cleanup + privacy** (the primary product promise), then optional advanced customization and profiles. Root-only enhancements remain research/experimental, not a dependency for the core app.

## Shipped in v1.8.10: Theme selector in on-TV Settings
- Remote-friendly Settings → Appearance → Theme selection.
- Distinct previews for Cinematic, Minimal OLED, Glass, Neon, Retro, and Family.
- Save selection per device (or per user after Profiles); avoid root-only dependencies.
- Keep adult/admin PIN controls for protected profiles in the Family Profiles phase.
- Implemented with device-local allowlisted theme choices and reset to Home Studio’s published design. Live TV validation still needed.

## Current release

### v1.9.0 — Jellyfin account switching and playback progress

- Jellyfin settings shows the connected account and offers **Switch account**, **Refresh now**, and **Disconnect**. An approved Quick Connect switch clears the previous account’s media and refreshes both shelves.
- Cancelling or failing authorization keeps the current account. Responses from former accounts are ignored. The last successful update reflects both shelves and remains visible during temporary failures.
- Validate the flow on a physical LG CX using two Jellyfin accounts with distinct libraries and watch histories. Cover playback handoff, a cancelled switch, and a temporary server outage.

### v1.9.1 — Kids and Adult profiles

- Enable profiles per TV from Local Control. The launcher opens at a profile picker when enabled. Kids shows only explicit app approvals from the latest TV scan. General YouTube and system apps are excluded, and a separate verified YouTube Kids app can be approved when available.
- Adult access uses a PIN that is verified on the TV using a salted PBKDF2 verifier. Sessions expire after 30 minutes or when the user returns to the picker. Reset the PIN or disable profiles from Local Control, then rebuild and reinstall.
- Kids keeps Adult media, recents, and settings out of its home screen. Validate the complete flow and supported destinations on a physical LG CX.

### v1.9.8 — Easy Read theme

- Available in TV Appearance and the Local Control Design Home preview.
- Three app columns with large, persistent labels, muted artwork, and a solid focus ring. All installed shortcuts remain reachable in the scrolling grid.
- Browser checks cover remote navigation and long labels. Check readability from couch distance on a physical LG CX.

### v1.9.9 — Firmware and Homebrew readiness

- Show the model, webOS and firmware versions, and Homebrew Channel and Home Chooser presence from the selected TV's most recent saved audit. Root access remains unverified by the app inventory.
- Open an app shown in the audit through an existing LG Developer Mode connection. Publish OSphere Home with the standard Home category so it can appear in an existing Home Chooser installation.
- Verify real-device launch support and Home Chooser behavior on a physical LG TV.

### v1.9.12 — All Apps and TV Settings

- Separate installed apps from the favorites dock. Read the TV launch points where available, support Home Chooser’s inventory on opted-in builds, and include the selected TV’s latest scan in the IPK.
- Open native LG Picture, Sound, Network and All Settings. Add a network indicator driven by the TV’s connection status. Keep the library and settings behind the Adult profile when profiles are enabled.

### v1.9.13 — Search, favorites, and optional YouTube

- Search the app library with an on-screen remote keyboard. Pin, unpin, and reorder Adult favorites on the TV, with an option to restore the published dock.
- Let parents explicitly approve the verified standard YouTube app in Local Control. Existing Kids allowlists and separate YouTube Kids approvals work as before.

### v1.9.17 — HDMI input picker

- View and switch detected HDMI ports from the Adult launcher. A standard build uses the last TV scan. The optional Home Chooser integration can refresh the current port state.

### v1.9.18 — Plex, Emby, and CX validation

- Pair Plex with a device code and Emby with a server account. Adult shelves include provider labels, playback progress, and independent refresh controls.
- Selecting a card opens its provider’s installed app. The Jellyfin hero and Kids account flow remain available.
- Run the [LG CX validation checklist](CX-VALIDATION.md) on physical hardware. Verify source sign-in and native app handoff, along with HDMI, picture, sound, network, remote navigation, and profile access.

### v1.9.19 — Household PIN recovery

- Retry immediately after a wrong PIN. The TV’s Forgot PIN guide points to Reset PIN and build in Local Control.

### v1.9.20 — Integrated Jellyfin browsing and playback

- Use the existing Adult Quick Connect pairing to browse Movies and TV Shows and play from the library, featured title, or Jellyfin shelves.
- Try Direct Play for compatible files, with Jellyfin HLS fallback. Report playback position to the active account and return focus to the original card.
- Validate the merged build and Dolby Vision Profile 8.1 compatibility on the LG CX. Kids integrated playback is a follow-up for the separate restricted Jellyfin account.

### v1.9.21 — Jellyfin video player and CX formats

- Ship full-screen playback controls, track and quality selection, episode navigation, and format negotiation for direct playback, video copy, and full conversion.
- Validate hardware decoding, Dolby Vision picture modes, and multi-track media using the [LG CX playback matrix](JELLYFIN-PLAYBACK.md).

### v1.9.22 — OSphere Minimal and launcher performance

- Ship four app-only colorways with static backgrounds and a simple remote focus ring.
- Defer Jellyfin playback assets, avoid persistent compositing hints on tiles, and reuse navigation geometry in Easy Read. Measure startup, navigation, and memory on the CX with the performance audit procedure.

### v1.9.25 — Custom app icons

- Upload transparent PNGs and restore built-in artwork for individual shortcuts in **Design Home → App shortcuts**. The editor fits images onto a 256 × 256 canvas and saves the icon with the selected TV design.
- Show the custom artwork in the editor, TV preview, Favorites, All Apps, and Recently Opened. Include it in the launcher IPK for offline use. Missing artwork falls back to the catalog icon.
- Validate the complete upload, replacement, and reset flow on the CX, including Magic Remote focus.

## Upcoming releases

### Desktop installers for Local Control

- Package Local Control as a signed, notarized macOS DMG and a signed Windows installer EXE. Plan for Apple silicon and Intel Macs, and verify the Windows architecture targets before release.
- Bundle and start the local backend when the app opens, using a loopback-only connection. Manage startup, single-instance behavior, and shutdown inside the app. Users should be able to launch it from Applications or the Start menu without Node, Terminal, or manually starting a server.
- Keep TV profiles, saved layouts, and Jellyfin settings in per-user application data. Provide an import path for existing OSphere setups. Preserve the Developer Mode workflow and make LG tooling prerequisites explicit.
- Verify clean install, upgrade, uninstall, and TV discovery on both operating systems. Keep installer signing, notarization, and platform validation separate from launcher IPK builds.

### v1.9.35 — Navigation cleanup and installation setup

- Move refresh, TV Inputs, and TV Settings into **All Apps → More**. Returning from a nested screen restores focus to its opening action.
- Consolidate Local Control’s install guidance around LG Developer Mode and existing Homebrew SSH. The selected TV’s saved firmware and Homebrew inventory appear with the Homebrew route.
- See the [UI audit](UI-AUDIT.md) and [LG webOS setup and compatibility guide](WEBOS-SETUP.md). Validate remote navigation and installation on the CX before promoting broader model support.

### v1.10.0 — Setup, desktop, and playback diagnostics

- Verify LG Developer Mode and Homebrew setup on a physical CX. Keep the shipping browser edition for users who already run Local Control in a terminal.
- Package Local Control with its runtime and LG tools. Follow Windows x64 beta with signed Windows and macOS installers and an update workflow that preserves saved TVs.
- Use Compatibility MP4 to diagnose HLS rejections. Compare cold startup, D-pad response and playback timing before and after releases.

### v1.10.1 — Windows release checks and TV version verification

- Build and smoke-test the Windows installer on a GitHub Actions Windows runner. Run the workflow manually for a test build or tag it to stage a draft release with the installer and checksum.
- Read back the OSphere Home version after a Developer Mode installation. Report a matching version, a different version, or a result that needs confirmation on the TV.
- Use the [CX validation checklist](CX-VALIDATION.md) for the physical device pass. Follow with Jellyfin recovery and timing measurements on the same TV.

### v1.11.0 — Guided setup and theme system

- Test the setup wizard, themes and startup diagnostics on a physical CX.
- Run the macOS build for the first time, then add code signing for both platforms.

### Upcoming features worth validating

| Priority | Feature | First validation |
| --- | --- | --- |
| 1 | Install recovery and support export | Export TV model, webOS firmware, setup stage, and redacted playback route. Include a way to reinstall the last working IPK. Exclude credentials and addresses. |
| 2 | Offline Adult unlock via authenticator app | Pilot TOTP enrollment, wrong-clock recovery and lost-phone access on the CX. Keep the current PIN as a fallback. [Adult unlock options](ADULT-AUTHENTICATION.md) |
| 3 | Jellyfin watch-state and track preferences | Verify per-account resume on multiple TVs. Persist language preferences and support season-to-season playback without mixing Adult and Kids accounts. |
| 4 | TV accessibility and profile setup | Validate Easy Read focus from the couch. Add per-profile captions and reduce-motion preferences if a usability test shows a benefit. |
| 5 | Paired phone approvals | Test approval, expiration, multiple guardians, device revocation, and PIN fallback on a home network before choosing a transport. |
