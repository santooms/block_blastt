# Burst Grid acceptance checklist

[The specification](../SPEC.md) covers browser v27.2, Android and Windows. The last full verification applies to v17 at `4e93a02`. See the [handoff](../HANDOFF.md) for outstanding checks.

## Focused checks

Use [workflow selection](../AGENTS.md#choose-the-workflow-by-scope) first. For routine feedback, select only the affected checks below. For example, use tests/impact.test.js and tests/mix.test.js for a clear sound adjustment. The full evidence list and phone release checklist apply only to full pipeline work.

## Product checks

| Criteria | What to exercise |
| --- | --- |
| AC1–AC6 | Empty start, partial and fresh trays, blocked pieces, one remaining legal fit, off-board and interrupted drags, crossing clears, exact awards, no moves and restart cancellation. Exclude single cells from new deals. Preserve legacy saved trays. Verify the last reachable row with touch. |
| AC7–AC9, AC21–AC24 | Compare idle and active menu, buttons, map, tray, board edge, previews and results. Check a single clear, simultaneous clears, consecutive clears through ×6, reset and rapid input. Watch the rolling score, out-of-moves banner, tally, slam and record crown. Check ties, mute, reduced motion and cleanup. |
| AC10–AC11, AC19–AC20 | Check hidden prompt, automatic 3 s and 10 s clips, no play icon or partial menu, one skip per activation, rapid taps, pause/resume, final 1.5 s fade and direct Home on either failure or 5 s foreground stall. Check immediate Home music on Android and after web skips, first interaction after untouched web playback, saved half/off, master mute and no duplicate loops. Verify Home bypasses the movie. Reload an unfinished game and a finished loss. Dismiss the latter via Home and re-enter Endless. Check best and sound retention, malformed saves, unavailable storage, hide and resume, and an offline reload from a subpath with the current shell. |
| AC12 | Keep both stats on screen. With final 57 and best 266 both posters must challenge 57 and omit 266. Inspect the actual PNGs for seams, clipping, large numbers and final board fidelity. Exercise native sharing, cancellation, the unsupported sharing poster and explicit Save image without sending anything externally. |
| AC13–AC15 | Check new layout 3 pairs for levels 1–5 and replay unmarked and layout 2 saves. Test solutions and replay for every stage, target precedence, retained passes and independent saves. Verify no map tabs, touch scrolling, mouse inertia, stable unlocked hover and focus bursts, locked tap feedback and silent scrolling, level victory, failure and final campaign celebration. |
| AC16–AC18 | Check 360×640, 390×844, 844×390 and 1366×768, including 1× and 3× density, safe areas, rotation during drag, keyboard access, deterministic Node replay and unavailable device services. Distinguish emulation from physical-device testing. |
| AC40–AC41 | Check all five responsive gameplay shell classes (tall phone, compact phone, tablet/desktop, square, short landscape) across Endless, Levels and Burst Match (`8×8`), including inner-content banner clipping guards (`art/burst-match.webp` and `art/burst-grid.png`). Check unified top-right `...` dropdown across every viewport (no wide-screen fork), chevron-free Endless/Levels labels, stationary `.menu-scene` with seamless feathered `art/burst-match-top.webp` swap, edge arrow + swipe + keyboard switching (no tap misfire or playtest slider hijack), Android Back side-flip and zero `../` imports inside `src/match3/`. |
| AC42 | Check Burst Match Relay + Prism Bloom hourglass animation (`3→+1`, `4→+2`, `5→+3` scaling, bigger `+`, divider clearance at 360px, red→green→yellow and yellow→green→white transitions, numeric red `0` with no `"Resolving…"`), playable Burst Match Endless (`burst-match.v1` isolation, 5-viewport Score/Best/Moves containment, Game Over + Peek + `art/poster-match3.webp` Share Score PNG), and 50-level campaign (`burst-match.levels.v1` isolation, 50 islands with golden Boss crowns on 10/20/30/40/50, instant constructive 3-Color Fiesta deals, Resume, Next, Map, non-revoking passes, Level 50 `CAMPAIGN COMPLETE!`, `sw.js` `v28-qol23`). |

## Full pipeline evidence

Follow [AGENTS.md](../AGENTS.md). With the configured placeholder model commands, use the local workflow.

1. At S1, define shared contracts and non-overlapping assignments. At S2, audit the independent tests and run `node scripts/verify.mjs red` for feature work. Confirm failures arise from missing behavior. Commit S2 and freeze protected paths.
2. Verify each isolated builder with `node scripts/verify.mjs task --base FULL_S2_SHA --allow "FILE_LIST" --test-cmd "SCOPED_COMMAND"`. Use its comma-separated allowed files and assigned test command. Merge the verified work into a clean candidate.
3. Run `node scripts/orchestrate.mjs --local FULL_S2_SHA` there. Check `verification.json` and the evidence directory. The [pipeline configuration](../pipeline.config.json) requires `download.png`, `hover.png`, `audio.json`, `mix.json`, `phone-poster.png`, `menu-360.png`, `score345-360.png`, `pressed-endless.png` and `pressed-levels.png`. Inspect the large-number export, desktop and touch captures, landscape layouts and active preview too. If a screenshot caught a transition, check the settled screen separately. Compare real audio peaks, low-end energy, debris tails and muted output.
4. A fresh reviewer inspects the exact commit, diff, spec, verification report and rendered evidence. Save the review JSON outside the checkout. Cite concrete defects and affected criteria. On retry, verify the revised commit and review the fixes and any new regressions.
5. From the clean S2 checkout run `node scripts/orchestrate.mjs --promote EVIDENCE_DIRECTORY REVIEW_JSON_PATH` only after independent approval of the verified SHA. Confirm the S3 tag and present the build for Human Checkpoint 2.

## Phone release cycle

The v17 release passed 82 tests. Record actual counts for each future candidate. Browser checks entering through index.html must account for the launch video before searching for menu controls.

- Compare the 320×568, 360×646, 390×844, 412×915, 430×932, 768×1024 and landscape captures. Check the speaker, 2:3 menu art, pressed labels, square grid and unobstructed digits in 345. Check long scores and rotation.
- Exercise fast taps and held presses on both modes, sound, Home, stage selection, tray pickup, restart, cancel, replay and sharing. Look for one activation, immediate feedback and no stale overlay. Scrolling must not start a level. Repeat with reduced motion.
- Verify the six AC34 openings, the AC35 early families, 599/600 diagonal threshold and 1,249/1,250 change in fit assistance. Check both slopes and lengths. On an open board without a possible clear expect no diagonal. Check a clearable gap, a diagonal-only rescue and an isolated hole where no shape fits. Limit diagonals to one per new tray. Preserve partial trays.
- Compare identical game states through desktop download, mobile sharing and explicit poster saving. Verify the same latest-only 1024×1536 poster. Check both a supported file-sharing path and the private HTTP fallback.
- Inspect the offline audio renders. The current mix test requires menu RMS above 0.105, strongest 20 ms RMS of at least 0.05 per cue, at most 4× variation across cues, peaks below 1 including transitions and silent mute. Preserve the impact test for multi-line bass and debris. Device speakers still need a listening check.

- Check all four menu edges at rest and on hover. Confirm independent mode labels, 107.5% default scenery scale, looping transparent title and static fallback. Check one-tap Share Score and cancellation without download.
- Check AC25–28 on mobile. Confirm that the blocking move freezes at once and shows Out of moves 2.5 seconds later for 1.1 seconds (AC32) and that a legacy pending save opens results. Use the eye on Game over and level results to see the final board and tray, then tap it again to return. Try fast, slightly off drops (AC30) and the lifted touch piece on row eight (AC31). Check interruptible board fill, placement splatter, Good! on the first single, Great! on doubles and streaks 2–4, then Amazing! from 5. Compare single-line impact through ×6 with simultaneous clears. Check mute, music only on Home and map, and reduced motion.
- Check the menu on tall phones (for example 360×800, 390×844 and 440×956). The painting must reach every edge with no blurred band (AC20, AC38). Hover and press map islands: the ring and confetti play with no box (AC38). On the web build, load twice, publish a new sw.js cache name and reload. New update available must appear centred, Later must dismiss it and Update must reload (AC37).

## Browser v27.2 integration

Verify fivefold scoring, 600 and 1,250 boundaries, helpful refills, all 50 solutions, legacy saves, 15 to 16 and final completion. Capture continuous menu hover, half volume, island feedback and debug previews. Confirm saved state is unchanged by preview. See the [current assignments](tasks.json) and [open verification findings](../HANDOFF.md#release-checks).

## Android work by scope

- **Light** · Review the [handoff](../HANDOFF.md), source snapshot, toolchain, ID, asset permissions and [listing draft](../PLAY_STORE.md). Documentation changes need diff, link and consistency checks only.
- **Medium** · For the first APK, record offline launch, both modes, Back, rotation, mute and resume on a phone. Reuse the [device checklist](../ANDROID.md#device-checks).
- **Hard** · Verify native file sharing and cancellation, same-signature upgrade, debug exclusion and the signed bundle against [AND1–AND6](../SPEC.md#android-release). Follow the full pipeline for a release. Record Play testing and owner sign-off separately from technical verification.

## Windows preview

- **WIN1** · Launch the standalone EXE with the preview server closed. Check intro playback and skip, both modes, score PNG export, resizing, audio and save continuity after reopening.
- **WIN2** · Run `npm.cmd run windows:dev`. Confirm loopback loading, F2 controls and live reload after edits to shared code and assets.
- **WIN3** · Run `node --test tests/windows.test.js` for staging and configuration changes. Verify the installed app under a normal Windows account. Check offline startup with WebView2 present and confirm development controls are absent.
- **WIN4** · Verify upgrade behavior and retained progress with the same app identity. Follow [Windows instructions](../WINDOWS.md) and record installer testing separately from standalone EXE testing. Require candidate verification and fresh review before S3.
