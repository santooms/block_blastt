# Match-3 mode

A self-contained mode that runs inside Burst Grid and reuses its shared assets. Rules are in [SPEC.md](../../SPEC.md#match-3-mode).

| File | Role |
| --- | --- |
| `engine.js` | Pure rules: deal, shift, groups, scoring, upgrades, cascades, refunds, win, loss and shuffles. Randomness is injected. No DOM, clock or audio. |
| `view.js` | The board screen. It replays the engine's wave records and drives time only through `requestAnimationFrame`. |
| `audio.js` | `match3Cues({tone,withAudio,blast,effect})`, the Match-3 sound cues: mono wave blasts with per-colour signatures, the chain and match-size ladders, hover, pickup and thud. |
| `payoffs.js` | The goal-reached jackpot, a pre-rendered stereo PCM16 sample played through the shared `effect()` hook. |
| `levels.js` | Pure Match-3 campaign island metadata: `MATCH3_ISLANDS` (5) and `MATCH3_LEVELS`. Zero imports from Burst Grid. |
| `index.js` | Host adapter: `openMatch3(container,{createAudio,sound,reducedMotion,rng})`, `MATCH3_LEVELS` and `MATCH3_ISLANDS` (re-exported from `levels.js`). |
| `match3.css` | All Match-3 styles, including the Home button position. |

## Host contract

Nothing here imports Burst Grid game modules. The host provides:

- a container element, normally `<section class="m3">` with the shared header (Home, the level title, Sound and Restart)
- `createAudio(extend)`, the shared synth and mixer; Match-3 adds its cues through `extend`
- the sound setting and the reduced-motion preference
- lifecycle calls: `pause()` and `resume()` on visibility changes, `setSound(on)`, `restart()` and `dispose()`

Buttons with `data-action="home"` are left to the host, so Home and Android Back work as in the rest of the game.

## Turning it into a separate game

Give `openMatch3` a page with the sky background, `style.css` for the shared buttons, `match3.css`, and any `createAudio(extend)` that provides `tone`, `withAudio`, `blast` and `effect`. The engine and its tests (`tests/match3.test.js`) need nothing else.
