# OSphere v1.0 — App Hub

OSphere is an independent, local LG webOS TV manager for compatible LG TVs including C9, CX, C1 and G4. TV feature availability and custom app compatibility vary by model and firmware. OSphere is not affiliated with LG.

## Start OSphere

Requires Node.js 20.19+.

```sh
npm install
npm start
```

Open http://127.0.0.1:4177 in a browser on the **same computer**. From the sidebar choose **App Hub**.

## Installing a compatible app

1. Go to **My TVs** and add your television using the guided setup. A network-paired TV is **not** automatically a Developer Mode device.
2. On the TV, install LG **Developer Mode** from the LG Content Store, sign in with an LG developer account, and enable it.
3. Install and configure the LG webOS TV CLI on your computer. Register the TV with `ares-setup-device`, and confirm the alias you chose points to the intended TV. The App Hub can list configured developer devices where the CLI supports it, but **does not automatically prove an alias corresponds to a particular saved TV**.
4. Get a trusted **webOS `.ipk`**, such as `Moonfin_webOS_v*.ipk`, from the Moonfin Smart TV official releases: https://github.com/Moonfin-Client/Smart-TV/releases . APK and WGT files are different platforms/formats.
5. In **App Hub**, choose the IPK and click **Check package**. The basic archive check reads package ID/version, computes SHA-256 and blocks packages containing install/removal scripts in the archive control section. This is *not* a malware scan or compatibility guarantee.
6. Select the target saved TV, enter its **LG CLI device alias**, acknowledge the warning, and click **Install app on TV**. Check the final browser confirmation carefully.
7. Verify that the app appears and operates on the television. If Moonfin works, keep official Jellyfin until you've tested playback, subtitles, and remote navigation.

Official setup: https://webostv.developer.lge.com/develop/getting-started/developer-mode-app
Official CLI guide: https://webostv.developer.lge.com/develop/tools/cli-dev-guide

Developer Mode installs can expire. OSphere does not root TVs, replace LG Home automatically, uninstall stock apps, or flash firmware.

## Safety and privacy

- Local-only HTTP listener (`127.0.0.1:4177`); do not publish this server to the internet.
- Installation only happens after a valid IPK inspection, registered TV selection, Developer Mode alias, checkbox and explicit browser confirmation.
- Files are stored locally in `app-packages/`, named by SHA-256. Delete files in this folder when no longer needed. This directory is excluded from the release ZIP.
- IPK structural checks do not establish publisher identity, absence of malicious scripts in the payload, or webOS/device compatibility.
- If you are unsure who published an IPK, **do not install it**.
- Retain `tvs.json`, `reports/`, and `optimization-data/` between upgrades. The built-in backup excludes pairing keys. Pairing keys in `reports/` should remain private.

## Tests

Run `npm test`. Tests do not connect to a real LG TV or perform installations.
