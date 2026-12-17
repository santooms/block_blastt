# Burst Grid acceptance checklist

[The product specification](../SPEC.md) describes the phone release verified at `6c0f5fc`. See the [handoff](../HANDOFF.md) for checkpoint status. Use the criteria below when reviewing changes. Record new approved decisions before assigning future work. Preserve unrelated behavior.

## Focused checks

Use [workflow selection](../AGENTS.md#choose-the-workflow-by-scope) first. For routine feedback, select only the affected checks below. For example, use tests/impact.test.js and tests/mix.test.js for a clear sound adjustment. The full evidence list and phone release checklist apply only to full pipeline work.

## Product checks

| Criteria | What to exercise |
| --- | --- |
| AC1–AC6 | Empty start, partial and fresh trays, blocked pieces, one remaining legal fit, off-board and interrupted drags, crossing clears, exact awards, no moves and restart cancellation. Verify the last reachable row with touch. |
| AC7–AC9, AC21–AC24 | Compare idle and active menu, buttons, map, tray, board edge, previews and results. Check a single clear, simultaneous clears, consecutive clears through ×6, reset and rapid input. Watch the rolling score, out-of-moves banner, tally, slam and record crown. Check ties, mute, reduced motion and cleanup. |
| AC10–AC11, AC19–AC20 | Reload an unfinished game and a finished loss. Dismiss the latter via Home and re-enter Endless. Check best and sound retention, malformed saves, unavailable storage, hide and resume, and an offline reload from a subpath with the current shell. |
| AC12 | Keep both stats on screen. With final 57 and best 266 both posters must challenge 57 and omit 266. Inspect the actual PNGs for seams, clipping, large numbers and final board fidelity. Exercise native sharing, cancellation, unsupported sharing and same-tap download without sending anything externally. |
| AC13–AC15 | Test solutions and replay for every stage, target precedence, retained passes and independent saves. Verify no map tabs, touch scrolling, mouse inertia, stable unlocked hover and focus bursts, still locked islands, level victory, failure and final campaign celebration. |
| AC16–AC18 | Check 360×640, 390×844, 844×390 and 1366×768, including 1× and 3× density, safe areas, rotation during drag, keyboard access, deterministic Node replay and unavailable device services. Distinguish emulation from physical-device testing. |

## Full pipeline evidence

Follow [AGENTS.md](../AGENTS.md). With the configured placeholder model commands, use the local workflow.

1. At S1, define shared contracts and non-overlapping assignments. At S2, audit the independent tests and run `node scripts/verify.mjs red` for feature work. Confirm failures arise from missing behavior. Commit S2 and freeze protected paths.
2. Verify each isolated builder with `node scripts/verify.mjs task --base FULL_S2_SHA --allow "FILE_LIST" --test-cmd "SCOPED_COMMAND"`. Use its comma-separated allowed files and assigned test command. Merge the verified work into a clean candidate.
3. Run `node scripts/orchestrate.mjs --local FULL_S2_SHA` there. Check `verification.json` and the evidence directory. The [pipeline configuration](../pipeline.config.json) requires `download.png`, `hover.png`, `audio.json`, `mix.json`, `phone-poster.png`, `menu-360.png`, `score345-360.png`, `pressed-endless.png` and `pressed-levels.png`. Inspect the large-number export, desktop and touch captures, landscape layouts and active preview too. If a screenshot caught a transition, check the settled screen separately. Compare real audio peaks, low-end energy, debris tails and muted output.
4. A fresh reviewer inspects the exact commit, diff, spec, verification report and rendered evidence. Save the review JSON outside the checkout. Cite concrete defects and affected criteria. On retry, verify the revised commit and review the fixes and any new regressions.
5. From the clean S2 checkout run `node scripts/orchestrate.mjs --promote EVIDENCE_DIRECTORY REVIEW_JSON_PATH` only after independent approval of the verified SHA. Confirm the S3 tag and present the build for Human Checkpoint 2.

## Phone release cycle

The current baseline passed 82 tests. Record actual counts for each future candidate.

- Compare the 320×568, 360×646, 390×844, 412×915, 430×932, 768×1024 and landscape captures. Check the speaker, 2:3 menu art, pressed labels, square grid and unobstructed digits in 345. Check long scores and rotation.
- Exercise fast taps and held presses on both modes, sound, Home, stage selection, tray pickup, restart, cancel, replay and sharing. Look for one activation, immediate feedback and no stale overlay. Scrolling must not start a level. Repeat with reduced motion.
- Verify the 3+2+3 opening, refill thresholds at 120 and 250, early interlocking layouts and old unmarked saves. Check the kick from the first clear to the sixth, then a non-clear. Both modes retain Out of moves.
- Compare identical game states through desktop download, mobile sharing and same-tap download. Verify the same latest-only 1024×1536 poster. Check both a supported file-sharing path and the private HTTP fallback.
- Inspect the offline audio renders. The current mix test requires menu RMS above 0.105, strongest 20 ms RMS of at least 0.05 per cue, at most 4× variation across cues, peaks below 1 including transitions and silent mute. Preserve the impact test for multi-line bass and debris. Device speakers still need a listening check.

Check normal appearance and invalid drag return for non-fitting pieces. Check all four menu edges and title continuity. Measure rising single-line impact from x2 through x6 against simultaneous lines. Verify one Share Score tap per action and cancellation without download.
Check AC25–28. Verify both lengths and slopes, deferral, resume, interruptible intro and splatter on mobile. Check mute and reduced motion.
