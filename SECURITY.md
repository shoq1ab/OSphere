# Security

## Report a problem

Please report security problems privately. On this repository, open **Security → Advisories → Report a vulnerability**. Do not open a public issue.

Include the OSphere version, the steps to reproduce the problem, and what someone could do with it. Leave out real pairing keys, PINs and tokens.

Fixes go into the latest version.

## How OSphere handles your data

- Local Control listens only on your own computer (`127.0.0.1`) and rejects requests from other sites.
- TV addresses, pairing records, layouts and Jellyfin settings stay in the OSphere data folder on your computer. Git ignores these files.
- The Adult PIN is stored as a salted verifier, not as the PIN itself. It limits access inside OSphere Home. It does not lock the TV or other apps.
- **Ask LG for time left** sends the TV's Developer Mode session ID to LG to read the timer. OSphere does not save that ID.
- The desktop builds are not code-signed yet. Compare downloads with `SHA256SUMS.txt` on the release.
