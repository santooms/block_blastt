# Burst Grid

**Accepted browser build · Human Checkpoint 2 · 17 December 2026**

The accepted game is commit `87b26e91b253255918ce32ea38d8f1c080ffcc6c`, tagged `checkpoint-2-87b26e9`. This specification consolidates the approved refinements through that build. See the [review checklist](.agents/acceptance.md) for evidence and the [README](README.md) for setup.

## Product intent

Choose Endless or Levels from the opening screen. Build up a colorful 8×8 field, find a way to complete several lines in one move, and feel the impact when they burst. Endless and Levels offer untimed single-player play on phones and desktops. The board stays center stage.

## Experience and acceptance criteria

### Play

- **AC1** Start with an empty 8×8 board, zero score and three visible pieces. Pick any remaining piece. Its orientation stays fixed. Refill all three slots only after the last piece is used. An unfinished saved run resumes in place. Dim pieces that cannot fit on the current board and restore their appearance when space opens.
- **AC2** Drag with mouse or touch. Lift the touch preview above the finger, snap to cells, show the footprint and highlight lines that would clear. Releasing over a valid preview commits exactly once. Overlap, off-board placement, dropping away from the board, pointer cancellation or lost capture before release consumes nothing and resets the preview. Ignore secondary pointers. Prevent scrolling during a drag. Center the piece under the mouse. The touch offset shrinks near the bottom of short screens so the last row is reachable. Moving within the same snapped cell keeps the preview animation running.
- **AC3** Place the whole piece, find all full rows and columns on that board, then clear their union simultaneously. Count both lines at a crossing, burst the shared cell once and leave other cells stationary.
- **AC4** Award one point per placed cell plus 10 × lines² × streak. Streak counts consecutive placements that clear at least one line, starts at one on the first clear and resets to zero on a valid non-clear. Invalid attempts have no effect. For example, crossing two lines with a three-cell piece on the second straight clear earns 83 points. Update best immediately.
- **AC5** Sample fixed shapes uniformly with replacement from the catalog. If a new batch has no fit, replace a random slot with a uniformly selected fitting shape when possible. Never reroll a partially used tray. The guarantee applies to the first move of each fresh deal when any shape fits. It does not guarantee that all three pieces can be played.
- **AC6** After clears and any refill, end the run exactly when no remaining piece fits anywhere. Freeze placement, display final score and best with one Play again action. A mid-game restart requires confirmation. Restart resets board, tray, score and streak while preserving best and audio preference. On a losing move, finish the placement or clear, show “Out of moves” over the board for 1.1 seconds with a descending three-note cue, then reveal Game Over. A restored loss opens the results directly. Show the final board, score, best, Home, Play Again and the AC12 action. In short landscape the board sits beside the results. Restart opens a confirmation with Restart and Cancel.

### Look, impact and sound

- **AC7** Use an original midnight-to-cobalt backdrop, recessed sapphire cells and glossy beveled tiles in vivid cyan, tangerine, violet, lime, pink and gold. Use tight highlights, softly shaded edges and bold, legible numerals. Center the score above the board with a smaller best score and compact sound and restart controls. Give the live Endless score digits a soft rainbow gradient that drifts continuously across the whole number in a seamless 12-second loop through peach, butter yellow, mint, sky blue, lavender and rose. Maintain a dark navy outline for contrast. Keep the gradient moving smoothly through score updates and pops. Use a static rainbow gradient when reduced motion is preferred. Keep the best score gold and preserve the results and share designs. Keep the tray directly below. Select a mode from the main menu. At 360×640, 390×844, 844×390 and 1366×768 CSS pixels all gameplay controls fit without scrolling. In short landscape put tray and controls beside the board. Use the same tile atlas for live play, previews, results and exported boards. Keep controls and cell hit areas stationary during decorative motion. See AC22–AC24 for scene feedback.
- **AC8** Give each move a quick settling pop. A clear hits in three beats. Trace the completed lines with bright cores, blast colored shards and expanding rings outward from cleared cells, then punch the earned points into the score. Multi-line clears add a short board kick. Consecutive clears build brighter trails, a rising chord and a visible ×N streak stamp. Cap particle counts and shake, avoid full-screen flashes and finish each burst within 800 ms. Effects never capture input or delay the next move. Reduced motion replaces travel, shake and bursts with a brief tint and static score feedback.
- **AC9** Synthesize short placement pops and layered clear sounds locally after a user gesture. Start with sound enabled. One accessible toggle silences active and future sounds. Audio failure leaves play intact. Label controls, expose score and game-over status as text and provide visible focus for buttons. After a pointer or keyboard gesture, the menu and map can play a looping low-register adaptation of Grieg’s “In the Hall of the Mountain King.” Stop the loop when gameplay begins. Provide button clicks, a three-note failure cue, rising tally ticks, a landing impact and a separate coin flourish for a new record. The sound preference applies across both modes.

### Continuity and offline use

- **AC10** Save after accepted moves, restart and sound changes. Restore exact board colors, tray slots, score, best, streak, terminal status and sound preference on reload. Reject malformed or incompatible saves without crashing. With unavailable storage, continue in memory. Returning Home from completed Endless results immediately saves a fresh run with the previous best and sound setting. Closing or reloading before dismissing results retains the finished run.
- **AC11** After a successful first load and service worker installation on localhost or HTTPS, reopening offline loads the full game and local save. Use only bundled resources. If service workers are unavailable, allow ordinary browser play. The accepted worker uses cache version `v6` scoped to its registration URL. The shell contains the HTML, both stylesheets, game modules and the six local images for the menu, map, sky, results, poster and tiles.

- **AC12** Only Endless results offer an image action. Choose the action when opening the results. Both flows render the actual final board locally, use formatted numbers and retain replay access. The on-screen stats always show score and best. Never auto-share, upload or include personal data.

  | Browser at results time | Action and image |
  | --- | --- |
  | Width above 600 CSS pixels and primary pointer is not coarse | **Download Picture** saves a 1024×1536 PNG directly. Use the Burst Grid logo, one continuous poster background, FINAL SCORE, the latest run’s score and “Think you can beat {latest score}?” above the board. Omit the personal best. |
  | Width up to 600 CSS pixels or a coarse primary pointer | **Share High Score** offers a 900×1280 PNG with BURST GRID, PERSONAL BEST, “Think you can beat {best}?” immediately below the best, FINAL SCORE and the board. Use the native file share sheet when supported. Cancel returns to results without a download. Unavailable or failed sharing changes the action to **Save image** for an explicit download. |

  With a score of 57 and best of 266, the desktop challenge reads “Think you can beat 57?” and the phone challenge reads “Think you can beat 266?” The download filename is `burst-grid.png`.

### Levels

AC1–AC6 and AC12 describe Endless. Levels share placement, clearing, effects and offline play with these changes.

- **AC13** Offer 15 progressively harder untimed levels. Each defines an initial board, a repeating sequence of fixed three-piece trays and a line target. There is no move limit. Provide a verified winning sequence for each level in tests. Count every completed row and column. Pass immediately on reaching or exceeding the target, even if the board is then blocked. Otherwise, after clearing lines and refilling an empty tray, fail only if none of the remaining pieces fits anywhere. Continue while even one piece fits. Retry restores the same challenge. Passing unlocks the next level. A failed replay never revokes a pass.
- **AC14** Show a scrollable crystal-island map with a checkmark for each passed stage, locks for unavailable stages and a glowing selected stage. Start with level 1 unlocked. Show only the level number and line progress as objectives. Results are pass or fail. Offer retry and map on results, plus next level on wins except the final stage, which celebrates campaign completion. Allow unlimited free retries and replay of unlocked stages. Keep high score sharing exclusive to Endless. The map has Home and sound controls, a moving dotted route and a Play Level or Resume button. There are no mode tabs. Use native touch scrolling, mouse grab and wheel momentum. A drag must not launch a stage. Hovering or keyboard-focusing an unlocked stage lifts its face and crystal base with a ring, jet and spark burst. Keep locked stages still and the button hit area fixed. Selecting another unlocked stage replaces the single active challenge.
- **AC15** Save campaign progress separately under burst-grid.levels.v1 as {version:1,passed,active}, with passed an array of 15 booleans in level order and active null or {id,moves} using a 1-based stage ID and ordered [slot,row,col] placements. Restore by replaying legal moves. Discard invalid runs without losing saved passes. Switching modes preserves each run and shares the sound preference. Level play never changes Endless scores. Persist only unfinished challenges as active. After a win or loss, clear the active run and retain earned passes.

### Browser first and future mobile ports

- **AC16** Fill the visible browser viewport edge to edge from launch. Use dynamic viewport sizing with a fallback and viewport-fit=cover. Keep the square board centered within available play space and controls inside all safe-area insets. No page scrolling during play. Only the map scrolls internally. Support portrait and landscape without locking orientation. Recalculate layout, pointer mapping and canvas backing resolution on resize, rotation or pixel density changes. Cancel an interrupted drag without committing it. Browser chrome may remain visible. Do not force immersive fullscreen.

- **AC17** Run the engine, scoring, combos, catalog and level definitions in plain Node without browser globals or platform imports. Use injected randomness and serializable data. Identical inputs and random streams must produce identical game outcomes.

- **AC18** Keep browser storage, audio, PNG sharing, lifecycle, optional haptics and worker registration behind replaceable interfaces. Bundle all runtime assets locally with relative paths. Missing device features must leave play available. Browser haptics are a silent no-op.

- **AC19** On visibility hidden or pagehide, cancel pending input, save both committed runs and preferences, stop transient effects and silence audio. On return, recompute layout and restore controls and the sound preference without replaying effects or duplicating listeners. Repeated notifications must be safe. Keep saving after each move in case the browser terminates without warning.

### Main menu

- **AC20** Open the full-viewport Burst Grid main menu on launch and reload. Show two prominent choices, Endless and Levels, plus a compact sound toggle. Fit both choices without scrolling at all AC7 sizes. Endless starts a new run or restores the saved run, including its results if finished. Levels opens the map focused on the active or next available stage, with resume offered for an unfinished stage. Provide an accessible Home control from gameplay, map and results. Returning Home cancels any drag and preserves unfinished runs. Dismissing a finished Endless run follows AC10. Returning from the background keeps the current view. Support touch, mouse and keyboard activation. Portrait uses a continuous illustrated scene. Wide layouts show two destinations side by side under the logo. Each mode has its own animated lighting. Hover and keyboard focus zoom its artwork.

### Score and combo feedback

- **AC21** In Endless, show the actual +points on each placement. On a clear, send a comet of sparks from the cleared cells into the rainbow score and briefly swell the digits on impact without restarting the gradient. In Levels direct the burst to line progress and show +lines on clears. In both modes synchronize each clear with a bass hit and a bell note. Climb C5, E5, G5, C6, E6, G6 across consecutive clears. At ×2 add twin neon trails and a bold COMBO ×N stamp. At ×3 add a gold shockwave and a spray of faceted shards. At ×5 and above crown the board with a rainbow starburst and cascading gold sparks. At ×6 and above add a sparkling harmonic flourish while capping the pitch and visual intensity. Always show the true multiplier. For simultaneous lines stagger light sweeps and rising chimes within the same burst, with one combined award. A valid non-clear resets the buildup. Invalid drops have no effect. Muting preserves visuals. Respect AC8 even during rapid clears. Keep drag previews visible, discard stale effects and never delay or double-count score updates. Simultaneous clears add a deeper bass impact, a crack and a fading debris tail. Single clears keep the shorter sound.

### Motion and results

- **AC22** Roll the visible Endless score upward through intermediate integers from the previously displayed value. Commit the actual score immediately for saving and accessible text. A new award can interrupt a roll. Keep the rainbow moving. At game over, tally the score again from zero with rising ticks, then enlarge and slam it into place. Award the animated crown, coins and “New best!” only when the run beat the prior record. A tie alone does not earn a crown.
- **AC23** Use drifting mist and sparkles on the menu and map, glints on actions and feedback on control icons. During play, send twin lights around the board edge, sweep highlights across tiles, stagger fresh tray arrivals and lift available pieces on desktop hover. Pulse valid footprints and send a staggered light along projected clears. Animate the gold best crown, line meter and warning banner. Preserve immediate input, even during a deal or clear.
- **AC24** Give Restart, Level passed, Level failed and Campaign complete distinct headline and lighting effects. Use animated rays, a trophy entrance and tile glints for Endless results. With reduced motion, suppress decorative movement, zoom, score rolls and custom map coasting. Retain readable totals, clear feedback, outcome labels, sound preferences and usable controls.

## Non-goals

This release targets browsers only. Native packages, mobile SDKs, cross-platform frameworks and app store delivery are deferred.

No ads, sharing during play, automatic posts, social integrations, analytics, accounts, leaderboards, external services, purchases, revives, power-ups, undo, rotation controls, timers, installation prompts or copied branding, artwork and sounds.

## Architecture and interfaces

Use static HTML, CSS and browser ES modules with Node tooling. The pure engine owns all legal moves. The UI owns transient pointer state and calls the engine only on release. Render the committed state first and animate from the returned event on an independent overlay. Persistence stores only committed state. The service worker caches the app shell separately from player data.

- Coordinates are zero-based [row,column] from top left. Board is 64 row-major integers, 0 empty and 1–6 palette indices. A piece is {shape,color} with a catalog ID and palette index. Each catalog entry is a normalized list of occupied offsets. Include single, straight lengths 2–5, 2×2 and 3×3 squares, 2×3 rectangle, three-cell corner, four-cell L, T and zigzag. Include unique quarter turns and mirrors as separate fixed entries.
- Endless state is `{version:1,board,tray,score,best,streak,over,sound}`. The UI adds optional `newRecord: true` when this run exceeds the saved best. Results require both that flag and score equality with best for the record celebration. Tray holds three pieces or nulls with at least one piece. Scores and streak are nonnegative safe integers, best ≥ score, over and sound are booleans. Storage key is burst-grid.v1.
- src/engine.js exports fresh(rng,best=0,sound=true), fits(board,piece,row,col), hasMove(board,tray), preview(state,slot,row,col) and place(state,slot,row,col,rng). Inject rng() in [0,1). Invalid preview or placement returns null without mutation or random draws. Preview returns {cells,rows,cols} as index arrays. Placement returns {state,event} with new state and event {cells,rows,cols,cleared,points,streak}. Each cleared entry is {index,color} before removal, including newly placed tiles.
- src/save.js exports load(storage) returning valid state or null and save(storage,state) returning success boolean. Validate structural data against the shared catalog. At startup the UI also rejects completed lines or an over flag inconsistent with hasMove.
- src/save.js accepts injected synchronous getItem(key) and setItem(key,value) storage. Only the browser adapter accesses localStorage and handles denied access.
- src/audio.js exports createAudio() returning play(event), setSound(enabled) and dispose() methods. The browser audio adapter also supplies `menu(active)`, `click()`, `fail(delaySeconds)`, `tally(progress)`, `impact()` and `victory()`. Initialize Web Audio lazily after user interaction. src/effects.js exports createEffects(overlay,audio) returning {play(event),setSound(enabled),dispose()}. Forward audio calls to the injected adapter. The board-sized overlay uses browser animation APIs. Use #score in Endless and #line-progress in Levels as the active feedback target. Render only the active target before creating effects. Derive line count from event.rows.length + event.cols.length.
- src/platform.js exports createPlatform() returning {storage,createAudio,sharePng,savePng,haptic,onVisibility,registerOffline}. sharePng(blob) resolves to shared, canceled or unavailable. savePng(blob) downloads only on request. haptic(kind) accepts placement or clear. onVisibility(callback) reports a visible boolean and returns unsubscribe. registerOffline() is best effort.
- src/main.js exports mount(root,platform) returning a cleanup function. It coordinates views, input, save scheduling, PNG rendering and feedback. src/browser.js calls mount with the browser platform and registers offline support. Only this entry point selects the platform. sw.js precaches local assets, handles scoped same-origin GETs and removes only obsolete Burst Grid caches.

- src/engine.js exports startLevel(id) and playLevel(run,slot,row,col) returning {run,event} or null on invalid play. Run extends the base game state with id, moves (placement history), lines, target and status (playing, won, lost). Use fixed trays even if blocked. src/save.js exports loadLevels(storage) and saveLevels(storage,data) for structural storage. UI handles replay validation.

## Savepoints and verification

| Stage | Accepted build |
| --- | --- |
| Human Checkpoint 1 | The user approved the game specification before implementation. |
| S1 | Shared scaffolding and contracts were established before scoped implementation. The final motion pass recorded its scope in `19e2d2f`. |
| S2 | Independent tests at `04f370f78c51e2fee670c6ccdab8c3034357f514` confirmed 58 existing passes and six expected motion failures. Protected paths were frozen for the candidate. |
| S3 | The merged candidate passed all 64 tests and independent review at the exact game commit above. Promotion tagged it `S3-verified-1797505087865`. |
| Human Checkpoint 2 | The user accepted the verified browser game. This completes the documented cycle. |

Browser checks used desktop Chrome and emulated touch, portrait and landscape viewports. Physical phones and public deployment were outside this verification. No further checkpoint or release phase has been approved.

For future work, follow [AGENTS.md](AGENTS.md) and the [acceptance checklist](.agents/acceptance.md). The [kickoff tasks](.agents/kickoff-tasks.json) and [motion pass tasks](.agents/tasks.json) describe their respective implementation scopes. They are not a backlog.
## Phone release cycle

These user-approved changes supersede the December checkpoint where they differ. Keep the original game and previously saved runs playable.

- AC5 and AC13–15. Endless opens with a 3+2+3 line in either orientation. Use simpler pieces below 120 points and a dot plus fitting alternatives when possible below 250, then ordinary catalog deals. Levels 1–5 use interlocking openings. Preserve pre-update saves via the original layouts for unmarked active runs. New early runs carry active.layout=2. Keep all 15 solvable. Keep Out of moves in both modes and scale the kick from the first clear through streak six. Maintain precise input.
- AC7, AC16 and AC20. Fit the visible viewport including safe insets from compact 320×568 through 360×646, 390×844, 430×932, 412×915, tablet and landscape. Preserve illustration proportions, round buttons and square tiles. No duplicated labels, cropped controls, merged or crossed score outlines, or horizontal overflow. Preserve animated rainbow and roll. Touch press should visibly compress or light the chosen mode and give a brief arrival effect on activation, including fast taps. Keep keyboard, mouse and reduced motion working.
- AC12. Both phone and desktop use Share Score and the same 1024×1536 latest-score poster with the exact challenge, live board and continuous art. Desktop downloads directly. On narrow or coarse-pointer devices use native file sharing where available, cancel silently or offer Save image if unsupported or failed. A LAN HTTP origin may lack native sharing. Never post automatically.
- AC9 and AC21. Increase music and effect loudness, even out soft cues against loud ones and prevent clipping. Preserve mute, existing cues, stronger multi-clears and pitch progression. Use measured offline renders of music, individual cues and overlapping bursts. Include touch screenshots, a 345 score, actual phone PNG and audio mix measurements in review.
