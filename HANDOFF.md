# Burst Grid session handoff

Start with [workflow selection](AGENTS.md#choose-the-workflow-by-scope). Read the relevant parts of [SPEC.md](SPEC.md) and the [acceptance checklist](.agents/acceptance.md). [README.md](README.md) covers setup and the UI.

## Current cycle · emergency resume

- Checkpoint 1 approved. Continue from S1 commits f473ed1 and f426bb1. Read AC25–28 in SPEC.md and .agents/tasks.json. The independent S2 writer was interrupted by a usage limit before writing tests. Begin with S2 tests and red gate, then isolated tasks, verification and fresh review. Keep incremental commits.
- Already complete in e4f0adb: quieter Starlight Mesa and a persistent music switch independent of master mute. Five focused checks passed. Runtime cache v16. The next release targets v17.
- Pending: Endless 2- and 3-cell diagonals in both slopes from 120 points, one failed on-board try before loss in both modes with resume, new game intro with sound, exaggerated placement splatter and escalating combo praise. Keep original gameplay and visuals elsewhere.
- References on Desktop: video_2026-12-17_23-16-26.mp4 fills bottom-up, holds briefly then clears top-down with a bubbling pitch sweep. video_2026-12-17_23-16-32.mp4 shows colored fragments, a line flash and combo stamp. Game-dev dictionary techniques include particle systems, follow-through, hit stop and animation canceling. Preserve the actual board under transient effects.

## Previous cycle

The phone preview on `main` includes focused changes after S3. The last full S3 game commit is `d3e506a4f1a633160283f5cfb5544c08398b7e35`, tagged `S3-verified-1797520347789`. A documentation commit follows it. The previous human approval, `checkpoint-2-87b26e9`, belongs to the earlier browser cycle.

**Next step** — collect physical-phone feedback on the updated build for Human Checkpoint 2. The user tested the previous phone preview and supplied screenshots. The fixes have passed desktop Chrome, mobile emulation and LAN checks. Human acceptance of these fixes is still open. No public deployment has been made.

## Open the phone preview

The last working [QR destination](http://192.168.18.7:4173/) was on the PC’s private Ethernet adapter. Keep the PC running and use the same subnet. Refresh the existing tab. If the server stopped, check the current private address with `ipconfig` and run `npm start -- 192.168.18.7` using the current address. Regenerate the QR if the URL changes. For local desktop use `npm start` and [localhost](http://127.0.0.1:4173/).

On HTTP LAN, **Share Score** downloads immediately when native sharing is unavailable. Canceling native sharing skips download. The phone and desktop use the same latest-score poster. Native file sharing depends on browser support and a secure context. Use localhost or HTTPS for service worker checks. Saves are local to the browser origin, so changing host, port or scheme can appear to reset progress.

## Preserve these decisions

- Keep the game ad-free and untimed. Preserve both modes, 15 levels, the early difficulty ramp, legacy saves, animated island selection, rolling rainbow score and escalating clears.
- Keep the strong arcade feedback on touch and mouse. Check the new press and release effects, readable score 345, unstretched artwork and safe controls with browser bars visible. Listen for music balance, pickup, refill, failure and win cues on the phone.
- Show Out of moves before both loss panels. On Endless results show score and best, but export only the latest score with “Think you can beat {score}?” and the true final board.
- Use focused checks for routine feedback, including batches of small fixes. Keep the full pipeline for new gameplay, major releases and other high-risk work per AGENTS.md. Previous assignments are complete. Record focused changes separately from the last verified S3 release.

## Current menu music

Cache v16 plays Starlight Mesa on the menu and map after a gesture. The same loop continues about 14 dB lower in both play modes and their results, with unchanged effects. The bundled MP3 is in src/arcade.js.

## Previous focused feedback update

Cache v13 includes first-line impact, visual hit stop, board-only shake, landing animation, optional touch vibration and rendering improvements. See [feedback tuning](FEEDBACK.md) for values and mobile checks. 22 focused tests passed. No new S3 tag.

## Focused audio update after S3

Cache v12 adds a distinct bright snap to consecutive single clears from ×2, with extra chips at ×3 and ×5. The first single and simultaneous clears are unchanged. Check on phone speakers. This is a focused revision after the tagged release.

## Verification record

- Approved phone feedback updates AC1, AC12, AC20 and AC21. Try non-fitting pieces normally. Check single-line impacts from ×2 to ×6, the seamless portrait menu and one-tap Share Score. The verified build used v11.
- S2 8a32e7c had 68 passes and five expected assertion failures. The scoped UI and audio gates passed. S3 passed 73/73 with independent review. The previous mobile baseline remains tagged S3-verified-1797518129430.
- Offline bass RMS rose from 0.0274 at ×2 to 0.0447 at ×6 compared with 0.0489 for two simultaneous lines. Muted combo output was zero. Desktop and emulated native phone PNGs matched byte for byte.
- Evidence and independent review are in the Codex session work/burst-d3e506a4-wIyvE9 and work/review.json outside the checkout. Physical phone acceptance remains open.
