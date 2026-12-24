# OSphere 1.0.1 — Guided LG CLI setup

In **App Hub → Connect your TV for app installs → Step-by-step setup guide**, OSphere now guides first-time users through Node.js installation, the official LG webOS CLI, registering a TV, retrieving the developer key, and testing access. It detects whether LG CLI tools are present on **the machine running OSphere**, not necessarily the browser computer.

## Quick Mac instructions

1. Ensure Node.js and npm are installed (`node -v`, `npm -v`).
2. Open Terminal and run `npm install -g @webos-tools/cli`.
3. Run `ares -V` to check installation.
4. On TV, turn Developer Mode Status and Key Server ON.
5. Run `ares-setup-device`, choose **add**, set an alias, IP, user `prisoner`, SSH port `9922`, and leave password blank.
6. Run `ares-novacom --device ALIAS --getkey` and enter the passphrase shown on your TV only into Terminal.
7. Run `ares-device --system-info --device ALIAS`.
8. Use **App Hub → Check setup again**, then inspect and install a compatible IPK after explicit confirmation.

Official installation docs: https://webostv.developer.lge.com/develop/tools/cli-installation
Official developer pairing docs: https://webostv.developer.lge.com/develop/getting-started/developer-mode-app

The guide does not run shell commands on behalf of the user or install the CLI automatically. No system settings are changed by the guide.

### Upgrade

Copy `tvs.json`, `reports/` (including hidden pairing files) and `optimization-data/` from your previous project into the new directory, or use the existing backup/restore functions as appropriate. Pairing credentials are not included in JSON backups.
