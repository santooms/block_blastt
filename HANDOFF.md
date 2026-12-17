# Burst Grid session handoff

Start with [workflow selection](AGENTS.md#choose-the-workflow-by-scope). Read the relevant parts of [SPEC.md](SPEC.md) and the [acceptance checklist](.agents/acceptance.md). [README.md](README.md) covers setup and the UI.

## v27 preview

This preview extends the campaign to 50 while preserving the first 15 levels. New awards are multiplied by five and the refill thresholds are 600 and 1,250. The bundled layout uses the supplied logo and map settings. See [live controls](README.md#live-playtest-controls) for previews. No S3 promotion or physical-phone sign-off for this build.

## Earlier playtest panel

The v26 working tree adds [live tuning](README.md#live-playtest-controls) over v25. Focused browser checks covered panel navigation, touch, scale, reset, board geometry, save isolation, JSON download, menu audio, mix and impact. Physical phone and full release checks remain pending.

## Historical v25 baseline

**v25 was recorded at `2483552`.** Changes after v17 have focused checks only. The v25 deal rules and intro controls have not been tested. No public deployment.

| Change | What to check next |
| --- | --- |
| Entry and audio | Tap to Start plays the 10-second clip with its own sound. Tap again to skip. Check the final 1.5-second fade on a phone. Offline video failure should open Home. |
| Menu and map | Check the looping logo and static reduced-motion fallback. Both mode illustrations open at 107.5% scale. See [asset paths](README.md#menu-and-intro-assets). |
| Endless | No new single tiles. Check 119/120 and 249/250, a clearable diagonal, a diagonal-only rescue and an isolated hole with no legal shape. A new tray may have at most one diagonal. |
| Campaign | New levels 1–5 use layout 3 with a pair. Preserve unmarked and layout 2 replays, including existing single tiles. Verify a save across a refill. |
| Browser checks | On the game entry page, start the video and let it finish or tap again to skip before looking for menu buttons. Tests mounting the game directly bypass this screen. |

## Last full verification

The last S3 release is `6c0f5fc2e9c3d6181f5fa7d98656512cdc90c91f`, tagged `S3-verified-1797526238735`. The 82 passing tests and independent review apply to that commit. Physical-phone acceptance remains pending.

## Gameplay reminders

- The original synthesized Grieg loop plays only on Home and the map. Gameplay has no music button or BGM. First single clears earn Good, multi-line clears and ×2–4 earn Great, then Amazing. Lighter overlay and shorter shake. Use simple checks per user request. Music preference persists under burst-grid.music.v1.
- Start a fresh game. Check the 1.2 second bottom-up fill, bubbling clicks and top-down reveal. Pick up a tile early to interrupt. Resuming a saved game skips the board animation. The empty Endless opening marker uses burst-grid.endless-opened.v1.
- Check the placement splatter and the praise, combo and score timing against [feedback tuning](FEEDBACK.md).
- On a blocked board try a remaining piece. Only a failed drag with its center over the board confirms loss. Taps, off-board returns and canceled drags keep the attempt. Home and reload preserve pending runs. Existing completed losses open results directly.
- Reference clips are video_2026-12-17_23-16-26.mp4 and video_2026-12-17_23-16-32.mp4 on Desktop. Preserve the original artwork, fast input, limited motion and volume controls.
- Historical v17 evidence from S2 `e87584f` through S3 may still be in `%TEMP%/burst-feedback16/burst-6c0f5fc2-L8zIpF`, with review.json and extra captures in its parent directory.

## Open the phone preview

The last working [QR destination](http://192.168.18.7:4173/) was on the PC’s private Ethernet adapter. Keep the PC running and use the same subnet. Refresh the existing tab. If the server stopped, check the current private address with `ipconfig` and run `npm start -- 192.168.18.7` using the current address. Regenerate the QR if the URL changes. For local desktop use `npm start` and [localhost](http://127.0.0.1:4173/).

On HTTP LAN, **Share Score** downloads immediately when native sharing is unavailable. Canceling native sharing skips download. The phone and desktop use the same latest-score poster. Native file sharing depends on browser support and a secure context. Use localhost or HTTPS for service worker checks. Saves are local to the browser origin, so changing host, port or scheme can appear to reset progress.

## Preserve these decisions

- Keep the game ad-free and untimed. Preserve both modes, 15 levels, the early difficulty ramp, legacy saves, animated island selection, rolling rainbow score and escalating clears.
- Keep the strong arcade feedback on touch and mouse. Check the new press and release effects, readable score 345, unstretched artwork and safe controls with browser bars visible. Listen for music balance, pickup, refill, failure and win cues on the phone.
- Show Out of moves before both loss panels. On Endless results show score and best, but export only the latest score with “Think you can beat {score}?” and the true final board.
- Use focused checks for routine feedback, including batches of small fixes. Keep the full pipeline for new gameplay, major releases and other high-risk work per AGENTS.md. Previous assignments are complete. Record focused changes separately from the last verified S3 release.
