# Burst Grid session handoff

Start with [SPEC.md](SPEC.md), [AGENTS.md](AGENTS.md) and the [acceptance checklist](.agents/acceptance.md). [README.md](README.md) covers setup and the UI.

## Where to resume

The phone build is on `main`. Its game commit is `44a1f987f3d82051ecf32a55d391c1cffd1b555a`, tagged `S3-verified-1797518129430`. A documentation commit follows it. The previous human approval, `checkpoint-2-87b26e9`, belongs to the earlier browser cycle.

**Next step** — collect physical-phone feedback on the updated build for Human Checkpoint 2. The user tested the previous phone preview and supplied screenshots. The fixes have passed desktop Chrome, mobile emulation and LAN checks. Human acceptance of these fixes is still open. No public deployment has been made.

## Open the phone preview

The last working [QR destination](http://192.168.18.7:4173/) was on the PC’s private Ethernet adapter. Keep the PC running and use the same subnet. Refresh the existing tab. If the server stopped, check the current private address with `ipconfig` and run `npm start -- 192.168.18.7` using the current address. Regenerate the QR if the URL changes. For local desktop use `npm start` and [localhost](http://127.0.0.1:4173/).

The HTTP LAN preview may offer **Save image** after **Share Score**. The phone and desktop use the same latest-score poster. Native file sharing depends on browser support and a secure context. Use localhost or HTTPS for service worker checks. Saves are local to the browser origin, so changing host, port or scheme can appear to reset progress.

## Preserve these decisions

- Keep the game ad-free and untimed. Preserve both modes, 15 levels, the early difficulty ramp, legacy saves, animated island selection, rolling rainbow score and escalating clears.
- Keep the strong arcade feedback on touch and mouse. Check the new press and release effects, readable score 345, unstretched artwork and safe controls with browser bars visible. Listen for music balance, pickup, refill, failure and win cues on the phone.
- Show Out of moves before both loss panels. On Endless results show score and best, but export only the latest score with “Think you can beat {score}?” and the true final board.
- Follow the full pipeline for feature changes. The earlier request to skip testing was withdrawn. Do not rerun completed assignments as a new backlog. Use fresh scoped tasks, independently written behavioral tests, isolated builders, the local verification gate and a fresh reviewer before promotion. Keep future review JSON outside the checkout.

## Verification record

- S2 baseline `a60dd76eecb019402718c0be8510092824eb2dcb` had five expected failures. S3 passed 71/71 and independent review. The worker cache is `v10`.
- The desktop download, simulated native phone file and actual LAN fallback were byte-identical for the same fixture. Touch emulation on the QR URL confirmed one burst per tested activation.
- Offline renders measured menu RMS from 0.086 to 0.138 and reduced the strongest-to-weakest cue ratio from 11× to 2.85×. The highest measured overlap peak was 0.685 and muted output was zero. These measurements describe the render, not the volume of a specific phone speaker.
- The original pipeline evidence is in `%TEMP%\burst-44a1f987-PYhVzr` on the development PC if retained. The S3 Git tag remains the durable code reference.
