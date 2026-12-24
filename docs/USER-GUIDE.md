# OSphere user guide

## Install or upgrade from source

Requires Node.js **20.19 or later**. The LG webOS CLI is required to build the IPK. Choose LG Developer Mode or Homebrew SSH for installation. For a first install with Developer Mode, use **Set up & install**. It checks each step and explains how to fix anything that fails. [Step-by-step guide and troubleshooting](WEBOS-SETUP.md)

1. Stop the previous OSphere server. Keep its project folder and any previous IPK as a backup.
2. Extract this release to a new folder. Copy over your existing `tvs.json`, `reports/`, `plans/`, `optimization-data/`, `launcher-layouts/`, `launcher-wallpapers/`, `launcher-app-icons/`, and `jellyfin-private/` if present. Preserve hidden pairing records and keep private configuration in local storage.
3. In Terminal, from the new folder, run:

   ```sh
   npm ci
   npm run doctor
   npm start
   ```

4. Open `http://127.0.0.1:4177` and choose **Set up & install** in the sidebar. Follow its seven steps: computer check, find your TV, Developer Mode, pair, build, install, then check that it opens and record the Developer Mode timer. To change the look later, open **Design Home**, choose **Save design → Open actual TV preview**, then **Build TV app → Go to installation**, or run **Build** and **Install** again in the wizard.
5. Launch **OSphere Home** from the LG app list. On supported remotes, press **0** three times quickly to see the launcher version and app viewport.

On Windows, use PowerShell to install LG’s webOS CLI and check the packager.

```powershell
npm.cmd install -g @webos-tools/cli
ares-package.cmd --version
```

Open a fresh PowerShell window if the packager command is unavailable immediately after installation. Start Local Control from the OSphere folder with `npm.cmd start`. `npm run doctor` and **Set up & install → Your computer** run the same checks. They list anything missing and give the command that fixes it.

### Developer Mode timer

Apps installed with LG Developer Mode can be removed when its session timer runs out. In **Set up & install → Check & keep it running**, type the hours shown as **Remain Session** in the Developer Mode app, or select **Ask LG for time left** after pairing. Local Control shows a banner on every page when fewer than 72 hours remain. Extend the session in the Developer Mode app, then update the hours. Details are in [Keeping Developer Mode running](WEBOS-SETUP.md#keeping-developer-mode-running).

For a clean install, use **Add first TV**. To roll back the dashboard, stop the new version and start the preserved release from its original folder. Rebuild or reinstall the prior known-good TV IPK with LG Developer Mode. If webOS requires removing the newer app before installing the older one, removal clears its on-TV theme override, recent-app history, and Jellyfin pairing.

## Firmware and Homebrew

Choose **Already rooted · Homebrew SSH** on **Install OSphere Home** to see the selected TV’s model, software version, and Homebrew Channel and Home Chooser entries from the latest saved audit. For apps seen in that audit, the panel can send an Open request through the TV’s existing LG Developer Mode connection. You can also open an installed app from the TV’s own app list.

On an already-rooted TV, open **Install OSphere Home** in Local Control. Choose the TV and select **Already rooted · Homebrew SSH**. Enable **SSH Server** in **Homebrew Channel → Settings**, reboot the TV if prompted, and run **Check SSH on port 22**. The check reports whether the port responds. webOS Dev Manager verifies the credentials when it connects.

Select **Build launcher package → Download IPK**, then use webOS Dev Manager’s Homebrew SSH connection on port 22 to install the file. Confirm OSphere Home is installed and opens from the TV’s app list. [webOS Dev Manager releases](https://github.com/webosbrew/dev-manager-desktop/releases/latest)

Local Control checks that the packaged manifest declares the Home category used by Home Chooser. Open Home Chooser on the TV and select **OSphere Home**. If it is missing, confirm the installed launcher version in Dev Manager and check for a Home Chooser update in Homebrew Channel. [Home Chooser catalog](https://repo.webosbrew.org/apps/org.webosbrew.homechooser/)

## All Apps and TV Settings

1. In Local Control, select your TV and run **Overview → Scan TV**. Build OSphere Home from the saved design and install the new IPK. The package includes the app list from that TV’s latest scan.
2. On OSphere Home, open **All Apps** using the Apps icon on the rail, the grid button at the end of the OSphere TV dock, or the header button in Easy Read. **Refresh apps** asks the TV for its current list. If live discovery is unavailable, the library displays the packaged scan. Scanning and rebuilding updates that copy.
3. For rooted TVs with Home Chooser 0.2.0 or later, open Home Chooser on the TV once. In **Design Home → TV app library**, enable **Use Home Chooser for a live app list**, then save, build, and reinstall. This option adds Home Chooser’s application permission to the IPK. If the TV rejects that permission, open Home Chooser again or disable the option and rebuild. [Home Chooser launcher API](https://github.com/webosbrew/home-chooser/blob/v0.2.0/docs/launcher-api.md)

Select **TV Settings** next to the clock or inside All Apps to open LG All Settings, Picture, Sound, or Network. Page shortcuts depend on firmware. Use the remote’s Settings button when a page is unavailable. OSphere Appearance and Jellyfin settings are also reachable from the panel. The network icon reports what LG’s connection service exposes. [LG Connection Manager](https://webostv.developer.lge.com/develop/references/connection-manager)

When profiles are enabled, All Apps and TV Settings are available in Adult. Kids keeps its saved app approvals.

In **All Apps → Search**, use the remote arrows and OK to enter the app name, then choose **Show matches**. Choose **Edit favorites**, then select an app to pin or unpin it. Open **Reorder favorites** to select an app and move it earlier or later. **Restore published favorites** brings back the shortcuts from the installed design. TV edits are stored on that TV.

### Standard YouTube for Kids

In Local Control, choose your TV and open **Design Home → Household profiles → Apps allowed in Kids**. Enable **Allow standard YouTube to be approved**, then check **YouTube** in the approved list. If needed, add YouTube from **App shortcuts** after scanning the TV. Save, build, and reinstall. The build verifies the YouTube app against that TV's latest scan. The YouTube app applies its own account and content settings. Turning the option off removes its approval from the next build.

### OSphere OS and Kids layouts

OSphere OS uses the left navigation rail, panoramic hero, favorites dock, Continue Watching, and My Library. Easy Read retains its larger accessibility grid. Both TV layouts use your configured shortcuts and Jellyfin library. The screenshot-inspired fallback panoramas are original static artwork.

Kids keeps its approved app list. The new Continue Watching row uses the restricted Kids Jellyfin account when Jellyfin is approved and paired for Kids. Shows and Movies show filtered results from that account. The Kids media and app rows use separate data from the Adult profile.

The launcher includes badges for common and regional apps. An unfamiliar app gets a local monogram based on its title. The offline previews are generated with `npm run preview:offline` for Adult or `npm run preview:offline -- --kids` for Kids.

### HDMI inputs

Select **TV Inputs** from the OSphere OS sidebar, **All Apps**, or **TV Settings**. Choose a port to switch to it. The name and connection status come from the last scan of the selected TV. Run **Scan TV** in Local Control, then rebuild and reinstall to update that saved list.

On a TV using Home Chooser with launcher API level 2 or later, enable **Use Home Chooser for live apps and HDMI inputs** in Design Home before rebuilding. **Refresh inputs** reads the current port list and signal status when the TV supplies it. **Open LG Inputs** opens the native input picker on firmware that exposes it. The Inputs button on the LG remote is also available. [LG Application Manager](https://webostv.developer.lge.com/develop/references/application-manager) · [Home Chooser launcher API](https://github.com/webosbrew/home-chooser/blob/main/docs/launcher-api.md#listinputs-subscribe)

## Easy Read

Choose **Appearance → OSphere OS → Easy Read** on the TV for large text, visible app labels, and a solid yellow remote focus ring. To publish it as the default for a TV, choose **Design Home → TV themes → OSphere OS → Easy Read** in Local Control, then save, build, and install. The Apps grid comes first, followed by the Jellyfin feature and media shelves. Use the remote arrows to move between rows, including rows below the fold.

## Plex and Emby

Open **TV Settings → Plex & Emby** in Adult. For Plex, choose **Connect Plex**, enter the TV’s code at **plex.tv/link**, and select one of the Plex servers available over HTTPS. For Emby, enter the address and sign in with an account from that server. HTTPS is preferred. For an HTTP-only Emby server, use its private LAN address.

Continue Watching and the library row combine results from connected sources and show their provider. **Refresh Plex** and **Refresh Emby** update each source separately. Select a title to open its provider’s installed TV app. Use the same account in that app to resume from its own playback history. If the app is missing from All Apps, install it from LG and refresh the app list or scan and rebuild.

The selected server connections are saved on this TV. The Emby password is cleared after submission. These two connections are available in Adult, and the Kids shelves use the restricted Kids Jellyfin connection. [Plex device authentication](https://developer.plex.tv/pms/) · [Emby user authentication](https://dev.emby.media/doc/restapi/User-Authentication.html)

The packaged launch and navigation checks use simulated TV and server responses. Use the [LG CX validation checklist](CX-VALIDATION.md) to record behavior on your TV.

## Household profiles

In Local Control, choose your TV and open **Design Home → Household profiles**. Enable profile selection, then enter a name and choose **Kids** or **Adult** for each of the two profiles. Adult profiles share a PIN with 4–12 digits. Kids profiles share a theme and approved shortcuts. Refresh the TV app scan before building so OSphere can verify the approved apps. Save, build, and install the new launcher.

Use **Preview profile picker** to check the names and types on the TV layout. Choose **Playroom Pop**, **Space Explorer Club**, or **Kids Bright** under **Kids theme**. Use **Preview Kids on TV layout** to review your draft. Kids shows approved apps and apps recently opened from the Kids profile on that TV. **Parent Zone** opens the Adult PIN prompt.

Use **Save and build TV app** in Household profiles and check that the build says **Profiles are enabled in this build**. Then go to installation and install that package on the selected TV. If they are off, use **Profiles** beside Appearance in OSphere Home to see the setup steps. When profiles are enabled, OSphere Home opens with **Who’s watching?**. Kids shows only apps you approved. Adult uses the TV keypad or the remote’s number buttons to check the PIN offline. The Adult session ends after 30 minutes or when you choose **Switch profile**. After an incorrect PIN, enter it again immediately.

If you forget the PIN, select **Forgot PIN?** on the TV. In Local Control, select that TV and go to **Design Home → Household profiles**. Enter and confirm a new PIN, choose **Reset PIN and build**, then install the new build on that TV. The new PIN takes effect when the TV opens the updated launcher. Resetting the PIN starts a fresh Kids Recently Opened list.

OSphere saves and packages a salted PIN verifier. Protected builds load Adult media through the on-TV Jellyfin connection and leave the optional desktop snapshot out of the package. A verified standalone YouTube Kids app can be approved if the latest TV scan finds it. Standard YouTube requires the separate approval option described above.

### Jellyfin banners

The Adult banner uses Continue Watching after the TV is paired and falls back to Recently Added when needed. Existing wallpaper-only designs from older releases now use the paired-TV default. Choose **Theme artwork** under **Adult hero banner** to keep the launcher’s original illustration.

To use Jellyfin in the Kids banner, enable **Feature Jellyfin artwork in Kids**, then save, build, and install. In Kids, open **Jellyfin setup**, enter the household PIN, and approve the Quick Connect code while signed in to a separate, non-admin Jellyfin user with library, parental rating, or allowed-tag restrictions. The TV refreshes the banner from the Kids account and uses the selected theme’s artwork when media is unavailable. All Kids profiles on that TV share this connection. The Jellyfin app’s sign-in is managed in the Jellyfin app.

These profiles govern OSphere Home. LG Home, physical inputs, system settings, and apps opened outside OSphere have their own controls.

The [performance audit](PERFORMANCE-AUDIT.md) records the request counts and the checks to run on your LG TV.

## Verification and known limitations

Release checks cover the Node regression suite, a mock Jellyfin integration, a real IPK build and archive verification with webOS CLI 3.2.6, and Chromium checks at 1280 × 720, 1366 × 768, 1920 × 1080, and 3840 × 2160 across the launcher themes. The webOS CLI reports a manifest warning about the absent `requiredACG` field.

The test commands are `npm test`, `npm run check:release`, and `npm run preview:offline`. Run `node --test jellyfin-api.integration.mjs` in a disposable copy because it writes a synthetic TV registry.

Direct Play and HLS support vary by TV and file. If in-launcher playback fails, the player offers **Open Jellyfin app**. Confirm real IPK installation, Magic Remote behavior, across-room readability, and Jellyfin behavior on an LG TV before relying on the build for everyday use. See [the hardware checklist](TV-UI-TEST-CHECKLIST.md).
