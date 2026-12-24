# OSphere Local Control desktop

The desktop app bundles Electron's Node runtime and the official LG webOS CLI. It opens its own window and starts Local Control for that window. The TV still uses a separate OSphere Home IPK.

| Platform | Download | Notes |
| --- | --- | --- |
| Windows 10/11 x64 | `OSphere-Local-Control-<version>-Windows-x64.exe` | Installer. Installs for the current user, no administrator needed. |
| Windows 10/11 x64 | `OSphere-Local-Control-<version>-Windows-x64-Portable.exe` | Runs without installing. |
| macOS on Apple Silicon (M1 and later) | `OSphere-Local-Control-<version>-macOS-arm64.dmg` | |
| macOS on Intel | `OSphere-Local-Control-<version>-macOS-x64.dmg` | |

Each build is opened automatically before release. The Intel Mac app is checked on an Apple Silicon Mac through Rosetta, not on an Intel Mac.

`SHA256SUMS.txt` on the release lists a checksum for every file.

## Install on Windows

1. Open the installer. It installs for your Windows account only, so it does not ask for an administrator password. You can choose another folder on the second page.
2. Open **OSphere Local Control** from the Start menu or the desktop shortcut.
3. To remove it, use **Settings → Apps → Installed apps → OSphere Local Control → Uninstall**. Uninstalling keeps your TVs and layouts in the data folder.

Beta builds are not code-signed yet. If Microsoft Defender SmartScreen says *Windows protected your PC*, choose **More info → Run anyway**.

## Install on macOS

1. Open the DMG for your Mac: **arm64** for Apple Silicon, **x64** for Intel. Choose **About This Mac** if you are not sure which chip you have.
2. Drag **OSphere Local Control** into **Applications**.
3. The first time, open it from **Applications** with **right-click (or Control-click) → Open**, then choose **Open**. On macOS 15 Sequoia and later, if there is no **Open** button, choose **Done**, go to **System Settings → Privacy & Security**, and choose **Open Anyway** next to OSphere Local Control. After the first launch it opens normally.
4. When macOS asks whether OSphere Local Control may find devices on your local network, choose **Allow**. It needs this to find and pair with your TV.

Beta DMGs are ad-hoc signed and not notarized, which is why macOS asks in step 3. If macOS says the app *is damaged*, the download was quarantined. Remove the quarantine flag in Terminal, then open the app again.

```sh
xattr -dr com.apple.quarantine "/Applications/OSphere Local Control.app"
```

Notarized builds open with a normal double-click.

## Connect a TV

1. Use **My TVs** to add your TV. If you already use the browser edition, choose **File → Open OSphere data folder**. Quit the desktop app before moving your files. Copy `tvs.json`, `reports/`, `plans/`, `optimization-data/`, `launcher-layouts/`, `launcher-wallpapers/`, `launcher-app-icons/`, and `jellyfin-private/` from your original OSphere folder. Before copying into a folder that already contains TV data, back it up. Browser-specific selections such as the dashboard theme may need to be selected again.
2. On **Install OSphere Home**, choose **LG Developer Mode** or **Already rooted · Homebrew SSH**. For LG Developer Mode, enable Key Server on the TV and enter the displayed code under **Pair or refresh the developer key** if needed. For existing Homebrew SSH, follow the Dev Manager workflow.
3. Build the selected TV's IPK and install it. Open it from LG Home to verify the install.

The desktop app stores settings in the active user's OSphere Local Control data folder: `%APPDATA%\OSphere Local Control\library` on Windows and `~/Library/Application Support/OSphere Local Control/library` on macOS. It uses port 4178 on this computer's loopback interface. The desktop window has its own session and the Local Control administration interface requires that session. LG CLI device registrations and keys live in the LG tools' per-user data (`~/.webos` and `~/.ssh`), never inside the app.

The bundled LG webOS CLI is JavaScript. The app runs it with its own embedded Node runtime, so it needs no separate Node.js install, no executable permissions and no native modules on either platform.

## Build from source

Use Node 22.12 or later. Run these from the repository root.

```sh
npm ci --prefix desktop
```

| Command | Output in `desktop/release/` | Build on |
| --- | --- | --- |
| `npm run --prefix desktop dist:win` | Windows installer and portable `.exe` | Windows |
| `npm run --prefix desktop dist:win:installer` | Windows installer only | Windows |
| `npm run --prefix desktop dist:win:portable` | Windows portable only | Windows |
| `npm run --prefix desktop dist:mac` | Apple Silicon and Intel DMGs | macOS |
| `npm run --prefix desktop dist:mac:arm64` / `dist:mac:x64` | One DMG | macOS |

Mac DMGs can only be built on a Mac or in CI. A local Mac build without a Developer ID certificate is unsigned. Add `-- -c.mac.identity=-` to sign it ad hoc so it runs on Apple Silicon.

Check a build by launching it with a throwaway profile. The smoke test confirms that Local Control loads, finds the bundled LG tools and rejects requests from outside the app window.

```sh
node scripts/smoke-desktop.mjs "desktop/release/win-unpacked/OSphere Local Control.exe"
node scripts/smoke-desktop.mjs "desktop/release/mac-arm64/OSphere Local Control.app/Contents/MacOS/OSphere Local Control"
```

The portable app unpacks itself before it starts, so give it a longer wait by setting `OSPHERE_SMOKE_TIMEOUT_MS=180000` before the smoke test.

The app icons in `desktop/build/` (`icon.ico`, `icon.icns`, `icon.png`) come from `desktop/scripts/make-icons.cjs`. Run `npm run --prefix desktop icons` to regenerate them. If `npm ci` skipped Electron's install script, run `node desktop/node_modules/electron/install.js` first.

## Release builds in GitHub Actions

`.github/workflows/desktop-release.yml` runs the source tests, then builds on `windows-latest` and `macos-latest`:

- **Windows:** installs the installer silently, checks the Start Menu shortcut, runs the smoke test, then uninstalls and checks that the app and shortcut are gone. It also smoke-tests the portable app.
- **macOS:** builds both DMGs, verifies their signatures and disk images, then mounts each DMG and runs the smoke test on the app inside. The Intel app runs under Rosetta when the runner has it.

Run it from **Actions → Desktop release → Run workflow** to get the files as run artifacts. Pushing a tag that matches `desktop/package.json`, such as `v1.11.0`, also attaches every file and `SHA256SUMS.txt` to a **draft** GitHub Release for the owner to review and publish.

### Signing and notarization

Signing turns on by itself when these repository secrets exist. Without them, Windows builds are unsigned and macOS builds are ad-hoc signed.

| Secret | Use |
| --- | --- |
| `WIN_CSC_LINK` | Windows code-signing certificate: a base64-encoded `.pfx` or an HTTPS link to one. |
| `WIN_CSC_KEY_PASSWORD` | Password for that certificate. |
| `MAC_CSC_LINK` | Base64-encoded **Developer ID Application** certificate exported as `.p12`. Needs a paid Apple Developer account. |
| `MAC_CSC_KEY_PASSWORD` | Password for that `.p12`. |
| `APPLE_ID` | Apple Account email used to notarize. |
| `APPLE_APP_SPECIFIC_PASSWORD` | App-specific password for that account, from account.apple.com. |
| `APPLE_TEAM_ID` | 10-character Apple Developer Team ID. |

macOS notarization needs both the certificate and all three `APPLE_*` secrets. Builds use the hardened runtime with the entitlements in `desktop/build/entitlements.mac.plist`; V8 needs JIT for both the app and the bundled LG CLI. Once releases are notarized, remove the right-click → Open step from the install notes above. [Electron Builder code signing](https://www.electron.build/code-signing) · [Apple notarization](https://developer.apple.com/documentation/security/notarizing-macos-software-before-distribution)
