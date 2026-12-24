# Testing

## Automated tests

```sh
npm test                # all tests
npm run check:release   # version numbers and required TV files
```

OSphere 1.11.0 passed all tests on Windows, macOS and Linux. GitHub runs the same tests on Windows, macOS and Linux for every pull request.

![Terminal output showing 225 tests passed and none failed](images/test-results.jpg)

The tests cover the local server, setup wizard, TV layouts and remote navigation, profiles and PINs, media servers, and packaging.

## What the tests don't cover

They run on a computer. They can't show how OSphere behaves on a TV: remote control feel, video playback, startup time or readability from the couch. Version 1.11.0 still needs that check on a real LG CX.

- [LG CX checklist](CX-VALIDATION.md): install, playback and recovery
- [TV screen checklist](TV-UI-TEST-CHECKLIST.md): readability and remote control

## Preview without a TV

```sh
npm run preview:offline
```

Open `offline-preview/index.html`. Use the arrow keys, Enter and Escape as the remote.
