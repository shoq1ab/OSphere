# OSphere Architecture — v1.8.10

## Runtime boundaries

**Mac server:** `server.mjs` listens on `127.0.0.1:4177` only. Main operations: TV discovery, read-only audits, registered-TV management, App Hub and building/installing a custom Home IPK. LG CLI is spawned without a shell, with validated developer alias and a task-cancellation mechanism. API JSON writes are limited to localhost and protected against cross-site origins and unsupported content types.

**Launcher:** `launcher/index.html`, `app.js`, `style.css`, `ui2.css`, `ui3.css`, `appearance.js`, and `direct-jellyfin.js` run on the TV's bundled web engine. Images/icons are packaged locally. TV-native Jellyfin Quick Connect keeps its issued token in the app's TV-local storage. The Mac-side Jellyfin administrator API key is never published in the launcher IPK.

**Shared package/preview metadata:** `launcher-build.mjs` produces consistent public Jellyfin metadata and serializes TV script assignments for both `/tv-preview` and the IPK. `launcher-build.mjs` resets staging before every build. `verifyLauncherIpk()` in `ipk.mjs` checks actual archive data after `ares-package` and before `ares-install` is offered.

**Preview:** `/tv-preview?tvId=...` serves canonical launcher files with the selected saved layout and artwork. Optional `npm run preview:offline` produces a temporary copy from `launcher/` for an isolated demonstration. It is not separately maintained.

**State:** `tvs.json`, `reports/`, `optimization-data/`, `launcher-layouts/`, `launcher-wallpapers/` and `jellyfin-private/` are local user data, not distributable app source. Keep backups and never commit them. See `.gitignore`.

## Constraints

LG CX/webOS 5 uses Chromium 68 per LG's web engine table. Avoid newer CSS and JS syntax in the TV launcher even if modern Chrome renders them. The current launcher uses legacy CSS overrides for compatibility; use real TV testing before any deeper cascade consolidation. Live Jellyfin cross-origin access and app lifecycle behavior must be verified against each device/firmware.

## Roadmap / boundaries

Root compatibility, default Home replacement, system settings, and PIN-protected family profiles remain **future** features, not included in 1.8.8. Don't use maintenance cleanups as an opportunity for privilege changes.

## 1.8.9 modular boundaries

- `layout-schema.mjs`: canonical theme/layout validation and defaults. No HTTP or filesystem access.
- `developer-targets.mjs`: pure LG CLI alias validation and host-to-connection matching; does not attempt pairing.
- `report-summary.mjs`: read-only audit projection; filters private TV data from API summaries.
- `http-boundary.mjs`: local admin request authentication guard and byte-limited JSON parser. Called before routing.
- `public/task-monitor.js`: dashboard task-polling and cancel UI; loads before `public/app.js` and receives API/message functions via dependency injection.
- `server.mjs`: composition root and route handlers. Existing server exports are retained for test/extension compatibility.

The TV launcher HTML/CSS/JavaScript and Jellyfin Quick Connect implementation are intentionally **unchanged** from v1.8.8. Do not merge server-side JS into the legacy TV runtime, where webOS 5 supports an older engine.

Run `npm test`, `npm run check:release`, and `npm run doctor` locally. `doctor` is read-only and never prints or tests authentication tokens. An unavailable LG CLI is not a package defect; it must be installed on the Mac that builds/installs IPKs.

## v1.8.10 on-TV appearance

- `launcher/appearance.js` owns the remote-operated appearance overlay and a per-device allowlisted theme override (`localStorage`); it does not request privileged TV services.
- `launcher/app.js` reads the override once during initialization and falls back to the published Home Studio theme. Changing a theme reloads the launcher to avoid CSS class/state drift.
- `launcher/ui3.css` owns the settings overlay and focused-card finishing, separate from the legacy CSS cascade. The preview route serves these same files, and the IPK verifier now requires both.
- Jellyfin credentials, startup, and launcher command logic are unchanged except for application version identification.

## Local Control server layout

- `server.mjs` is the entry point only: the HTTP boundary (`http-boundary.mjs`), then the route table. It keeps its legacy exports.
- `server/context.mjs` holds paths, the TV registry, reports, layouts, the Jellyfin configuration and the LG CLI runner. Registry edits go through `updateTvs()`, which serializes read-modify-write so concurrent requests cannot drop a change.
- `server/router.mjs` matches exact paths, prefixes and patterns. A known path requested with the wrong method answers 405 with an `Allow` header.
- `server/routes/*.mjs` holds one module per area: setup, preview, system, developer, jellyfin, design, launcher, devices, audits and static. To add routes, create a module and list it in `server/routes/index.mjs`.
- `server/fs-util.mjs` writes files atomically and retries a rename that Windows refuses while another handle holds the file.
- Request bodies must be JSON objects. Oversize bodies answer 413. Missing files answer 404 without their path. Programming errors answer 500 with a generic message and are logged to the console.
- Tests live in `test/`. Source-level checks read the whole server through `scripts/source-files.mjs`, and so does `check:release`.
