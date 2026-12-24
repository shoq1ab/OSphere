# OSphere v1.8.7 → 1.8.8 Codebase Audit

Audit date: 2026-11-22. Scope: source and bundled assets of v1.8.7, endpoint behavior, IPK/preview publishing, test suite, historical files and browser renders. No physical LG TV, real Jellyfin account, or production credential was accessed.

## Completed fixes

| Priority | Finding in v1.8.7 | 1.8.8 action |
|---|---|---|
| High | Launcher staging copied **over** the previous build. A new TV/build without artwork could retain the prior JPEG. | `resetLauncherStage()` removes the old staging tree before copying current files; regression test covers old-art removal. |
| High | Built IPK success depended on CLI output and the presence of a filename; staging matched the image, but archive contents were not checked. | `verifyLauncherIpk()` checks package ID, TV version, required runtime assets, and exact JPEG equality (or rejects unexpected old JPEG). |
| Medium | Loopback admin API lacked explicit Origin/Host and POST content-type enforcement. | Reject cross-site Origin, non-local Host and non-JSON mutating calls. Keep server bound to loopback; add adversarial request tests. |
| Medium | Home Studio preview and IPK generated similar Jellyfin hero payloads with separate code, creating drift. | One shared `publicHero()`, `publicJellyfinConfig()` and `scriptAssignment()`. Preview Jellyfin config script path corrected. |
| Medium | Desktop version appeared stale because HTML, package and startup message were maintained independently. | UI title/sidebar and Terminal read the package version; TV IPK reads `launcher/appinfo.json`. |
| Medium | Package selection used lexicographic latest filename and could accept a previous build. | Build removes the exact expected target first; selection is exact for the active TV package version. |
| Low | Checked-in `visual-previews/` and `design-preview/` repeated the TV runtime and included large generated renders. | Remove generated folders; `npm run preview:offline` generates a disposable sample from canonical `launcher/` when needed. |
| Low | Historical README sets and bundled sample optimization/audit data cluttered releases. | Move useful guides into `docs/`, drop the old sample audit records entirely, omit stale docs and all user state from ZIP. |
| Low | Four exact duplicate top-level CSS rules added no behavior. | Removed those identical duplicates without changing layout; remaining CSS cascade retained intentionally. |

## Validation

- v1.8.7 baseline: **110 / 110 automated tests** passed.
- v1.8.8: **115 / 115 automated tests** passed (including new staging, metadata, API security and archive checks).
- Browser screenshot parity: Cinematic, Minimal OLED and Ambient Glass at **1920×1080 and 1280×720**. All six compared images were **pixel-identical** (0 changed pixels above RGB delta 3), with no JS errors or horizontal overflow; keyboard Right/Up/Down focus checks matched.
- Tested with sample media and bundled art; not a real LG CX web engine or live Jellyfin installation.
- Syntax checks and local release preflight run separately.

## Findings requiring later work

1. **CSS/UX complexity:** `launcher/style.css` still includes legacy theme/version overrides, and `ui2.css` overlays newer layout rules. Automated source audit identified many repeated selectors. Removal requires a visual/hardware regression protocol for webOS Chromium 68; blindly rewriting the stylesheet could break the validated TV layout.
2. **Large server module:** `server.mjs` still contains administration, TV registration, backup import, Jellyfin sync and package endpoints. Extract modules by domain in later staged changes, with integration tests. This release only extracted shared launcher publishing logic.
3. **Dashboard front-end size:** `public/index.html` and `public/app.js` remain large legacy files. Componentization/build tooling would improve maintainability, but adds a toolchain and was not risk-justified for this stability release.
4. **TV-native Jellyfin:** Cross-origin networking and the TV app's localStorage token retention are device-specific and need security/usability review before broader distribution. Disconnection should revoke tokens at the Jellyfin server when possible; changing browser storage alone isn't a server-side revocation.
5. **Dependency verification:** `package.json` requires `lgtv2` and Node.js >=20.19.0. This audit did not run an online npm vulnerability database check; run `npm install && npm audit` on a connected development machine and review the resolved dependency tree.
6. **Release pipeline:** `ares-package`/`ares-install` are LG CLI commands available on the user's Mac but not in this test environment. An actual IPK build and live LG CX smoke test still require the Mac/TV. The archive verifier was tested with synthetic webOS-format IPKs, including nested file paths.

## Ship criteria

Do not publish 1.8.8 over the existing installation until the user backs up local data. Preserve 1.8.7 as rollback. Build and test first on the saved LG CX, confirm same appearance, app launching, Quick Connect, Jellyfin artwork refresh, and task cancellation. An unchanged appearance is an acceptance criterion, not a missing feature.

## References

- LG webOS TV: Web API and Web Engine (webOS TV 5.x = Chromium 68): https://webostv.developer.lge.com/develop/specifications/web-api-and-web-engine
- LG webOS TV: App Lifecycle: https://webostv.developer.lge.com/develop/getting-started/app-lifecycle
- Node.js Security Best Practices: https://nodejs.org/learn/getting-started/security-best-practices
- npm dependency auditing: https://docs.npmjs.com/auditing-package-dependencies-for-security-vulnerabilities/
