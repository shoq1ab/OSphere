# OSphere v1.8.9 — Refactor Record

## Scope and intent

The intent was **source modularization and HTTP reliability** without rewriting the validated LG TV UI. Rooting, advanced settings, theme redesign, and user profiles were not added. The v1.8.8 working baseline remains the rollback option.

### Extracted modules

| Module | Previous location | Responsibility |
|---|---|---|
| `layout-schema.mjs` | `server.mjs` | Validated launcher layout, icon options, theme enumerations and default tiles |
| `developer-targets.mjs` | `server.mjs` | LG CLI alias rules and matching against a verified TV IP |
| `report-summary.mjs` | `server.mjs` | Sanitized audit summaries exposed to clients |
| `http-boundary.mjs` | `server.mjs` | Local-only request checks and byte-bounded JSON parser |
| `public/task-monitor.js` | `public/app.js` | Task bar, polling and cancel action; independent UI controller |

The server retains its public exports for backwards compatibility with tests and external helper scripts. `server.mjs` remains the orchestration entry point.

### HTTP request correctness

Original JSON parsing accumulated character strings and checked string length, not UTF-8 bytes. This release reads buffers, enforces a byte limit including declared Content-Length, and returns clear errors for malformed JSON. Existing origin/host/content-type restrictions remain in place. No additional network listener was introduced.

### Verification and limits

- Baseline release: **115 tests**.
- New tests cover schema compatibility, alias matching, report redaction, Unicode request sizes, invalid JSON, security boundary conditions, and the isolated dashboard task script.
- The canonical launcher visual files are byte-identical to v1.8.8; only the two launcher-side version strings and `appinfo.json` changed.
- No live LG TV, production Jellyfin server, or LG package CLI is available in the build environment. These remain important unverified integration steps.

### Hardware smoke-test checklist

- Confirm the dashboard shows 1.8.9 and your existing TVs remain listed.
- Test read-only audit, cancel task, and developer target selection.
- Check Design Home and all three main themes against 1.8.8.
- Build a new launcher for the intended TV, verify IPK and install version 0.9.9.
- On the TV: move left/right/up/down, launch and return from one app, verify Jellyfin artwork, pairing and automatic hero update.
- Restore v1.8.8 if unexpected behavior appears, without deleting the saved configuration.
