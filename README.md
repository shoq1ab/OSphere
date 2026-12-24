<p align="center">
  <img src="launcher/icon.png" width="96" height="96" alt="OSphere app icon">
</p>

<h1 align="center">OSphere</h1>

<p align="center">
  A home screen for LG webOS TVs that you design yourself.<br>
  Pick a theme, choose your apps, bring in your Jellyfin library, and install it from your computer.
</p>

<p align="center">
  <a href="https://github.com/shoq1ab/OSphere/actions/workflows/ci.yml"><img src="https://github.com/shoq1ab/OSphere/actions/workflows/ci.yml/badge.svg" alt="Test status"></a>
  <img src="https://img.shields.io/badge/version-1.11.0%20beta-6d7cff" alt="Version 1.11.0 beta">
  <img src="https://img.shields.io/badge/TV-LG%20webOS-a50034" alt="For LG webOS TVs">
</p>

<p align="center">
  <a href="docs/WEBOS-SETUP.md">Set up your TV</a> ·
  <a href="docs/USER-GUIDE.md">User guide</a> ·
  <a href="docs/SCREENSHOTS.md">Screenshots</a> ·
  <a href="docs/TROUBLESHOOTING.md">Troubleshooting</a> ·
  <a href="docs/README.md">All docs</a>
</p>

![OSphere Home in the Cinematic theme, with a featured title, a row of apps, Continue Watching and My Library](docs/images/osphere-home.jpg)

OSphere has two parts:

- **OSphere Home** is the app on your TV: your apps, inputs and media on one screen.
- **OSphere Local Control** runs on your computer. Use it to design the home screen and install it on the TV.

*All screenshots use sample media and a demo TV.*

## Features

- **19 themes** in three layouts, including Easy Read and High Contrast for viewing from across the room.
- **Your apps and inputs first.** Add, remove and reorder shortcuts, or search all your apps with the remote.
- **Jellyfin built in.** Browse, resume and play, with audio, subtitle and quality choices. Plex and Emby titles open in their own TV apps.
- **Kids and Adult profiles.** Kids see only the apps you approve. Adult is protected by a PIN. This applies inside OSphere Home, not to the whole TV.
- **Guided setup.** Seven steps that check your computer and TV, and explain how to fix what's wrong.
- **Private by default.** No OSphere account. Your TV list, designs and connections stay on your devices.

## Themes

![Nine OSphere themes side by side](docs/images/theme-gallery.jpg)

[See every theme full size](docs/SCREENSHOTS.md)

| Kids profile | Minimal |
| --- | --- |
| ![Kids home screen with approved apps and sample shows](docs/images/osphere-kids.jpg) | ![Minimal home screen with a large clock and one row of apps](docs/images/osphere-minimal.jpg) |

## Design it on your computer

Changes appear in the TV preview as you make them.

![Design Home, with app shortcuts on the left and a live TV preview on the right](docs/images/local-control.jpg)

## Get started

> [!NOTE]
> Windows and Mac apps are published on the [Releases page](https://github.com/shoq1ab/OSphere/releases). They include everything you need, and the [desktop guide](docs/DESKTOP.md) explains how to install them. If no download is listed yet, run OSphere from source as described here.

**To run from source, you need** an LG webOS TV and a computer on the same home network, [Node.js](https://nodejs.org) 20.19 or later, and [LG's webOS command-line tools](docs/CLI-SETUP.md).

```sh
git clone https://github.com/shoq1ab/OSphere.git
cd OSphere
npm ci
npm start
```

1. Open `http://127.0.0.1:4177` in your browser.
2. Choose **Set up & install** and follow the steps.
3. Open **OSphere Home** from the apps on your TV.

![The setup wizard, showing seven steps and a checklist for the computer](docs/images/setup-wizard.jpg)

OSphere installs through LG's own **Developer Mode** app. If your TV is already rooted, you can use Homebrew SSH instead. OSphere does not root your TV or change its firmware. The [setup guide](docs/WEBOS-SETUP.md) covers both ways.

## TV support

| TV | Status |
| --- | --- |
| LG CX (webOS 5) | Main target. Testing of 1.11.0 on a real CX is still to be done. |
| Other webOS TVs, 2018 and later | May work. [Compatibility details](docs/WEBOS-SETUP.md#lgs-published-tv-engine-generations) |
| webOS TVs before 2018 | Not verified |

Tried it on your TV? [Share the result](https://github.com/shoq1ab/OSphere/issues/new/choose), whether or not it worked.

**Good to know:** LG Developer Mode runs on a timer, and apps installed with it can be removed when it ends. OSphere can [warn you before that happens](docs/WEBOS-SETUP.md#keeping-developer-mode-running).

## For developers

```sh
npm test                  # automated tests
npm run check:release     # files and versions are consistent
npm run preview:offline   # TV preview with sample media, in offline-preview/
```

[Architecture](docs/ARCHITECTURE.md) · [Theme system](docs/THEMES.md) · [Testing](docs/TESTING.md) · [Desktop app](docs/DESKTOP.md) · [Contributing](CONTRIBUTING.md) · [Security](SECURITY.md) · [Release history](docs/RELEASE-HISTORY.md) · [Roadmap](docs/ROADMAP.md)

## License and credits

No open-source license has been chosen yet, so all rights are reserved for now. Bundled components keep [their own licenses](THIRD-PARTY-NOTICES.md).

OSphere is an independent project and is not affiliated with LG or any streaming service. App names and logos belong to their owners.
