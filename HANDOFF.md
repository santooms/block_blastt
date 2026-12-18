# Burst Grid handoff

**Next job** · Prepare the Android port from the browser preview. Start with [light work and owner decisions](ANDROID.md#work-from-light-to-hard). The first milestone is an offline APK on a real phone. The [Play Store worksheet](PLAY_STORE.md) can be prepared in parallel.

## Starting point

- Browser preview v27.2 has 50 levels, fivefold scoring and prioritized refills. Commit `6a60fbd` includes tuning, mobile poster fallback and locked-island feedback. Use the subsequent launch update for both videos, app icons and [listing assets](PLAY_STORE.md#draft-listing).
- Inspect `git status --short` and the diff before creating a build branch. Preserve local edits, including the updated tests. Exclude unrelated source media such as `art/video/title logo animation.mp4` from staging. Use the [runtime inventory](ANDROID.md#local-build).
- The last independent S3 sign-off covers v17 at `6c0f5fc` only. Focused checks later covered 50 solutions, save migration, preview isolation, menu and sound interactions, PNG fallback and mute. No full sign-off for v27.2, physical Android acceptance, signed AAB or Play upload is recorded here.
- [SPEC.md](SPEC.md) separates existing browser behavior from the proposed Android scope. Browser approval does not cover the port. Use [AGENTS.md](AGENTS.md) to select the workflow and [acceptance.md](.agents/acceptance.md) for evidence. Keep routine checks focused.

## What to preserve

| Area | Contract |
| --- | --- |
| Gameplay | Keep both modes untimed and ad-free. A three-cell double at streak two awards 415. Refill thresholds are 600 and 1,250. Preserve diagonal eligibility and the final on-board attempt before loss. |
| Campaign | Keep the first 15 levels, old layout replays and pending losses. Extend old saves to 50 flags. Level 15 unlocks 16. Only level 50 completes the campaign. |
| Presentation | One stationary menu illustration, independent glowing outlines, zooming labels, animated logo and static fallback. Preserve [current tuning](src/tuning.js), including the safe-area correction in [playtest.js](src/playtest.js). |
| Sound | Music cycles full, half and off on Home and the map. Master mute covers music and effects. The opening sequence has separate audio. A locked tap gives rejection feedback. Scrolling stays silent. |
| Score image | Share only the latest Endless score and final board. Never include Best. Cancel without saving. Keep the desktop download and the phone poster fallback. Android native sharing remains proposed. |

## Run the browser preview

Run `npm start` for [desktop](http://127.0.0.1:4173/) or [playtest](http://127.0.0.1:4173/?debug). For the same-subnet phone preview, confirm the private address with `ipconfig` and run `npm start -- YOUR_PRIVATE_IPV4`. The last address was [192.168.18.7](http://192.168.18.7:4173/). The PC must stay on. HTTP may lack native sharing and service workers. Local storage is specific to each origin.

## Next handover

Record the selected source snapshot, decisions, completed workload step, evidence and open blockers. Keep the first APK trial separate from store readiness. Use the [device checklist](ANDROID.md#device-checks) and [release record](ANDROID.md#release-handover). Never include signing secrets.
