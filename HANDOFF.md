# Burst Grid handoff

**Live** · Android 1.0 (1) is published to Google Play closed testing (Alpha) from tag `v1.0.0-1`. Production access requires 12 or more testers opted in continuously for 14 days. See [Play Store status](PLAY_STORE.md).

**Next step** · Run real-device Android verification (Privacy link, Android Back side-flip, phone heat check, update popup, Burst Match Endless/Levels + Share Score) and prepare the `v1.2.0` Play upload (`store/google-play/release-notes-en-US.txt` is drafted and ready). `main` now ships AC40 (unified responsive shell), AC41 (**BURST MATCH** Home menu + Starlane), and AC42 (**Burst Match** Relay + Prism Bloom hourglasses with `N − 2` scaling, playable Endless mode with `art/poster-match3.webp`, and 50 progressive levels across 5 chapters with Boss crowns and isolated saves; `sw.js` `v28-qol23`). The Windows preview is usable locally and has not been distributed.

## Current builds

| Platform | Source | How to run |
| --- | --- | --- |
| Browser v28 | Shared entry in [browser.js](src/browser.js) | Run `npm start` and open [localhost](http://127.0.0.1:4173/). Append `?debug` for live tuning. |
| Android 1.0 (1), live | `6fb7467`, tag `v1.0.0-1` | Install from the Play closed test, or see [Android handover](ANDROID.md#release-handover) for the debug APK and signed AAB. |
| Windows 1.0.0 | `d0b2760` | Run `npm.cmd run windows:dev` for live reload or use the [Windows EXE and installer](WINDOWS.md#play). |

These hashes identify the source that produced the binaries. History was rewritten on 2026-12-18, so older notes may cite pre-rewrite hashes that no longer exist. See [Git, versions and releases](AGENTS.md#git-versions-and-releases). Generated outputs stay outside Git and may disappear after a clean build. Rebuild each packaged target after changing the shared game. Browser storage, development profiles and installed app data are separate.

## Release checks

- **Browser** · v28 passed all 219 checks and a fresh independent review, and is tagged `S3-verified-1797731337327` at `95f5a86` (local tag). The later update popup (AC37) passed 222 checks and a patch check, but has no S3 review and still needs the owner's own test. The old menu-edge failure was a real gap on tall phones and is fixed by the taller painting.
- **Performance** · `main` fixes the results screen freezing after share, save or app switch. It lightens clear and combo effects and replaces idle repainting loops with transform and opacity motion. Map and play decorations run once and then rest. Weak devices get static decoration. The animated logo is 6 fps at about 1 MB. On a 4× throttled phone trace, idle CPU on the map, Endless, Levels and Home fell from 59–98% to about 1%. Dialog titles, Home mist, stars and flares, weak-device dialogs and intros, and Burst Match disc pre-decoding are landed in `v28-qol24`. Verify thermals on a real phone during the Android `v1.2.0` device check.
- **Android** · The bundle signature and structure were checked. Native sharing now checks for a receiving app before opening the chooser. 1.0 (1) is in closed testing. Physical-phone checks, the next build's upgrade check and fresh review are still open. See [Play Store status](PLAY_STORE.md).
- **Windows** · The live window, packaging and standalone navigation were checked. The installer is unsigned and has not been run. Independent review withheld S3 approval. The last verified S3 is v17 at `4e93a02`.
- **Workflow** · Follow [AGENTS.md](AGENTS.md), [SPEC.md](SPEC.md) and the [acceptance checklist](.agents/acceptance.md). Keep routine checks focused. Use the full release workflow for promotion. Never commit signing material or credentials.

## What to preserve

| Area | Contract |
| --- | --- |
| Gameplay | Keep both modes untimed and ad-free. A three-cell double at streak two awards 415. Refill thresholds are 600 and 1,250. Preserve diagonal eligibility. The move that leaves no playable piece ends the run at once, then waits 2.5 s before Out of moves (AC32). |
| Campaign | Levels 1–15 use layout 4 (AC36). Old saves replay on the layout they were played on. Legacy pending losses load as finished. Extend old saves to 50 flags. Level 15 unlocks 16. Only level 50 completes the campaign. |
| Presentation | One stationary menu illustration, independent glowing outlines, zooming labels, animated logo and static fallback. Preserve [current tuning](src/tuning.js), including the safe-area correction in [playtest.js](src/playtest.js). |
| Sound | Music cycles full, half and off on Home and the map. Master mute covers music and effects. The opening sequence has separate audio. A locked tap gives rejection feedback. Scrolling stays silent. |
| Score image | Share only the latest Endless score and final board. Never include Best. Cancel without saving. Keep the desktop download and the phone poster fallback. Android uses a native chooser and file picker. Confirm both on a phone. |

## v28 update (2026-12-20)

Drop assist and a lifted grab (AC30–31), immediate out of moves with a 2.5 s pause and a Peek eye on every result (AC32), +6 dB mix (AC33), varied Endless openings and early pieces (AC34–35), layout 4 for levels 1–15 and the large corner shape (AC36), and an ignorable update popup on the web build (AC37). The menu painting is extended to fill tall phones, all large art ships as WebP (about 10 MB to 1.3 MB) and the unused menu.png and map.png are gone. Map islands no longer paint a white box on hover.

## Leftovers and open decisions

- **Release & device checks still open:**
  - Real-device Android checks (Privacy link, Android Back flipping Burst Match → Burst Grid → exit, Burst Match Share Score native chooser, phone heat check, `v1.2.0` Play release prep + formal S3 release sign-off before tagging).
- **Update popup** · Not yet seen by the owner. Load the game twice so the new build is installed, publish a test cache name in sw.js, then reload. The prompt must appear, Later must dismiss it, and the next launch must use the new version. Automation can't intercept the service-worker update, so this path was checked by hand only.
- **False Out of moves** · The owner saw a loss with a box or zigzag apparently still fitting. Two Endless boards and the Level 3 board were reconstructed from screenshots, and the engine judged them correctly on both v28 and the previous build. Next time, use the Peek eye and screenshot the board and tray before Play Again.
- **Orca browser** · Orca's built-in browser kept showing the old island box. That's stale storage there. Real browsers show the fix.
- **Ratchets** · Skipped until the owner picks a baseline. Recommended: total shell asset size and test count. Not frame rate.
- **Performance verification** · The dialog titles, Home mist, stars and flares, weak-device dialogs and intros, and Burst Match disc pre-decoding are landed in `v28-qol24`. Real-phone thermal verification remains part of the Android `v1.2.0` device check.
- **Mouse drag** · Desktop drags keep the piece under the cursor and add no finger gap. This is by design (AC31), and the owner was told why.

## AC42 Burst Match Expansion update (2026-12-21)

- **Hourglass Relay + Prism Bloom (`f1c2f35`, `d4b7c1d`):** Pink hourglasses arc to the left of Moves, pinch into a white `+` spark, slide a mint-green `+N` (with enlarged `+`) beside the counter, and tick the new count up in glowing mint green with a 4-point star glint before easing to its resting color (`7+` white, `4–6` yellow, `0–3` red). Zero moves displays numeric red `0` (removed `"Resolving…"`).
- **Burst Match Endless Mode (`dd15774`, `d4b7c1d`):** Replaced the Home `"Coming soon"` pill with playable Moves Survival Endless (20 moves, hourglass sustain, Score + gold-crowned Best HUD, isolated `burst-match.v1` auto-save/resume, Game Over count-up + Peek + Play Again + dedicated arched colorful-crystal `art/poster-match3.webp` Share Score PNG staged for web/Android/Windows).
- **50 Progressive Levels & Scaling Hourglass Rule (`0c2154e`):** Added scaling hourglass refunds (`N − 2`: `3→+1`, `4→+2`, `5→+3`) across both Endless and Levels, expanded `src/match3/levels.js` to 50 calibrated Proposal 2A levels across 5 chapters (Classic, 3-Color Fiesta with instant constructive dealing, Dominant Gem, Hourglass Rush, Precision Sprint), upgraded `map('match3')` to 50 crystal islands with golden Boss crowns on Levels 10/20/30/40/50, added isolated `burst-match.levels.v1` saves with mid-level Resume, enabled Next (1–49), Map on results, and `CAMPAIGN COMPLETE!` (`data-outcome="complete"`) on Level 50 (`sw.js` `v28-qol23`).

## AC40 & AC41 update (2026-12-21)

- **AC40 Unified Responsive Shell & Match-3 8×8 (`d4534d0`):** Unified capability-driven gameplay layout (`src/shell.js`) across tall phones, compact phones, tablets/desktop, square screens, and short landscape phones, with 8×8 Match-3 board parity and dead legacy `.play` CSS removed (`c0428e8`).
- **Unified Home `...` Dropdown (`69b800a`):** Removed the wide-screen `@container (min-aspect-ratio:1.6)` control fork so every viewport uses the single top-right `...` dropdown (rule recorded in project memory).
- **AC41 Burst Match Home Menu & Level Island Map (`c2e3503`):**
  - Integrated **BURST MATCH** directly into Home with `>` removed from `art/endless.png` and `art/levels.png`, a mid-edge switch arrow (`>` / `<`, hugging the painting edge on wide screens), horizontal swipe with capture-phase tap protection, and Left/Right keyboard switching.
  - Kept `.menu-scene` and the lower crystal island stationary while crossfading only a lightweight feathered ornate 7-medallion Starlane top strip (`art/burst-match-top.webp`, `72 KB`), cool cyan-gold `art/burst-match.webp` logo (`48.5 KB`), and matching 7-medallion SVG hover outline.
  - Added `src/match3/levels.js` (zero imports from Burst Grid) and `map('match3')` showing 5 crystal islands (Level 1 unlocked launching Match-3 Level 1; Levels 2–5 locked). Burst Match Endless shows a brief `Coming soon` pill with lock feedback.
  - Kept the 4th top-right `...` slot as a muted `Coming soon` placeholder (`disabled`).
  - Updated the AC40 in-game Match-3 banner to render the real `art/burst-match.webp` logo and added a permanent inner-content clipping guard in `tests/screen.test.js`.
  - Updated Android Back (`mobile/platform.js`) to flip Burst Match Home → Burst Grid before exiting; bumped `sw.js` to `v28-qol19` and restarted live preview servers (`127.0.0.1:4173`, `192.168.18.7:4175`).

## Match-3 touch and HUD update (2026-12-20)

Owner-approved after a phone test and merged to `main` at `2641020` (not pushed).

- **Quick flick** · A release within 230 ms, at least 18 px and under 1.5 cells along one axis swaps with the next cell in that direction only. Invalid swaps snap back with `returnPiece()`. A flick off the board edge does nothing. Longer releases use the strict corridor (M3-02).
- **Lift-off forgiveness** · A release within 0.3 cell of the last valid preview commits it.
- **Praise** · The labels sit at 12% of the frame height, near the top of the board. The board is 96cqw wide, which leaves a side margin.
- **Moves HUD** · The bar, a gold divider and a small "Moves" label over a large number, with no inner box. The number is white at 7 or more, yellow at 6–4 and red at 3–0. There is no glow, outline or pulse (M3-12, M3-13).
- **Rejected, do not build** · Rail lock, parallel off-axis sliding, tap-to-select and multi-cell flick search.
- **Next** · The praise voice clips `good.wav`, `great.wav` and `amazing.wav` are in `.work/praise-voices/` for experiments. They are not wired in yet.

## Who does what

| Role | Agent and model | Job |
| --- | --- | --- |
| Coordinator | Claude Opus 5.5 | Writes specs, reviews every diff, commits and reports. |
| Aligner and diagnostician | Astra · GPT-6.3 Astra (Codex), medium | Aligns on owner intent, diagnoses bugs and makes images. |
| Executor, first choice | Sonny · Antigravity Claude Sonnet 5.5, medium (Antigravity's own Claude, separate from the subagents below) | Implements exact, closed specs. |
| Executor, fallback or parallel | Donny · DeepSeek V4.1 Flash (OpenCode) | Takes over when Sonny hits a limit, or runs in parallel. |
| `explorer` subagent | Claude Code Haiku (Read, Grep, Glob) | Searches the code and returns a summary under 200 words. |
| `fixer` subagent | Claude Code Sonnet (Read, Edit, Bash) | Makes the smallest patch for one stated issue. |
| `checker` subagent | Claude Code Sonnet (Read, Bash) | Reviews every patch against its callers before the coordinator does. |
| Release reviewer | Fresh Claude Code Sonnet session | Gives the independent S3 approval of an exact commit. |

No agent checks its own patch.

## Run the browser preview

Run `npm start` for [desktop](http://127.0.0.1:4173/) or [playtest](http://127.0.0.1:4173/?debug). For the same-subnet phone preview, confirm the private address with `ipconfig` and run `npm start -- YOUR_PRIVATE_IPV4`. The PC must stay on. HTTP may lack native sharing and service workers. Local storage is specific to each origin.
