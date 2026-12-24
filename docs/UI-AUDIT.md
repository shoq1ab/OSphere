# OSphere v1.9.35 UI audit

The review covered the TV’s All Apps, Search, Favorites, Settings, and Inputs screens and Local Control’s My TVs, Design Home, App Hub & Setup, and Install screens. TV controls need a visible focus state, predictable paths with the D-pad, and a way back to the control that opened each screen. Pointer and remote users should reach the same actions. [LG Magic Remote](https://webostv.developer.lge.com/develop/guides/magic-remote) · [Android TV navigation guidance](https://developer.android.com/design/ui/tv/guides/foundations/navigation-on-tv) · [WCAG focus visibility guidance](https://www.w3.org/WAI/WCAG22/Understanding/focus-not-obscured-minimum.html)

| Finding | Change |
| --- | --- |
| All Apps surfaced device maintenance alongside routine browsing. | Keep **Search**, **Edit favorites**, **More**, and **Close** in the main toolbar. **Reorder favorites** appears while editing. Group manual refresh, Inputs, and TV Settings under **More**. |
| Moving between dialogs can leave a TV viewer unsure where the remote is pointing. | Back from Inputs or Settings returns to the action that opened it. Back from More returns to the More button. The launcher’s direct Settings and Inputs shortcuts remain available. |
| My TVs mixed inventory and connection tools with Homebrew installation details. | Keep device management and backups there. Show firmware and Homebrew app status with the selected TV’s Homebrew installation method. |
| Design Home and Install repeated setup and launch instructions. | Put the build, download, and installation method together. Move Quick Access into a short disclosure on Install. |
| Install repeated unrelated app listings from App Hub. | Use App Hub & Setup for app discovery and the full Developer Mode guide. Opening Install now fetches package capabilities. Saved Homebrew audit details load when that install path is selected. |

## Physical TV checks

On the LG CX, open All Apps with both the D-pad and Magic Remote pointer. Open More, then TV Inputs and TV Settings, and press Back through each level. Confirm the focus ring stays visible from the couch, including when returning to the app grid. Test the same sequence with Easy Read and Minimal.
