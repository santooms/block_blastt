# Burst Grid handoff

**Live** · Android 1.0 (1) is published to Google Play closed testing (Alpha) from tag `v1.0.0-1`. Production access requires 12 or more testers opted in continuously for 14 days. See [Play Store status](PLAY_STORE.md).

**Next step** · Check the Privacy link on a phone, then resolve the two browser checks below. `main` is ahead of the live build. It adds a Privacy button that opens the hosted policy, which ships in the next Play upload (1.0.1, version code 2). The Windows preview is usable locally and has not been distributed.

## Current builds

| Platform | Source | How to run |
| --- | --- | --- |
| Browser v27.2 | Shared entry in [browser.js](src/browser.js) | Run `npm start` and open [localhost](http://127.0.0.1:4173/). Append `?debug` for live tuning. |
| Android 1.0 (1), live | `6fb7467`, tag `v1.0.0-1` | Install from the Play closed test, or see [Android handover](ANDROID.md#release-handover) for the debug APK and signed AAB. |
| Windows 1.0.0 | `d0b2760` | Run `npm.cmd run windows:dev` for live reload or use the [Windows EXE and installer](WINDOWS.md#play). |

These hashes identify the source that produced the binaries. History was rewritten on 2026-12-18, so older notes may cite pre-rewrite hashes that no longer exist. See [Git, versions and releases](AGENTS.md#git-versions-and-releases). Generated outputs stay outside Git and may disappear after a clean build. Rebuild each packaged target after changing the shared game. Browser storage, development profiles and installed app data are separate.

## Release checks

- **Browser** · The Windows candidate run passed 134 checks and failed the same two cases seen before Windows packaging. [feedback.test.js](tests/feedback.test.js) reports low color variation along the menu’s top edge at 360×646. [playtest.test.js](tests/playtest.test.js) expects the maximum score width to be 1.8 times its opening width. Check that expectation against the supplied 108% starting scale before changing layout or tests. Preserve the supplied defaults and investigate both failures independently.
- **Android** · The bundle signature and structure were checked. Native sharing now checks for a receiving app before opening the chooser. 1.0 (1) is in closed testing. Physical-phone checks, the next build's upgrade check and fresh review are still open. See [Play Store status](PLAY_STORE.md).
- **Windows** · The live window, packaging and standalone navigation were checked. The installer is unsigned and has not been run. Independent review withheld S3 approval. The last verified S3 is v17 at `4e93a02`.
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
