# Burst Grid Android handoff

**Android release approved for development.** The local Capacitor project targets API 36. Play submission remains pending. The first useful deliverable is an installable APK that opens offline with the PC switched off. Store submission is a later decision.

## Work from light to hard

Effort is relative for one developer familiar with this repository. Account verification, tester recruitment and Google review are separate calendar dependencies. Start those preparations early.

| Order | Effort | Owner and work | Ready to hand over when |
| --- | --- | --- | --- |
| 1 | Light | Owner and developer select the source snapshot, publisher, permanent application ID, support address and intended audience. | The [decision record](#decision-record) identifies the build and unresolved choices. |
| 2 | Light | Developer checks tool versions, runtime files and asset permissions. Owner checks Play Console eligibility and gathers original branding. | A toolchain and file inventory exists. Record any rights or account gaps before distribution. |
| 3 | Medium | Developer stages the web game and adds a local Capacitor Android shell. | A debug APK installs and launches both modes offline from a cold start. No PC, URL or development server is required. |
| 4 | Medium | Developer separates production settings from debug tools, adapts Back, system insets, lifecycle and audio. | The [device checks](#device-checks) pass for launch, play, interruption and resume. |
| 5 | Hard | Developer implements native PNG sharing, tests upgrades and verifies data handling. | A receiving app can open the correct image. Canceling and upgrading preserve progress. |
| 6 | Hard | Owner and release engineer sign the bundle, check declarations and run the applicable Play tracks. | The owner has the signed AAB, verification record and tester feedback. Publish only after explicit approval. |

**Stop after step 3 for a first phone trial.** Steps 4–6 are needed to finish the proposed release. Draft the [store listing](PLAY_STORE.md) alongside steps 1–3 and capture screenshots once the UI is stable.

### Planning estimates

These are rough hands-on estimates for one developer with a working Windows setup and a phone available. Re-estimate after the first install. Hardware issues, new artwork, policy changes and external waiting time are excluded.

| Work | Effort | Dependency |
| --- | --- | --- |
| Steps 1–2 · Scope and inventory | 1–3 hours | Access to the current working tree and publisher decisions |
| Step 3 · First offline APK | 3–6 hours | Approved scope, application ID and compatible build tools |
| Step 4 · Android controls and lifecycle | 4–8 hours | A working device build |
| Step 5 · Sharing and upgrades | 1–2 days | A receiving app and two builds using the same ID and signing key |
| Step 6 · Signing and Play setup | 4–8 hours | Owner access, final assets, policy answers and tested release candidate |

Budget roughly **4–9 hours to the first APK** if setup goes smoothly. Track the [closed testing period](PLAY_STORE.md#light-work-to-start-early) separately. For an initial trial, defer release signing, store uploads and native sharing. Keep the existing poster fallback available.

## Decision record

| Item | Current state or proposed default |
| --- | --- |
| Source | Browser v27.2. Use the launch media update after `6a60fbd`. Review and preserve the working tree before branching. Record the exact implementation base SHA. |
| App identity | Burst Grid by santoo dev. Approved ID com.santoodev.burstgrid. Support contact mikhaelsanto@gmail.com. Play account type unverified. Use a separate debug ID suffix for side-by-side installs. |
| Architecture | Proposed Capacitor wrapper with local assets. Keep the existing browser entry, game engine and saves working. No hosted game, login, analytics, advertising or billing in scope. |
| Versions | Record the chosen Capacitor major, compatible plugins, Node, JDK, Gradle wrapper, Android SDK, minimum supported Android version, version name and increasing version code. Browser cache suffix and Android version code are independent. |
| Signing | Owner authorized a new Windows-protected local upload key outside Git. Owner must back up both key and password. Record only a certificate fingerprint and custodian in the release record. |
| Progress | Android has its own local data. Browser or LAN progress does not transfer automatically. Cross-device sync and import are outside this proposal. |

## Implementation contract

Follow [AGENTS.md](AGENTS.md) for the actual scope. For the Android release, the owner approved the [Android criteria](SPEC.md#proposed-android-release). Plan fresh assignments and independent checks for that release. Existing v27 tasks and evidence describe the browser preview.

### Local build

- Verify the machine again. Earlier inspection found Java, ADB and Android SDK platform 30. Android Studio was absent from the default Windows location. Check other installations before installing anything. Resolve compatible tooling using [Capacitor setup](https://capacitorjs.com/docs/getting-started) and [Google Play target requirements](https://developer.android.com/google/play/requirements/target-sdk). Plan for Android 16 API 36 or newer for phone submission and recheck at upload.
- Add a reproducible staging command that builds a dedicated `www/` directory. Set Capacitor's `webDir` to that directory. Include [index.html](index.html), [style.css](style.css), [effects.css](effects.css), the relative module graph, the images and icons listed in [sw.js](sw.js), [manifest](manifest.webmanifest), [intro](art/video/intro.mp4) and [transition](art/video/intro%20transition.mp4). Bundle both clips for Android even though the web cache omits them. Use [logo.png](art/icons/logo.png) as the launcher source and check the lettering under Android icon masks. Preserve paths and case.
- Keep tests, reference media, other MP4s, server scripts, credentials and repository metadata out of the package. Stage only imported modules. Resolve any native plugin imports during staging. Disable browser worker registration in Android and omit development server overrides in release builds.
- Keep [main.js](src/main.js) as the shared coordinator and [platform.js](src/platform.js) as the browser adapter. Select native services at startup. Move default layout application out of [playtest.js](src/playtest.js) before excluding the panel. Retain [tuning.js](src/tuning.js) and safe-area limits.
- After dependencies and configuration exist, run the staging command, then `npx cap add android` once and `npx cap sync android` after web changes. From the generated Android directory run `.\gradlew.bat assembleDebug` in PowerShell. Record the actual APK path and checksum. These commands are for future work.

### Native behavior

- Back closes the poster or cancels restart first. In play, save the committed run and return Home. On the map return Home. At Home allow normal Android exit. Preserve the existing finished-results Home behavior. Avoid duplicate Back and visibility listeners.
- On background or interruption cancel drags, save committed state and silence the intro and game. On resume restore the current view and preferences without replaying moves or cues. Verify system bars, display cutouts, rotation and reduced motion.
- Keep the app ID and local WebView origin stable between updates. Test existing storage keys from the [README](README.md#ui-contract). Never clear app data as an upgrade strategy.
- Reuse the 1024×1536 PNG produced in [main.js](src/main.js) for Endless results. Write a temporary PNG in app cache and pass the file through [Capacitor Share](https://capacitorjs.com/docs/apis/share). Give the recipient temporary read access. Share only after a tap. Do not upload the board, share a LAN link or require a download first.
- Respect the existing shared, canceled and unavailable outcomes. On dismissal return to results without saving. If sharing fails, show the poster and offer explicit saving through an Android file picker. Avoid broad storage permissions. Clean stale cache files on a later launch so the recipient can finish reading.

## Device checks

For the first APK, verify offline startup and one move in each mode. Check the rest of items 1–2 after step 4, then items 3–4 after step 5. Record build ID, phone, Android version, WebView version, outcome and any reproduction steps. The release still follows the [acceptance checklist](.agents/acceptance.md).

1. Install on a real device and launch in airplane mode. Play and skip the intro. Open Endless, place a piece, rotate mid-drag and resume after backgrounding. Confirm one committed move and no duplicate sound.
2. Open the map, scroll past locked stages, tap a lock, play a level and resume it. Verify full, half, off and master mute. Confirm no debug controls in a release build.
3. For the native integration, share a finished run with a lower score than Best. Inspect the recipient preview, cancel, then exercise the unavailable path. Confirm the latest score and exact final board. Use a local test target without sending anything externally.
4. For the release candidate, update an earlier same-ID, same-signature install in place. Check both runs, best, passes and sound preferences. Document any loss before proceeding.

## Release handover

Keep the APK for direct device trials and generate the signed release AAB for Play using [Android Studio's release workflow](https://developer.android.com/build/build-for-release). Record source SHA, app ID, version code and name, target SDK, output paths, SHA-256 hashes, signing certificate fingerprint, device evidence, known issues and track. Keep private keys and passwords outside the checkout. If a release regresses, halt rollout, preserve saves and ship a corrected build with a higher version code.
