# Contributing to OSphere

Bug reports, TV compatibility results and ideas are welcome. OSphere has no open-source license yet, so please open an issue before you write code.

## Report a TV result

Results from real TVs are the most useful thing you can send. Follow the [LG CX checklist](docs/CX-VALIDATION.md) and include the full model name, webOS version, how you installed OSphere, and what worked or failed.

Remove TV addresses, pairing keys, PINs, server addresses and tokens from logs and screenshots.

## Run the project

You need Node.js 20.19 or later.

```sh
npm ci
npm start
```

Open `http://127.0.0.1:4177`. To see the TV home screen with sample media, run `npm run preview:offline` and open `offline-preview/index.html`.

## Before you open a pull request

```sh
npm test
npm run check:release
```

- TV code in `launcher/` must run on Chromium 68, the engine in webOS 5. Avoid newer JavaScript and CSS features.
- Colors, type and spacing come from the [design tokens](docs/THEMES.md).
- Add a test for each bug fix.
- Add screenshots for visual changes, using sample data only.

The [architecture guide](docs/ARCHITECTURE.md) explains where things live.
