# OSphere v1.3 — Start Here

## Upgrade safely
1. Stop OSphere on your Mac (`Control+C` in its Terminal window).
2. Extract this archive to a new folder.
3. Copy your previous `tvs.json`, `reports/` (including hidden `.pair-*` files), `optimization-data/`, and `launcher-layouts/` to this folder. Do not share pairing keys or overwrite your old folder until tested.
4. Run `npm install` then `npm start`. Open http://127.0.0.1:4177.

## Design and deploy
1. Select **Current TV** in the header.
2. Open **Design Home** in the sidebar.
3. Choose **Cinematic**, **Minimal OLED** or **Entertainment**. Change the wallpaper atmosphere, accent, clock, title and shortcuts.
4. Click **Save design**, then **Build TV app**.
5. Open **More tools → Install OSphere Home**. Verify the matched developer connection; approve and install.
6. On the LG television, open the updated **OSphere Home** app.

## Get into OSphere Home faster
On compatible LG remotes, hold **0** to manage Quick Access, or hold an unused number while the launcher is open and follow the TV prompt. Shortcut availability depends on firmware. This does **not** auto-launch at TV power-on or replace LG Home. Root-only methods are not included.

## Important
- Dev Mode installs can expire; keep the LG developer session active if you use sideloaded apps.
- The app is not affiliated with LG. Never distribute private SSH pairing keys.
- These backgrounds are built-in CSS atmospheres, not downloadable movie posters or uploaded photos.
- The TV runtime avoids modern JS syntax that broke earlier CX releases.
- Design changes require a fresh build/install before they appear on your television.
