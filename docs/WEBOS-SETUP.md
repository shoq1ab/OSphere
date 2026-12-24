# Installing OSphere Home on LG webOS TVs

## The quick way: Set up & install

Start Local Control (`npm start`, then open `http://127.0.0.1:4177`, or open the OSphere desktop app) and choose **Set up & install** in the sidebar. The wizard has seven steps. It checks each one and, when something is wrong, says what happened and what to do next.

1. **Your computer.** Checks Node.js, LG's webOS command-line tools, the home network connection and the launcher files. These are the same checks as `npm run doctor`. If LG's tools are missing, the step shows the install command with a **Copy** button. Run it in a new PowerShell or Terminal window, then restart OSphere.
2. **Find your TV.** **Search my network** lists LG TVs that answer, marks the ones answering now and the ones already in My TVs. You can also type the TV's IP address. On the TV it's under **Settings → All Settings → General** (or **Connection**) **→ Network →** your connection **→ IP Address**.
3. **Developer Mode.** Follow the four remote-control steps: create a free LG developer account, install **Developer Mode** from the LG Content Store, sign in and switch **Dev Mode Status** ON (the TV restarts), then switch **Key Server** ON. **Check Developer Mode** confirms that the TV is on the network, that Developer Mode answers (port 9922) and that Key Server is on (port 9991).
4. **Pair.** Type the six-character **Passphrase** shown in the Developer Mode app. Capitals matter. OSphere saves the LG connection, collects the key and confirms that the TV answers.
5. **Build.** Packages your saved Home design for this TV. If you haven't designed anything yet, it uses the default layout. Use **Customize design first** to open Design Home.
6. **Install.** Tick the confirmation and select **Install on TV**. OSphere sends the app through Developer Mode and reads back the installed version.
7. **Check & keep it running.** Open **OSphere Home** from the TV's Apps and record the Developer Mode timer so OSphere can warn you before it runs out.

The wizard doesn't root the TV, change its firmware, or replace LG's own Home screen. Pairing, building and installing use the same confirmed actions as the **Install OSphere Home** page.

## If a step fails

When Local Control recognizes an error, it adds a plain-language explanation and next steps. The most common ones:

| What OSphere says | What it usually means | What to do |
| --- | --- | --- |
| LG's developer tools are not installed | The webOS CLI isn't on this computer, or the terminal was opened before installing it | Run `npm install -g @webos-tools/cli` (`npm.cmd` on Windows). Close and reopen the terminal, then restart OSphere |
| Can't reach the TV | The TV is off or asleep, it's on another network, or its IP address changed | Turn the TV on. Put the computer on the same Wi-Fi or router. Compare the IP in **Settings → Network** with My TVs. Turn off VPN apps |
| Developer Mode is off or not installed | Port 9922 didn't answer | Open the Developer Mode app and switch **Dev Mode Status** ON |
| The TV said no to the connection | The TV is on, but Developer Mode isn't running, often because the session ended | Turn Developer Mode on again, then pair again |
| Key Server is off | Pairing can't collect the key | Switch **Key Server** ON and keep that screen open while you pair |
| The TV didn't accept the pairing key | Wrong passphrase, Key Server off, or Developer Mode was turned off and on | Check the passphrase (case-sensitive), turn Key Server ON, then pair again |
| Two saved connections point at this TV | Old LG CLI entries use the same IP | **App Hub & setup → Developer connection help** to test and save the right one |
| Build the app again first | The design changed, or OSphere restarted, since the last build | Select **Build**, then **Install** |
| A Kids app needs a fresh TV scan | An approved Kids app wasn't in the latest scan | **Overview → Scan TV**, or remove the approval, then build |
| The TV refused the install, or the TV is out of space | webOS rejected the package | Restart the TV, check Developer Mode, remove unused apps, then build and install again |

**Technical details** under each message shows the original tool output (with keys and tokens hidden). Paste it when you ask for help.

## Keeping Developer Mode running

LG Developer Mode runs on a timer. The Developer Mode app shows the time left as **Remain Session** (hours:minutes:seconds). Recent TVs start a new session at about 1,000 hours, and older firmware may use 50. When the timer reaches zero, Developer Mode switches off and apps installed with it, including OSphere Home, can be removed. Select **EXTEND** in the Developer Mode app before it runs out. [LG Developer Mode app guide](https://webostv.developer.lge.com/develop/getting-started/developer-mode-app)

In **Set up & install → Check & keep it running**, OSphere can track the timer in two ways:

- **Save hours.** Type the hours from **Remain Session**. OSphere works out the end time.
- **Ask LG for time left.** Reads the TV's Developer Mode session ID over the paired connection and asks LG's developer server for the time left. This is the same check the Developer Mode app makes. The session ID is sent only to LG and is never saved. Only the end time is stored, in `optimization-data/`. LG doesn't publish this check, so if it fails, read the timer on the TV instead.

When fewer than 72 hours remain, a yellow banner appears at the top of every Local Control page. It turns red under 24 hours and when the time has run out. After extending on the TV, update the hours. If the session has already ended, turn Developer Mode on again, then repeat **Pair**, **Build** and **Install** in the wizard.

## Choose an installation method

| TV setup | What to use in Local Control | How installation works |
| --- | --- | --- |
| LG Developer Mode app is available | **Set up & install** (or **Install OSphere Home → LG Developer Mode**) | The wizard checks Developer Mode, pairs LG’s CLI on port 9922, builds the IPK and installs it after you confirm. Keep the Developer Mode session active. |
| Already rooted, with Homebrew Channel and SSH enabled | **Install OSphere Home → Already rooted · Homebrew SSH** | Check port 22, download the IPK, and install with webOS Dev Manager. Open the installed OSphere Home once. If Home Chooser is present, use it on the TV to select OSphere Home. |
| Developer Mode is unavailable and Homebrew is absent | Check the TV’s exact model and region with LG | The local audit can still help identify supported controls on a compatible webOS TV. OSphere Home needs an established installation path. |
| LG NetCast or another non-webOS platform | Use the TV’s own app store and settings | OSphere Home is packaged as a webOS TV IPK. |

LG Developer Mode uses an LG developer account and a session timer. Verify availability on the exact TV in the LG app store. If the session expires, development apps can be removed. See [Keeping Developer Mode running](#keeping-developer-mode-running).

The Homebrew card reads the selected TV’s most recent saved audit. Run a new audit after installing or updating Home Chooser. The port check only measures reachability. Use Dev Manager with your existing credentials to confirm authentication. Local Control’s **Open Homebrew Channel** and **Open Home Chooser** buttons use an independently verified LG Developer Mode connection. Both apps can also be opened directly on the TV. [webOS Dev Manager](https://github.com/webosbrew/dev-manager-desktop/releases/latest) · [Home Chooser](https://repo.webosbrew.org/apps/org.webosbrew.homechooser/)

## LG’s published TV engine generations

Use the model, region, webOS version, and firmware from the TV or a saved audit. The table is a guide for testing web app compatibility. Exact playback, native app launch, and Home Chooser behavior require verification on the TV. [LG webOS TV engine specifications](https://webostv.developer.lge.com/develop/specifications/web-api-and-web-engine)

| LG webOS TV generation | LG’s web engine | OSphere validation priority |
| --- | --- | --- |
| 1.x–2.x (2014–2015) | WebKit 537.41 / 538.2 | Legacy runtime. Launcher compatibility unverified. |
| 3.x (2016–2017) | Chromium 38 | Legacy runtime. Launcher compatibility unverified. |
| 4.x (2018–2019) | Chromium 53 | Validate startup and remote navigation on a C9-class TV. |
| 5.x (2020) | Chromium 68 | Primary CX target. Check remote, IPK install, playback, and Home Chooser on physical hardware. |
| 6.x (2021) | Chromium 79 | Validate native Settings and remote navigation on a C1-class TV. |
| 22 / 23 (2022–2023) | Chromium 87 / 94 | Validate setup, native app launch, and media on representative TVs. |
| 24 / 25 / 26 (2024–2026) | Chromium 108 / 120 / 132 | Start with the G4-class webOS 24 target and validate updated TVs separately. |

Record the full model suffix and firmware, the install method that worked, and whether OSphere Home opens from LG Home. If using Home Chooser, verify the Home button and behavior after a restart separately.
