# Planned feature: Jellyfin-powered Hero Banner (future OSphere release)

**Goal:** An optional featured area at the top of OSphere Home that shows the user's own Jellyfin content, instead of static promotional artwork. This is a roadmap item; it is **not implemented** in v1.6.1.

## Nontechnical setup flow
1. Choose Current TV → Design Home → Hero Banner → Content source → Jellyfin.
2. Connect to a Jellyfin server that the TV can reach; authenticate with an explicit user-approved method and select a library/profile.
3. Choose a banner mode: Continue Watching, Recently Added, Favorites, or a rotating backdrop.
4. Preview and select a refresh frequency and content-rating visibility options.
5. Publish. The TV shows poster/backdrop artwork, title, progress, and a clear Open in Jellyfin/Moonfin action when launch deep-links can be verified.

## Design constraints
- Default stays local/static until the user opts in.
- Do not embed Jellyfin credentials, access tokens, or personal library data into an IPK.
- Keep secrets server-side with restricted local permissions; allow disconnect/revoke and library/profile choices.
- Avoid a publicly exposed unauthenticated proxy or a cloud dependency. Request only the data needed for the chosen banner, use image caching, and gracefully handle server downtime.
- When the OSphere Mac server is offline, display a safe cached public image or the user's selected wallpaper; don't display stale private media history without a clear privacy choice.
- Older LG webOS engines need compatible JavaScript and simple image formats; UI and app-launch actions require device testing on C9/CX/C1/G4.
- Support an OLED-friendly idle state, dimming motion/static areas after inactivity.

## Acceptance checks
- No credentials in generated `.ipk` or `layout.js`.
- Server connection failures do not blank the launcher; fallback is immediate.
- Content-selection controls work independently per TV.
- Preview and TV show the same banner layout and privacy settings.
- Verify launch actions and remote-control focus behavior on actual supported devices.
