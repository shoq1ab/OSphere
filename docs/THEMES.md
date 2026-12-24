# OSphere Home themes

Every launcher theme reads one set of design tokens. The tokens are the first section of
`launcher/style.css`, so they load with the first stylesheet and add no extra request,
font or image.

## Tokens

| Group | Tokens | Notes |
| --- | --- | --- |
| Colour | `--os-bg`, `--os-panel`, `--os-surface`, `--os-rail`, `--os-edge`, `--os-ink`, `--os-muted`, `--os-accent`, `--os-accent-2`, `--os-fill-a`, `--os-fill-b`, `--os-on-fill`, `--os-progress` | One palette block per theme (`body.theme-<id>`) |
| Type | `--os-type-caption` (20px) to `--os-type-display` (81px) | Sized at 1080p for 10 ft viewing; 20px is the smallest text on the TV |
| Spacing | `--os-space-1` to `--os-space-6` | 8px grid |
| Radius | `--os-radius-s`, `-m`, `-l`, `-pill` | |
| Safe area | `--os-safe-x`, `--os-safe-y` | 48px on every side at 1080p |
| Focus | `--os-focus`, `--os-focus-ink`, `--os-focus-width`, `--os-focus-gap`, `--os-focus-scale`, `--os-ring`, `--os-ring-glow` | A dark inner gap plus a bright outer ring, visible on light and dark tiles |
| Motion | `--os-motion-fast` (140ms), `--os-motion-base` (220ms), `--os-motion-slow` (360ms), `--os-ease` | Transform and opacity only; reduced-motion sets every duration to 0 |

All sizes use `vw`/`vh`, so 1280×720 and 1920×1080 panels scale the same. Older names
(`--polish-*`, `--ref-*`, `--read-*`, `--minimal-*`) are aliases of these tokens.

## Where the rest lives

- Layout per family: `reference-themes.css` (OSphere OS), `osphere-tv.css` (OSphere TV),
  `osphere-minimal.css` (OSphere Minimal), `easy-read.css` (Easy Read).
- Shared focus states and the High Contrast theme: the "Theme system" section at the end of
  `reference-themes.css`.
- Component stylesheets must not declare palette tokens; `test/theme-final-polish.test.mjs`
  checks this.

## Adding a theme

1. Add the id to `THEMES` in `layout-schema.mjs` and to `allowedThemes` in `launcher/theme-runtime.js`.
2. Add a palette block for `body.theme-<id>` to the tokens section of `launcher/style.css`.
3. Add it to `launcher/appearance.js` (on-TV picker) and to the theme cards and dashboard
   select in `public/index.html`.
4. Run `npm test` and check every theme in the offline preview at 1920×1080.

## Screenshots

[Every theme](SCREENSHOTS.md) is captured at 1920×1080 from the offline preview with sample media.
