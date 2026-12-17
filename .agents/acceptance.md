# Burst Grid acceptance checklist

[The product specification](../SPEC.md) incorporates the approved decisions through Human Checkpoint 2 at `87b26e91b253255918ce32ea38d8f1c080ffcc6c`. Use the criteria below when reviewing changes. Record new approved decisions before assigning future work. Preserve unrelated behavior.

## Product checks

| Criteria | What to exercise |
| --- | --- |
| AC1–AC6 | Empty start, partial and fresh trays, blocked pieces, one remaining legal fit, off-board and interrupted drags, crossing clears, exact awards, no moves and restart cancellation. Verify the last reachable row with touch. |
| AC7–AC9, AC21–AC24 | Compare idle and active menu, buttons, map, tray, board edge, previews and results. Check a single clear, simultaneous clears, consecutive clears through ×6, reset and rapid input. Watch the rolling score, out-of-moves banner, tally, slam and record crown. Check ties, mute, reduced motion and cleanup. |
| AC10–AC11, AC19–AC20 | Reload an unfinished game and a finished loss. Dismiss the latter via Home and re-enter Endless. Check best and sound retention, malformed saves, unavailable storage, hide and resume, and an offline reload from a subpath with the current shell. |
| AC12 | Keep both stats on screen. With final 57 and best 266 the desktop poster must challenge 57 only and the phone image must challenge 266 and label final 57. Inspect the actual PNGs for seams, clipping, large numbers and final board fidelity. Exercise native sharing, cancellation, unsupported sharing and Save image without sending anything externally. |
| AC13–AC15 | Test solutions and replay for every stage, target precedence, retained passes and independent saves. Verify no map tabs, touch scrolling, mouse inertia, stable unlocked hover and focus bursts, still locked islands, level victory, failure and final campaign celebration. |
| AC16–AC18 | Check 360×640, 390×844, 844×390 and 1366×768, including 1× and 3× density, safe areas, rotation during drag, keyboard access, deterministic Node replay and unavailable device services. Distinguish emulation from physical-device testing. |

## Pipeline evidence

Follow [AGENTS.md](../AGENTS.md). With the configured placeholder model commands, use the local workflow.

1. At S1, define shared contracts and non-overlapping assignments. At S2, audit the independent tests and run `node scripts/verify.mjs red` for feature work. Confirm failures arise from missing behavior. Commit S2 and freeze protected paths.
2. Verify each isolated builder with `node scripts/verify.mjs task --base FULL_S2_SHA --allow "FILE_LIST" --test-cmd "SCOPED_COMMAND"`. Use its comma-separated allowed files and assigned test command. Merge the verified work into a clean candidate.
3. Run `node scripts/orchestrate.mjs --local FULL_S2_SHA` there. Check `verification.json` and the evidence directory. The configured minimum is `download.png`, `hover.png` and `audio.json`. Inspect the large-number export, desktop and touch captures, landscape layouts and active preview too. If a screenshot caught a transition, check the settled screen separately. Compare real audio peaks, low-end energy, debris tails and muted output.
4. A fresh reviewer inspects the exact commit, diff, spec, verification report and rendered evidence. Save the review JSON outside the checkout. Cite concrete defects and affected criteria. On retry, verify the revised commit and review the fixes and any new regressions.
5. From the clean S2 checkout run `node scripts/orchestrate.mjs --promote EVIDENCE_DIRECTORY REVIEW_JSON_PATH` only after independent approval of the verified SHA. Confirm the S3 tag and present the build for Human Checkpoint 2.

The accepted browser cycle finished with 64 passing tests. Future runs must report their actual totals. The accepted count is historical.
## Phone release cycle

These user-approved changes supersede the December checkpoint where they differ. Keep the original game and previously saved runs playable.

- AC5 and AC13–15. Endless opens with a 3+2+3 line in either orientation. Use simpler pieces below 120 points and a dot plus fitting alternatives when possible below 250, then ordinary catalog deals. Levels 1–5 use interlocking openings. Preserve pre-update saves via the original layouts for unmarked active runs. New early runs carry active.layout=2. Keep all 15 solvable. Keep Out of moves in both modes and scale the kick from the first clear through streak six. Maintain precise input.
- AC7, AC16 and AC20. Fit the visible viewport including safe insets from compact 320×568 through 360×646, 390×844, 430×932, 412×915, tablet and landscape. Preserve illustration proportions, round buttons and square tiles. No duplicated labels, cropped controls, merged or crossed score outlines, or horizontal overflow. Preserve animated rainbow and roll. Touch press should visibly compress or light the chosen mode and give a brief arrival effect on activation, including fast taps. Keep keyboard, mouse and reduced motion working.
- AC12. Both phone and desktop use Share Score and the same 1024×1536 latest-score poster with the exact challenge, live board and continuous art. Desktop downloads directly. On narrow or coarse-pointer devices use native file sharing where available, cancel silently or offer Save image if unsupported or failed. A LAN HTTP origin may lack native sharing. Never post automatically.
- AC9 and AC21. Increase music and effect loudness, even out soft cues against loud ones and prevent clipping. Preserve mute, existing cues, stronger multi-clears and pitch progression. Use measured offline renders of music, individual cues and overlapping bursts. Include touch screenshots, a 345 score, actual phone PNG and audio mix measurements in review.
