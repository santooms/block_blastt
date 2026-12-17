# Burst Grid session handoff

Start with [workflow selection](AGENTS.md#choose-the-workflow-by-scope). Read the relevant parts of [SPEC.md](SPEC.md) and the [acceptance checklist](.agents/acceptance.md). [README.md](README.md) covers setup and the UI.

## Where to resume

Focused v19 menu update on top of v18. The three transparent images in art/ (burst-grid, endless and levels) are independent of scenery.png. The original menu.png is unused. Quick Chrome layout and map navigation checks only.

The latest verified game is `6c0f5fc2e9c3d6181f5fa7d98656512cdc90c91f`, tagged `S3-verified-1797526238735` on main. A documentation commit follows it. The approved AC25–28 tasks are complete. Next step is physical phone feedback for Human Checkpoint 2. No public deployment.

- Focused v18 update after S3. The original synthesized Grieg loop plays only on Home and the map. Gameplay has no music button or BGM. First single clears earn Good, doubles and ×2–4 earn Great, then Amazing. Lighter overlay and shorter shake. Use simple checks per user request. Music preference persists under burst-grid.music.v1.
- Start a fresh game. Check the 1.2 second bottom-up fill, bubbling clicks and top-down reveal. Pick up a tile early to interrupt. Resuming a saved game skips the intro. The empty Endless opening marker uses burst-grid.endless-opened.v1.
- Check both lengths and slopes of diagonals from 120 points in Endless. Watch colored droplet splatter, Good, Great and Amazing on streaks. Keep levels fixed.
- On a blocked board try a remaining piece. Only a failed drag with its center over the board confirms loss. Taps, off-board returns and canceled drags keep the attempt. Home and reload preserve pending runs. Existing completed losses open results directly.
- Reference clips are video_2026-12-17_23-16-26.mp4 and video_2026-12-17_23-16-32.mp4 on Desktop. Preserve the original artwork, fast input, limited motion and volume controls.
- Previous full verification at v17. S2 e87584f. All 82 tests and independent review passed. Evidence in %TEMP%/burst-feedback16/burst-6c0f5fc2-L8zIpF, with review.json and extra captures in the parent directory if retained. Follow AGENTS.md for future scoped work. Save incremental commits and keep updates short.

## Open the phone preview

The last working [QR destination](http://192.168.18.7:4173/) was on the PC’s private Ethernet adapter. Keep the PC running and use the same subnet. Refresh the existing tab. If the server stopped, check the current private address with `ipconfig` and run `npm start -- 192.168.18.7` using the current address. Regenerate the QR if the URL changes. For local desktop use `npm start` and [localhost](http://127.0.0.1:4173/).

On HTTP LAN, **Share Score** downloads immediately when native sharing is unavailable. Canceling native sharing skips download. The phone and desktop use the same latest-score poster. Native file sharing depends on browser support and a secure context. Use localhost or HTTPS for service worker checks. Saves are local to the browser origin, so changing host, port or scheme can appear to reset progress.

## Preserve these decisions

- Keep the game ad-free and untimed. Preserve both modes, 15 levels, the early difficulty ramp, legacy saves, animated island selection, rolling rainbow score and escalating clears.
- Keep the strong arcade feedback on touch and mouse. Check the new press and release effects, readable score 345, unstretched artwork and safe controls with browser bars visible. Listen for music balance, pickup, refill, failure and win cues on the phone.
- Show Out of moves before both loss panels. On Endless results show score and best, but export only the latest score with “Think you can beat {score}?” and the true final board.
- Use focused checks for routine feedback, including batches of small fixes. Keep the full pipeline for new gameplay, major releases and other high-risk work per AGENTS.md. Previous assignments are complete. Record focused changes separately from the last verified S3 release.
