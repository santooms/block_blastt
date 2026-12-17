# Burst Grid

Draft for Human Checkpoint 1

## Product intent

Choose Endless or Levels from the opening screen. Build up a colorful 8×8 field, find a way to complete several lines in one move, and feel the impact when they burst. Endless and Levels offer untimed single-player play on phones and desktops. The board stays center stage.

## Experience and acceptance criteria

### Play

- **AC1** Start with an empty 8×8 board, zero score and three visible pieces. Pick any remaining piece. Its orientation stays fixed. Refill all three slots only after the last piece is used.
- **AC2** Drag with mouse or touch. Lift the touch preview above the finger, snap to cells, show the footprint and highlight lines that would clear. Releasing over a valid preview commits exactly once. Overlap, off-board placement, dropping away from the board, pointer cancellation or lost capture before release consumes nothing and resets the preview. Ignore secondary pointers. Prevent scrolling during a drag.
- **AC3** Place the whole piece, find all full rows and columns on that board, then clear their union simultaneously. Count both lines at a crossing, burst the shared cell once and leave other cells stationary.
- **AC4** Award one point per placed cell plus 10 × lines² × streak. Streak counts consecutive placements that clear at least one line, starts at one on the first clear and resets to zero on a valid non-clear. Invalid attempts have no effect. For example, crossing two lines with a three-cell piece on the second straight clear earns 83 points. Update best immediately.
- **AC5** Sample fixed shapes uniformly with replacement from the catalog. If a new batch has no fit, replace a random slot with a uniformly selected fitting shape when possible. Never reroll a partially used tray. Only the opening move is guaranteed.
- **AC6** After clears and any refill, end the run exactly when no remaining piece fits anywhere. Freeze placement, display final score and best with one Play again action. A mid-game restart requires confirmation. Restart resets board, tray, score and streak while preserving best and audio preference.

### Look, impact and sound

- **AC7** Use an original midnight-to-cobalt backdrop, recessed sapphire cells and glossy beveled tiles in vivid cyan, tangerine, violet, lime, pink and gold. Use tight highlights, softly shaded edges and bold, legible numerals. Center the score above the board with a smaller best score and compact sound and restart controls. Give the live Endless score digits a soft rainbow gradient that drifts continuously across the whole number in a seamless 12-second loop through peach, butter yellow, mint, sky blue, lavender and rose. Maintain a dark navy outline for contrast. Keep the gradient moving smoothly through score updates and pops. Use a static rainbow gradient when reduced motion is preferred. Keep the best score gold and preserve the results and share designs. Keep the tray directly below. Select a mode from the main menu. At 360×640, 390×844, 844×390 and 1366×768 CSS pixels all gameplay controls fit without scrolling. In short landscape put tray and controls beside the board.
- **AC8** Give each move a quick settling pop. A clear hits in three beats. Trace the completed lines with bright cores, blast colored shards and expanding rings outward from cleared cells, then punch the earned points into the score. Multi-line clears add a short board kick. Consecutive clears build brighter trails, a rising chord and a visible ×N streak stamp. Cap particle counts and shake, avoid full-screen flashes and finish each burst within 800 ms. Effects never capture input or delay the next move. Reduced motion replaces travel, shake and bursts with a brief tint and static score feedback.
- **AC9** Synthesize short placement pops and layered clear sounds locally after a user gesture. Start with sound enabled. One accessible toggle silences active and future sounds. Audio failure leaves play intact. Label controls, expose score and game-over status as text and provide visible focus for buttons.

### Continuity and offline use

- **AC10** Save after accepted moves, restart and sound changes. Restore exact board colors, tray slots, score, best, streak, terminal status and sound preference on reload. Reject malformed or incompatible saves without crashing. With unavailable storage, continue in memory.
- **AC11** After a successful first load and service worker installation on localhost or HTTPS, reopening offline loads the full game and local save. Use only bundled resources. If service workers are unavailable, allow ordinary browser play.

- **AC12** Only on the game-over screen, offer Share high score beside the primary Play again button after every run. On request, share a locally rendered PNG of the final board with Burst Grid, final score and personal best clearly labeled. Directly below the personal best on the PNG, print "Think you can beat {best}?" using the formatted personal best, for example "Think you can beat 18,650?" Keep the game-over screen unchanged. Use the native file share sheet where supported. Offer Save image when unsupported or sharing fails. Canceling returns to results without downloading. Never auto-share, upload or include personal data. Preserve scores and replay access throughout.

### Levels

AC1–AC6 and AC12 describe Endless. Levels share placement, clearing, effects and offline play with these changes.

- **AC13** Offer 15 progressively harder untimed levels. Each defines an initial board, a repeating sequence of fixed three-piece trays and a line target. There is no move limit. Provide a verified winning sequence for each level in tests. Count every completed row and column. Pass immediately on reaching or exceeding the target, even if the board is then blocked. Otherwise, after clearing lines and refilling an empty tray, fail only if none of the remaining pieces fits anywhere. Continue while even one piece fits. Retry restores the same challenge. Passing unlocks the next level. A failed replay never revokes a pass.
- **AC14** Show a scrollable crystal-island map with a checkmark for each passed stage, locks for unavailable stages and a glowing selected stage. Start with level 1 unlocked. Show only the level number and line progress as objectives. Results are pass or fail. Offer retry and map on results, plus next level on wins except the final stage, which celebrates campaign completion. Allow unlimited free retries and replay of unlocked stages. Keep high score sharing exclusive to Endless.
- **AC15** Save campaign progress separately under burst-grid.levels.v1 as {version:1,passed,active}, with passed an array of 15 booleans in level order and active null or {id,moves} using a 1-based stage ID and ordered [slot,row,col] placements. Restore by replaying legal moves. Discard invalid runs without losing saved passes. Switching modes preserves each run and shares the sound preference. Level play never changes Endless scores.

### Browser first and future mobile ports

- **AC16** Fill the visible browser viewport edge to edge from launch. Use dynamic viewport sizing with a fallback and viewport-fit=cover. Keep the square board centered within available play space and controls inside all safe-area insets. No page scrolling during play. Only the map scrolls internally. Support portrait and landscape without locking orientation. Recalculate layout, pointer mapping and canvas backing resolution on resize, rotation or pixel density changes. Cancel an interrupted drag without committing it. Browser chrome may remain visible. Do not force immersive fullscreen.

- **AC17** Run the engine, scoring, combos, catalog and level definitions in plain Node without browser globals or platform imports. Use injected randomness and serializable data. Identical inputs and random streams must produce identical game outcomes.

- **AC18** Keep browser storage, audio, PNG sharing, lifecycle, optional haptics and worker registration behind replaceable interfaces. Bundle all runtime assets locally with relative paths. Missing device features must leave play available. Browser haptics are a silent no-op.

- **AC19** On visibility hidden or pagehide, cancel pending input, save both committed runs and preferences, stop transient effects and silence audio. On return, recompute layout and restore controls and the sound preference without replaying effects or duplicating listeners. Repeated notifications must be safe. Keep saving after each move in case the browser terminates without warning.

### Main menu

- **AC20** Open the full-viewport Burst Grid main menu on launch and reload. Show two prominent choices, Endless and Levels, plus a compact sound toggle. Fit both choices without scrolling at all AC7 sizes. Endless starts a new run or restores the saved run, including its results if finished. Levels opens the map focused on the active or next available stage, with resume offered for an unfinished stage. Provide an accessible Home control from gameplay, map and results. Returning home cancels any drag and preserves both saves. Returning from the background keeps the current view. Support touch, mouse and keyboard activation.

### Score and combo feedback

- **AC21** In Endless, show the actual +points on each placement. On a clear, send a comet of sparks from the cleared cells into the rainbow score and briefly swell the digits on impact without restarting the gradient. In Levels direct the burst to line progress and show +lines on clears. In both modes synchronize each clear with a bass hit and a bell note. Climb C5, E5, G5, C6, E6, G6 across consecutive clears. At ×2 add twin neon trails and a bold COMBO ×N stamp. At ×3 add a gold shockwave and a spray of faceted shards. At ×5 and above crown the board with a rainbow starburst and cascading gold sparks. At ×6 and above add a sparkling harmonic flourish while capping the pitch and visual intensity. Always show the true multiplier. For simultaneous lines stagger light sweeps and rising chimes within the same burst, with one combined award. A valid non-clear resets the buildup. Invalid drops have no effect. Muting preserves visuals. Respect AC8 even during rapid clears. Keep drag previews visible, discard stale effects and never delay or double-count score updates.

## Non-goals

This release targets browsers only. Native packages, mobile SDKs, cross-platform frameworks and app store delivery are deferred.

No ads, sharing during play, automatic posts, social integrations, analytics, accounts, leaderboards, external services, purchases, revives, power-ups, undo, rotation controls, timers, installation prompts or copied branding, artwork and sounds.

## Architecture and interfaces

Use static HTML, CSS and browser ES modules with Node tooling. The pure engine owns all legal moves. The UI owns transient pointer state and calls the engine only on release. Render the committed state first and animate from the returned event on an independent overlay. Persistence stores only committed state. The service worker caches the app shell separately from player data.

- Coordinates are zero-based [row,column] from top left. Board is 64 row-major integers, 0 empty and 1–6 palette indices. A piece is {shape,color} with a catalog ID and palette index. Each catalog entry is a normalized list of occupied offsets. Include single, straight lengths 2–5, 2×2 and 3×3 squares, 2×3 rectangle, three-cell corner, four-cell L, T and zigzag. Include unique quarter turns and mirrors as separate fixed entries.
- State is {version:1,board,tray,score,best,streak,over,sound}. Tray holds three pieces or nulls with at least one piece. Scores and streak are nonnegative safe integers, best ≥ score, over and sound are booleans. Storage key is burst-grid.v1.
- src/engine.js exports fresh(rng,best=0,sound=true), fits(board,piece,row,col), hasMove(board,tray), preview(state,slot,row,col) and place(state,slot,row,col,rng). Inject rng() in [0,1). Invalid preview or placement returns null without mutation or random draws. Preview returns {cells,rows,cols} as index arrays. Placement returns {state,event} with new state and event {cells,rows,cols,cleared,points,streak}. Each cleared entry is {index,color} before removal, including newly placed tiles.
- src/save.js exports load(storage) returning valid state or null and save(storage,state) returning success boolean. Validate structural data against the shared catalog. At startup the UI also rejects completed lines or an over flag inconsistent with hasMove.
- src/save.js accepts injected synchronous getItem(key) and setItem(key,value) storage. Only the browser adapter accesses localStorage and handles denied access.
- src/audio.js exports createAudio() returning play(event), setSound(enabled) and dispose() methods. Initialize Web Audio lazily after user interaction. src/effects.js exports createEffects(overlay,audio) returning {play(event),setSound(enabled),dispose()}. Forward audio calls to the injected adapter. The board-sized overlay uses browser animation APIs. Use #score in Endless and #line-progress in Levels as the active feedback target. Render only the active target before creating effects. Derive line count from event.rows.length + event.cols.length.
- src/platform.js exports createPlatform() returning {storage,createAudio,sharePng,savePng,haptic,onVisibility,registerOffline}. sharePng(blob) resolves to shared, canceled or unavailable. savePng(blob) downloads only on request. haptic(kind) accepts placement or clear. onVisibility(callback) reports a visible boolean and returns unsubscribe. registerOffline() is best effort.
- src/main.js exports mount(root,platform) returning a cleanup function. It coordinates views, input, save scheduling, PNG rendering and feedback. src/browser.js calls mount with the browser platform and registers offline support. Only this entry point selects the platform. sw.js precaches local assets, handles scoped same-origin GETs and removes only obsolete Burst Grid caches.

- src/engine.js exports startLevel(id) and playLevel(run,slot,row,col) returning {run,event} or null on invalid play. Run extends State with id, moves (placement history), lines, target and status (playing, won, lost). Use fixed trays even if blocked. src/save.js exports loadLevels(storage) and saveLevels(storage,data) for structural storage. UI handles replay validation.

## Savepoints and verification

**S1** Commit shared scaffolding sequentially after approval. Include package.json and lockfile, Node test and syntax-check commands, local static server, browser test harness, src/catalog.js, src/levels.js with level definitions, viewport metadata, #app root and src/browser.js module entry in index.html, documented DOM hooks and importable stubs for all assigned modules, CSS and worker. Use native Node tests and locally installed Playwright Chromium for browser behavior. Provide a standalone effects harness and storage fixtures. For UI tests the fresh stub returns a valid empty starting state with three catalog pieces. Other stubs return neutral values. No placement or clearing behavior in stubs.

**S2** Independently write and audit failing tests in tests/ before builders start. Use real modules, seeded random sources, controlled browser clocks, local fixtures and a loopback-only server with external requests blocked. Inspect failure reasons before accepting red verification. Cover boundaries, simultaneous clears, refill and terminal cases, cancellation, persistence recovery, accessibility preferences, offline reload, tray wraparound, one remaining legal fit, blocked boards, target precedence, retained passes, game-over PNG challenge using best even when final score differs, share cancellation and download fallback without sending anything externally.

Test AC16-19 at the AC7 sizes with 1x and 3x density, simulated safe insets, rotation during drag, hide and resume across both modes, unavailable services, offline reload from a subpath and deterministic Node replay.

Test AC20 on fresh launch, reload, mode selection, Home during a drag and independent resume of both modes.

Test AC21 with controlled clocks for streak escalation, reset, multi-line timing, rapid placements, muted and reduced-motion feedback and correct totals in both modes.

**S3** Verify each task against its allowed paths. Run the complete suite on the merged candidate, including browser integration with real engine, save and effects modules. Inspect desktop and mobile visuals and rapid successive clears. Require fresh independent review of the same verified commit before promotion and Human Checkpoint 2.
