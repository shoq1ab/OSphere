# Releasing OSphere

The [Desktop release workflow](../.github/workflows/desktop-release.yml) builds the Windows installer, the Windows portable app and the macOS disk images. It tests each build before saving it.

GitHub sometimes has no Mac available and cancels the macOS job after 15 minutes. If that happens, choose **Re-run failed jobs**.

## Test build

1. Open **Actions → Desktop release → Run workflow** and choose `main`.
2. When it finishes, download the files from the run's **Artifacts**.
3. Try the installer on a computer without OSphere.

## Release

1. Set the same new version in `package.json`, `desktop/package.json` and both lock files. If the TV app changed, update the version in `launcher/appinfo.json` and the TV scripts. `npm test` catches mismatches.
2. Add the changes to the [release history](RELEASE-HISTORY.md).
3. Run `npm test` and `npm run check:release`.
4. Check the TV app on a real TV with the [LG CX checklist](CX-VALIDATION.md).
5. Push a tag that matches the version, such as `v1.11.0`.
6. The workflow creates a **draft** release with the files and `SHA256SUMS.txt`. Review it, then publish it.

Builds are unsigned until signing secrets are added. The [desktop guide](DESKTOP.md) explains signing.
