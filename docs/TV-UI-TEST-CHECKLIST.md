# OSphere v1.8.10 — LG TV UI Validation

## Visual and remote navigation

- [ ] The TV launcher identifies as version **0.9.10** in diagnostics (F9 browser; 0 three times where LG forwards the key).
- [ ] Appearance is visible top right and reachable: app shelf → Up to Jellyfin → Up to Appearance → OK.
- [ ] Appearance opens as a large, clearly readable overlay without losing background focus state.
- [ ] Directional remote navigation moves within the seven theme choices; Back closes without launching LG Home.
- [ ] Selecting a new theme changes the layout, dock, and hero placement on reopening.
- [ ] Close/reopen the launcher: the selected appearance stays active.
- [ ] Select **Use published design**: Home Studio's saved theme returns.
- [ ] No focus outline clips at left/right edges or into Jellyfin media buttons.
- [ ] Wide icon artwork (especially Prime Video) fits without clipping.
- [ ] Cinematic full-screen art works, Minimal OLED uses pure black, Ambient Glass shows the wallpaper.

## Regression checks

- [ ] Jellyfin artwork still loads from the embedded package when offline.
- [ ] TV-native Jellyfin Quick Connect and automatic resume/latest refresh still operate when online.
- [ ] Opening a selected application and returning Home clears transient status messages.
- [ ] No Mac server is needed for the TV-local theme selector or routine Jellyfin refresh.
- [ ] Menu remains usable on the CX's older webOS browser.

## Limitations

A screenshot from Chromium 144 is not proof of correct rendering or animation smoothness on the CX's Chromium 68. Real-TV validation is mandatory before declaring this UI release production-stable. No changes were made to root, parental controls, LG's default Home behavior, or system settings.
