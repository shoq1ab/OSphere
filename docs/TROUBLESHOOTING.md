# Troubleshooting

Start with **Set up & install** in Local Control. It checks each step and explains what to fix. The setup guide has a [table of common setup errors](WEBOS-SETUP.md#if-a-step-fails).

## Local Control can't find the TV

1. Turn the TV on. A TV in standby may not answer.
2. Put the computer and TV on the same home network. Guest Wi-Fi and VPN apps often block the connection.
3. On the TV, open its network settings and find the IP address. Add the TV by that address in **My TVs**.

## Pairing fails

1. Open **Developer Mode** on the TV, turn **Key Server** on, and keep that screen open.
2. Type the passphrase exactly as shown. Capital letters matter.
3. If Developer Mode was turned off and on again, pair again.

## OSphere Home disappeared from the TV

The Developer Mode timer has probably run out. Turn Developer Mode on again, then repeat **Pair**, **Build** and **Install** in the wizard. OSphere can [remind you next time](WEBOS-SETUP.md#keeping-developer-mode-running).

## My design changes don't show on the TV

Saving a design doesn't update the TV by itself. Choose **Save design**, then **Build TV app**, then install the new build.

## The Home button is slow after the TV turns on

This applies to rooted TVs that use [Home Chooser](https://github.com/webosbrew/home-chooser) to open OSphere from the Home button.

With **Quick Start+** off, the TV restarts fully every time you turn it on, and Home may not respond until that finishes.

1. Search for **Quick Start+** in the TV's settings, usually under **General**, and turn it on. Standby then uses a little more power.
2. Turn the TV off with the remote, wait a few minutes, turn it on and press **Home**.

To see how long OSphere itself takes, open OSphere Home and press **0** three times. **Started** shows when the TV began loading it. If that is long after you pressed Home, the wait was outside OSphere. [More about slow starts](PERFORMANCE-AUDIT.md#slow-after-power-on)

## A Jellyfin video won't play

1. In the player, open **Playback options** and choose **Compatibility MP4 · 720p**.
2. If it still fails, choose **Open Jellyfin app**.

[More about playback modes](JELLYFIN-PLAYBACK.md)

## Forgot the Adult PIN

In Local Control, select the TV and open **Design Home → Household profiles**. Enter a new PIN, choose **Reset PIN and build**, and install the new build.

## Still stuck?

[Open an issue](https://github.com/shoq1ab/OSphere/issues/new/choose) with your TV model, webOS version, OSphere version and the text under **Technical details**. Remove addresses, keys, PINs and tokens first.
