# Burst Grid Android handoff

**Live 1.0 (1)** · Built and signed from `6fb7467` (tag `v1.0.0-1`) and published to Google Play closed testing (Alpha). It shows the bundled privacy policy. `main` has a newer Privacy button that opens the [hosted policy](https://santooms.github.io/burst-grid-privacy/privacy.html), which ships in the next upload. Device acceptance is still pending.

## Work from light to hard

| Effort | Completed | Next check |
| --- | --- | --- |
| Light | Publisher, ID, contact, target ages, pricing, asset permissions and [listing draft](PLAY_STORE.md#draft-listing) recorded. | Done: the Play Console account is active and the [privacy policy](https://santooms.github.io/burst-grid-privacy/privacy.html) is published. |
| Medium | Capacitor shell, staged assets, Android launcher, lifecycle handling, Back navigation and in-app privacy screen built. | Install the APK and run [device checks](#device-checks) 1 and 2. |
| Hard | Native PNG sharing, file picker, release signing and bundle validation implemented. | Test sharing and upgrades, resolve [verification failures](HANDOFF.md#release-checks), complete independent review and follow applicable Play tracks. |

## Decision record

- **Publisher** · santoo dev, mikhaelsanto@gmail.com. The owner approved free distribution in all available countries for ages 6 and up. See [Play Store preparation](PLAY_STORE.md) for age bands and review requirements.
- **Identity** · Release ID `com.santoodev.burstgrid` and debug ID `com.santoodev.burstgrid.debug`. The two installations have separate saves. A browser session also has its own storage.
- **Toolchain** · Node 22, Capacitor core, CLI and Android 8.3.10, App plugin 8.1.2, JDK 21, Gradle 8.14.3, minimum API 24 and target/compile API 36. See [package.json](package.json), [Gradle settings](android/variables.gradle) and [app build](android/app/build.gradle).

## Implementation contract

### Local build

Run from the repository root. On the original Windows workstation, select the isolated toolchain in the current PowerShell session.

```powershell
$tools = Join-Path $env:LOCALAPPDATA 'BurstGridBuild'
$env:JAVA_HOME = Join-Path $tools 'jdk'
$env:ANDROID_HOME = Join-Path $tools 'sdk'
$env:ANDROID_SDK_ROOT = $env:ANDROID_HOME
$env:Path = "$tools\node_modules\node\bin;$env:JAVA_HOME\bin;$env:Path"
node --version
node mobile/stage.mjs
node node_modules/@capacitor/cli/bin/capacitor sync android
Push-Location android
try { .\gradlew.bat assembleDebug } finally { Pop-Location }
```

On a fresh checkout, use Node 22 and run `npm ci` before staging. With Node 22 active for npm, `npm run android:sync` performs both staging and sync. The Android directory already exists. Run sync again after web changes. Stop if staging or sync fails.

[stage.mjs](mobile/stage.mjs) recreates `www/` from the shared entry and an explicit asset list. It embeds both intro videos, the manifest and icons. The app applies the saved tuning defaults and omits the browser worker and F2 panel. Exclude source footage, tests and credentials. Windows uses [separate staging](desktop/stage.mjs).

### Native behavior

[platform.js](mobile/platform.js) connects pause, resume, Back, privacy and sharing to the game. [MainActivity](android/app/src/main/java/com/santoodev/burstgrid/MainActivity.java) handles display insets. The [manifest](android/app/src/main/AndroidManifest.xml) disables backup and scopes PNG receiver discovery.

[ScorePoster](android/app/src/main/java/com/santoodev/burstgrid/ScorePoster.java) shares a cached PNG through a FileProvider with temporary read access. Without a compatible receiver the player can preview the image and save it using the system file picker. Chooser dismissal preserves results. Cached PNGs older than one day are removed on plugin load. Check the [privacy text](mobile/privacy.html) whenever this behavior changes.

## Device checks

Record build ID, phone, Android version, WebView version, observed result and reproduction steps. Begin with a cold launch and one move in each mode.

1. Install on a real device and launch in airplane mode. Play and skip the intro. Open Endless, place a piece, rotate mid-drag and resume after backgrounding. Confirm one committed move and no duplicate sound.
2. Open the map, scroll past locked stages, tap a lock, play a level and resume it. Verify full, half, off and master mute. Confirm no debug controls in a release build.
3. For the native integration, share a finished run with a lower score than Best. Inspect the recipient preview, cancel, then exercise the unavailable path. Confirm the latest score and exact final board. Use a local test target without sending anything externally.
4. For the release candidate, update an earlier same-ID, same-signature install in place. Check both runs, best, passes and sound preferences. Document any loss before proceeding.

## Release handover

The local handover folder is `android/app/build/outputs/BurstGrid-1.0/`. It contains these copies, the listing folder and `RELEASE.txt`. A clean build can remove it. A normal rebuild writes to `android/app/build/outputs/apk/debug/` and `android/app/build/outputs/bundle/release/` without refreshing those copies.

| File | SHA-256 at 6fb7467 |
| --- | --- |
| `BurstGrid-test.apk` | `F410B34F246F862097E77D455F9ABE8512BA60885F312BC580CE4D8A0E1235B6` |
| `BurstGrid-1.0.aab` | `F9DD43B40ACBEED3A9A4881FAF186BEA8DA0511BF8BFA80E80D2B318394D0310` |

The owner’s upload key is outside Git under `%LOCALAPPDATA%\BurstGridSigning`. Protect the keystore and its password with separate recoverable backups. The Windows-protected password file depends on the original account. Never print or commit private signing material.

For a signed build, supply `BURST_KEYSTORE` and `BURST_PASSWORD` to Gradle from secure storage for that process only. Run `.\gradlew.bat bundleRelease` from `android/`. Without both variables the output can be unsigned. Verify with jarsigner and bundletool and compare the upload certificate SHA-256 with `6D06A5D6EF3B4497409DA2B78255A7BED0423276483A5E6B00060FE813E89B1F`. Record fresh checksums, source revision and device evidence for every new build. Increase the version code before another Play upload, then tag the source commit as described in [Git, versions and releases](AGENTS.md#git-versions-and-releases). Halt a faulty rollout and ship a corrected build preserving existing saves.
