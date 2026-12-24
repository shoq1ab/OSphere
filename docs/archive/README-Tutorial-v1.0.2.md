# OSphere v1.0.2 — Visual Developer Setup

Open **App Hub → Get ready to install TV apps**. Four illustrated, collapsible steps explain how to get the TV ready, install the CLI, connect a TV, and install an app.

- Mac and Windows selectors give terminal-specific instructions. Mac includes an expandable **EACCES / permission denied** repair with copyable, user-owned npm directory setup and no `sudo`.
- Commands are copied to clipboard; the website does not execute installation commands or solicit a TV passphrase.
- Choose your registered TV and an alias to generate the appropriate pairing/test commands.
- **Check again** tests whether the CLI is found on the computer that runs the OSphere server. It does not verify TV pairing; the test command in Step 3 does.
- Original App Hub IPK inspect/install flows, TV discovery, auditing, and other screens remain intact.

To run, install Node.js 20.19+ and execute `npm install` then `npm start` in the OSphere folder. Open http://127.0.0.1:4177.

For upgrades, copy `tvs.json`, `reports/` (including hidden pairing files), and `optimization-data/` from your existing installation, with OSphere stopped. Do not share private pairing files or developer passphrases.

This release has automated source/API tests; the visual setup and installation should still be validated on a real Mac and LG TV.
