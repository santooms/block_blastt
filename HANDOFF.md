# Burst Grid handoff

**Next step** · Test the [Android APK](ANDROID.md#device-checks) on a phone and resolve the two browser checks below. The Windows preview is usable locally. Google Play submission and public distribution remain pending.

## Current builds

| Platform | Source | How to run |
| --- | --- | --- |
| Browser v27.2 | Shared entry in [browser.js](src/browser.js) | Run `npm start` and open [localhost](http://127.0.0.1:4173/). Append `?debug` for live tuning. |
| Android 1.0 (1) | `7f2852f` | See [Android handover](ANDROID.md#release-handover) for the debug APK and signed AAB. |
| Windows 1.0.0 | `7dad164` | Run `npm.cmd run windows:dev` for live reload or use the [Windows EXE and installer](WINDOWS.md#play). |

These hashes identify the source that produced the binaries. Generated outputs stay outside Git and may disappear after a clean build. Rebuild each packaged target after changing the shared game. Browser storage, development profiles and installed app data are separate.

## Release checks

- **Browser** · The Windows candidate run passed 134 checks and failed the same two cases seen before Windows packaging. [feedback.test.js](tests/feedback.test.js) reports low color variation along the menu’s top edge at 360×646. [playtest.test.js](tests/playtest.test.js) expects the maximum score width to be 1.8 times its opening width. Check that expectation against the supplied 108% starting scale before changing layout or tests. Preserve the supplied defaults and investigate both failures independently.
- **Android** · The bundle signature and structure were checked. Native sharing now checks for a receiving app before opening the chooser. The rebuilt candidate still needs a real phone, an upgrade check and fresh review. See [Play Store status](PLAY_STORE.md) for account and privacy work.
- **Windows** · The live window, packaging and standalone navigation were checked. The installer is unsigned and has not been run. Independent review withheld S3 approval. The last verified S3 is v17 at `6c0f5fc`.
- **Workflow** · Follow [AGENTS.md](AGENTS.md), [SPEC.md](SPEC.md) and the [acceptance checklist](.agents/acceptance.md). Keep routine checks focused. Use the full release workflow for promotion. Never commit signing material or credentials.

## What to preserve

| Area | Contract |
| --- | --- |
| Gameplay | Keep both modes untimed and ad-free. A three-cell double at streak two awards 415. Refill thresholds are 600 and 1,250. Preserve diagonal eligibility and the final on-board attempt before loss. |
| Campaign | Keep the first 15 levels, old layout replays and pending losses. Extend old saves to 50 flags. Level 15 unlocks 16. Only level 50 completes the campaign. |
| Presentation | One stationary menu illustration, independent glowing outlines, zooming labels, animated logo and static fallback. Preserve [current tuning](src/tuning.js), including the safe-area correction in [playtest.js](src/playtest.js). |
| Sound | Music cycles full, half and off on Home and the map. Master mute covers music and effects. The opening sequence has separate audio. A locked tap gives rejection feedback. Scrolling stays silent. |
| Score image | Share only the latest Endless score and final board. Never include Best. Cancel without saving. Keep the desktop download and the phone poster fallback. Android uses a native chooser and file picker. Confirm both on a phone. |

## Run the browser preview

Run `npm start` for [desktop](http://127.0.0.1:4173/) or [playtest](http://127.0.0.1:4173/?debug). For the same-subnet phone preview, confirm the private address with `ipconfig` and run `npm start -- YOUR_PRIVATE_IPV4`. The PC must stay on. HTTP may lack native sharing and service workers. Local storage is specific to each origin.
