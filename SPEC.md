# Burst Grid

**Browser v27.2 · Android 1.0 (1) · Windows 1.0.0**. The owner approved the browser gameplay, [Android requirements](#android-release) and [Windows scope](#windows-desktop-preview). Android 1.0 (1) is published to Google Play closed testing as tag `v1.0.0-1`. Browser and Windows remain local previews. See the [handoff](HANDOFF.md) for outstanding verification.

## Windows desktop preview

| ID | Acceptance condition |
| --- | --- |
| WIN1 | Launch a resizable Tauri 2 window on Windows x64 using the supplied logo and shared game. Preserve intro, skip, both modes, local saves, audio settings and score image export. |
| WIN2 | Development runs on loopback and reloads when shared game files change. Keep playtest controls available here. |
| WIN3 | Build a standalone executable and per-user installer. Embed the game for offline play with WebView2 installed. Exclude developer tools, unrelated media and secrets. Keep the installed version independent of source edits. |
| WIN4 | Document development, build and manual upgrade steps. Leave distribution, code signing and a hosted update service for separate configuration. Preserve existing browser and Android behavior. |

## Browser requirements for v27.2

These criteria include the subsequent tuning, poster fallback and locked-stage updates. Retain the other requirements, including immediate input, reduced motion, offline support and legacy replay.

### Scoring and helpful deals (AC4–6, AC21, AC26)

- Award five times the previous total for each new placement, including its combo bonus. Use `5 × (cells + 10 × lines² × streak)`. A three-cell placement earns 15, a first single with three cells earns 65, and a two-line clear with three cells at streak two earns 415. Use the actual award for the pop-up, counter, best, results and share image. Preserve saved totals and best scores. Level goals still count lines.
- Scale the Endless difficulty thresholds to 600 and 1,250 so new games retain the previous pacing. Apply these thresholds to the committed score for future refills, including resumed games. Preserve the opening 3+2+3 deal, partially used trays, no new dots, fit assistance and diagonal eligibility.
- At each Endless refill prioritize an immediately scoring shape. Consider all legal placements of eligible ordinary shapes on the post-clear board. Rank placements first by lines cleared, then by how many of those lines had just one or two holes, then by points. Guarantee one piece from the best tied shapes when a clear is possible. Use injected randomness to break ties and choose a slot, preserving any qualifying diagonal. When no ordinary shape can clear, prefer one that leaves a row or column one hole from completion if possible. Preserve diagonal-only rescue, blocked-board rules and variety in the other slots. Never autoplay or change fixed campaign trays.

### Fifty levels and save compatibility (AC13–15, AC19, AC24)

- Keep levels 1–15 and their replay layouts intact. Add 35 distinct fixed challenges with varied starting boards and tray sequences, progressively harder through level 50. Continue the level number plus one line target. Verify a legal winning sequence for each of the 50 levels.
- Use the campaign length for map, unlocks, save validation, next-level actions and completion effects. Level 15 leads to 16 and only level 50 awards campaign completion. Read original 15-flag saves by appending 35 false flags, preserving passes, valid active moves, pending losses and layout markers. A player who passed 15 can start 16. Write 50 flags under the existing key. Reject malformed lengths and invalid legacy IDs. Keep map scrolling and resume usable at both ends.

### Menu, audio and feedback (AC7, AC9, AC14, AC20, AC23)

- Render the full text-free scenery as one stationary composition with independent logo and labels. Keep the middle continuous during hover, press, focus and release. Preserve the entire central artwork with complementary edge fill on wider screens. Align the two hit regions with the depicted upper and lower destinations. Avoid a second baked-in copy of any text.
- On hover or keyboard focus, trace the upper infinity and gems in cyan or the lower island and castle in gold with a flowing luminous outline. Only the corresponding Endless or Levels label grows, by about 10% over its resting size. Keep its blinking light and ease back on exit. Give touch presses equivalent feedback without sticky hover. Use static highlights with reduced motion.
- On entering an unlocked island with a mouse or keyboard focus, play one short, soft synthesized sparkle effect. Suppress repeats within the same island, drag scrolling, locked stages, touch scrolling, mute and hidden state. Respect browser audio activation and the shared effects mix.
- The music button cycles full → half → off → full. Distinguish each setting visually and by accessible name. Persist on, half or off under the existing music key, defaulting to full. Half applies 50% gain to the current music mix without restarting the loop. Preserve master mute, separate intro audio, effects volume and menu/map-only music.

### Tuning and previews (AC11, AC29)

- Adopt the supplied burst-grid-tuning.json as built-in defaults, including 150% shake, an 8-second rainbow loop, Home logo Y −87 px, gameplay Home, Sound and Restart Y −34 px, Best Y +16 px, score scale 108% and Y −3 px, level map scale 99% and opacity 84%, island scale 90%, and map logo scale 99%. All other supplied values stay as given. Limit upward movement where needed to keep the logo and gameplay controls within safe areas. Reset and JSON export must reflect these defaults, including outside debug sessions. Bundle all runtime data locally and version the offline cache.
- In the playtest panel provide repeatable placement, single clear and combo previews for Motion and Particles, using the live settings and the real feedback renderer on a play screen. Indicate when a board is required. Demonstrate settle, splatter, shake, shards and score pop without committing moves, modifying progress, advancing randomness or writing saves. Cancel previews on real input, navigation or hide. Respect mute and reduced motion.

### Verification

Exercise scoring examples, threshold boundaries, tied and blocked deals, all 50 solutions, legacy migration and level 15/50 transitions. Inspect menu edges and outlines at rest and during interaction, test audio state persistence, hover and mute, and compare game state before and after previews. Run the full independent verification and review workflow in AGENTS.md.

The latest independent S3 sign-off remains v17 at `4e93a02`. The [acceptance checklist](.agents/acceptance.md) covers each platform. Keep local packaging results separate from release approval.

## Product intent

Choose Endless or Levels from the main menu. Build up a colorful 8×8 field, find a way to complete several lines in one move, and feel the impact when they burst. Endless and Levels offer untimed single-player play on phones and desktops. The board stays center stage.

## Experience and acceptance criteria

### Play

- **AC1** Start a new Endless run with an empty 8×8 board, zero score and three visible pieces. Pick any remaining piece. Its orientation stays fixed. Refill all three slots only after the last piece is used. An unfinished saved run resumes in place. Every remaining piece looks normal and can be picked up and tried, even when it has no legal placement. Invalid drops preserve the piece and board. Apply AC25 when no legal placement remains.
- **AC2** Drag with mouse or touch. Lift the touch preview above the finger, snap to cells, show the footprint and highlight lines that would clear. Releasing over a valid preview commits exactly once. Overlap, off-board placement, dropping away from the board, pointer cancellation or lost capture before release consumes nothing and resets the preview. Ignore secondary pointers. Prevent scrolling during a drag. Center the piece under the mouse. The touch offset shrinks near the bottom of short screens so the last row is reachable. Moving within the same snapped cell keeps the preview animation running.
- **AC3** Place the whole piece, find all full rows and columns on that board, then clear their union simultaneously. Count both lines at a crossing, burst the shared cell once and leave other cells stationary.
- **AC4** Award five points per placed cell plus 50 × lines² × streak. Streak counts consecutive placements that clear at least one line, starts at one on the first clear and resets to zero on a valid non-clear. Invalid attempts have no effect. For example, crossing two lines with a three-cell piece on the second straight clear earns 415 points. Update best immediately.
- **AC5** Open with three collinear pieces of lengths 3, 2 and 3, all horizontal or all vertical. On refill use the committed score. Below 600 points, draw from pairs, bars of length three or four, small corners and the 2×2 square. From 600 points, draw ordinary multi-cell shapes with replacement and apply AC26. Below 1,250 points replace non-fitting draws when an ordinary piece fits. At 1,250 or above rescue one random slot if nothing dealt fits but another shape can play. Reserve a slot for the highest-ranked helpful shape under the scoring and helpful deals rules above. Exclude single cells from all new Endless draws and rescues. A previously saved single cell remains playable. Never reroll a partially used tray. The guarantee applies to the first move of each fresh deal when any eligible shape fits. It does not guarantee that all three pieces can be played.
- **AC6** After clears and any refill, detect when no remaining piece fits anywhere and apply AC25. Freeze placement, display final score and best with one Play again action. A mid-game restart requires confirmation. Restart resets board, tray, score and streak while preserving best and audio preference. On the last failed attempt, return the piece, show “Out of moves” over the board for 1.1 seconds with a descending three-note cue, then reveal Game Over. A restored loss opens the results directly. Show the final board, score, best, Home, Play Again and the AC12 action. In short landscape the board sits beside the results. Restart opens a confirmation with Restart and Cancel.

### Look, impact and sound

- **AC7** Use an original midnight-to-cobalt backdrop, recessed sapphire cells and glossy beveled tiles in vivid cyan, tangerine, violet, lime, pink and gold. Use tight highlights, softly shaded edges and bold, legible numerals. Center the score above the board with a smaller best score and compact sound and restart controls. Give the live Endless score digits a soft rainbow gradient that drifts continuously across the whole number in a seamless 8-second loop through peach, butter yellow, mint, sky blue, lavender and rose. Maintain a dark navy outline for contrast. Keep the gradient moving smoothly through score updates and pops. Use a static rainbow gradient when reduced motion is preferred. Keep the best score gold and preserve the results and share designs. Keep the tray directly below. Select a mode from the main menu. Keep score digits separate with nonnegative spacing and a silhouette shadow that leaves glyph interiors clear. At 320×568, 360×640, 360×646, 390×844, 412×915, 430×932, 768×1024, 844×390 and 1366×768 CSS pixels all gameplay controls fit without scrolling. In short landscape put tray and controls beside the board. Use the same tile atlas for live play, previews, results and exported boards. Keep controls and cell hit areas stationary during decorative motion. See AC22–AC24 for scene feedback.
- **AC8** Give each move a quick settling pop. A clear hits in three beats. Trace the completed lines with bright cores, blast colored shards and expanding rings outward from cleared cells, then punch the earned points into the score. Shake the board well on the first clear. Keep the controls fixed. Hold only the clear overlay for 24–36 ms at impact. See [feedback tuning](FEEDBACK.md). Increase the kick through streak six, with extra impact for simultaneous lines. Cancel any remaining kick before measuring the next pickup. Consecutive clears build brighter trails, a rising chord and a visible ×N streak stamp. Cap particle counts and shake, avoid full-screen flashes and finish each burst within 800 ms. Effects never capture input or delay the next move. Reduced motion replaces travel, shake and bursts with a brief tint and static score feedback.
- **AC9** Synthesize short placement pops and layered clear sounds locally after a user gesture. Start with sound enabled. After launch the speaker silences game effects and music. The AC20 video plays its own audio before the game reads saved preferences. Audio failure leaves play intact. Label controls, expose score and game-over status as text and provide visible focus for buttons. After a pointer or keyboard gesture, play the original synthesized “In the Hall of the Mountain King” on Home and the map only. Stop music on entering gameplay. The music note cycles full, half and off on Home and the map and persists under burst-grid.music.v1. The speaker remains master mute. Provide button clicks, a three-note failure cue, rising tally ticks, a landing impact and a separate coin flourish for a new record. Give pickup, invalid return, tray refill, level completion and campaign completion distinct cues. Share a soft limiter across UI, gameplay and results. Keep quiet cues audible alongside music and retain stronger multi-line hits. The sound preference applies across both modes.

### Continuity and offline use

- **AC10** Save after accepted moves, restart and sound changes. Restore exact board colors, tray slots, score, best, streak, terminal status and sound preference on reload. Reject malformed or incompatible saves without crashing. With unavailable storage, continue in memory. Returning Home from completed Endless results immediately saves a fresh run with the previous best and sound setting. Closing or reloading before dismissing results retains the finished run.
- **AC11** After a successful first load and service worker installation on localhost or HTTPS, reopening offline loads the full game and local save. Use only bundled resources. If service workers are unavailable, allow ordinary browser play. The worker versions its cache per registration URL. The current cache suffix is `v27.2-launch1`. The private HTTP phone preview supports online play and may lack service workers and native sharing. The shell contains the HTML, both stylesheets, game modules, and the ten local images for the menu, map, sky, results, poster and tiles. Cache the web manifest and app icons as well. Both optional launch MP4s stay outside the shell. Opening the game offline must still reach Home if the video fails to load.

- **AC12** Only Endless results offer an image action. Choose the action when opening the results. Both flows render the actual final board locally, use formatted numbers and retain replay access. The on-screen stats always show score and best. Never auto-share, upload or include personal data.

  | Browser at results time | Action and image |
  | --- | --- |
  | Width above 600 CSS pixels and primary pointer is not coarse | **Share Score** saves a 1024×1536 PNG directly. Use the Burst Grid logo, one continuous poster background, FINAL SCORE, the latest run’s score and “Think you can beat {latest score}?” above the board. Omit the personal best. |
  | Width up to 600 CSS pixels or a coarse primary pointer | **Share Score** offers the same 1024×1536 PNG as desktop. Use the native file share sheet when supported. Cancel returns to results without a download. If sharing fails or is unavailable, show the PNG for long-press sharing and provide explicit Save image and Close buttons. Keep the label **Share Score** throughout. |

  With a score of 57 and best of 266, both images read “Think you can beat 57?” The download filename is `burst-grid.png`.

### Levels

AC1–AC6 and AC12 describe Endless. Levels share placement, clearing, effects and offline play with these changes.

- **AC13** Offer 50 progressively harder untimed levels. Each defines an initial board, a repeating sequence of fixed three-piece trays and a line target. The line target is the level number plus one. Levels 1–5 start with interlocking shapes and clusters. There is no move limit. Provide a verified winning sequence for each level in tests. Count every completed row and column. Pass immediately on reaching or exceeding the target, even if the board is then blocked. Otherwise, after clearing lines and refilling an empty tray, detect exhaustion if none of the remaining pieces fits anywhere and apply AC25. Continue while even one piece fits. Show “Out of moves” before Level failed, then play the falling near-miss cue. Retry starts the current layout of that level from its beginning. Passing unlocks the next level. A failed replay never revokes a pass.
- **AC14** Show a scrollable crystal-island map with a checkmark for each passed stage, locks for unavailable stages and a glowing selected stage. Start with level 1 unlocked. Show only the level number and line progress as objectives. Results are pass or fail. Offer retry and map on results, plus next level on wins except the final stage, which celebrates campaign completion. Allow unlimited free retries and replay of unlocked stages. Keep high score sharing exclusive to Endless. The map has Home and sound controls, a moving dotted route and a Play Level or Resume button. There are no mode tabs. Use native touch scrolling, mouse grab and wheel momentum. A drag must not launch a stage. Hovering or keyboard-focusing an unlocked stage lifts its face and crystal base with a ring, jet and spark burst. Keep locked stages still on hover. On a locked tap or click, flash the face, shake briefly unless reduced motion is enabled and play a short rejection sound unless muted. Keep the hit area fixed and ignore scroll gestures. Selecting another unlocked stage replaces the single active challenge.
- **AC15** Save campaign progress separately under burst-grid.levels.v1 as {version:1,passed,active}, with passed an array of 50 booleans in level order (expand legacy arrays of 15 with false entries) and active null or {id,moves,layout?,pending?} using a 1-based stage ID and ordered [slot,row,col] placements. Restore by replaying legal moves. Discard invalid runs without losing saved passes. Switching modes preserves each run and shares the sound preference. Level play never changes Endless scores. New active runs for levels 1–5 include `layout: 3` with a pair replacing the old single cell. Replay layout 2 using its original single-cell tray. Replay unmarked early runs with `originalLevels` so old moves stay legal. Persist unfinished challenges including those awaiting a final attempt as active. After a win or loss, clear the active run and retain earned passes.

### Shared runtime and platform behavior

- **AC16** Fill the visible browser viewport edge to edge from launch. Use dynamic viewport sizing with a fallback and viewport-fit=cover. Keep the square board centered within available play space and controls inside all safe-area insets. No page scrolling during play. Only the map scrolls internally. Support portrait and landscape without locking orientation. Recalculate layout, pointer mapping and canvas backing resolution on resize, rotation or pixel density changes. Cancel an interrupted drag without committing it. Browser chrome may remain visible. Do not force immersive fullscreen.

- **AC17** Run the engine, scoring, combos, catalog and level definitions in plain Node without browser globals or platform imports. Use injected randomness and serializable data. Identical inputs and random streams must produce identical game outcomes.

- **AC18** Keep browser storage, audio, PNG sharing, lifecycle, optional haptics and worker registration behind replaceable interfaces. Bundle all runtime assets locally with relative paths. Missing device features must leave play available. Request short touch haptics after valid moves when sound is enabled and reduced motion is off. Unsupported devices remain silent.

- **AC19** On visibility hidden or pagehide, cancel pending input, save both committed runs and preferences, stop transient effects and silence audio. On return, recompute layout and restore controls and the sound preference without replaying effects or duplicating listeners. Repeated notifications must be safe. Keep saving after each move in case the browser terminates without warning.

### Main menu

- **AC20** On launch or reload, show a centered Tap to Start prompt that gently pulses unless reduced motion is enabled. Use a full-screen activation area without a visible button or skip label. Tap anywhere to play the 3-second portrait intro followed automatically by the 10-second transition, both with sound. Fade audio over the final 1.5 seconds. A second tap skips directly to the menu without a visible skip control. Bypass the intro if playback fails or either optional clip is unavailable offline. Home returns directly to the menu. Show two prominent choices, Endless and Levels, plus a compact sound toggle. Fit both choices without scrolling at all AC7 sizes. Endless starts a new run or restores the saved run, including its results if finished. Levels opens the map focused on the active or next available stage, with resume offered for an unfinished stage. Provide an accessible Home control from gameplay, map and results. Returning Home cancels any drag and preserves unfinished runs. Dismissing a finished Endless run follows AC10. Returning from the background keeps the current view. Support touch, mouse and keyboard activation. Portrait uses the 2:3 illustration at its natural proportions, with the Endless artwork extending behind the title and the Levels artwork reaching the bottom. Fill all four viewport edges without visible strips or seams. Keep the speaker round and fully visible. Burst Grid, Endless and Levels each use an independent transparent image over text-free scenery. The menu and map logo loop a silent transparent WebP with a static PNG fallback for reduced motion or load failure. Avoid doubled labels during a press. Keep the two destinations stacked on one continuous illustration at 107.5% default scale. Hover and keyboard focus illuminate the matching contour and enlarge only its label by 10% when motion is enabled.

### Score and combo feedback

- **AC21** In Endless, show the actual +points on each placement. On a clear, send a comet of sparks from the cleared cells into the rainbow score and briefly swell the digits on impact without restarting the gradient. In Levels direct the burst to line progress and show +lines on clears. In both modes synchronize each clear with a bass hit and a bell note. Climb C5, E5, G5, C6, E6, G6 across consecutive clears. At ×2 add twin neon trails and a bold COMBO ×N stamp. At ×3 add a gold shockwave and a spray of faceted shards. At ×5 and above crown the board with a rainbow starburst and cascading gold sparks. At ×6 and above add a sparkling harmonic flourish while capping the pitch and visual intensity. Always show the true multiplier. For simultaneous lines stagger light sweeps and rising chimes within the same burst, with one combined award. A valid non-clear resets the buildup. Invalid drops have no effect. Muting preserves visuals. Respect AC8 even during rapid clears. Keep drag previews visible, discard stale effects and never delay or double-count score updates. Simultaneous clears add a deeper bass impact, a crack and a fading debris tail. Keep the first single clear short with a bright two-part crack. Starting at ×2, successive single-line clears build a deeper impact, a sharp crack and a fading tail toward the simultaneous-line hit through ×6. Add a bright tile snap at ×2, a second chip at ×3 and a third at ×5. Keep simultaneous clears distinct and stronger.

### Motion and results

- **AC22** Roll the visible Endless score upward through intermediate integers from the previously displayed value. Commit the actual score immediately for saving and accessible text. A new award can interrupt a roll. Keep the rainbow moving. At game over, tally the score again from zero with rising ticks, then enlarge and slam it into place. Award the animated crown, coins and “New best!” only when the run beat the prior record. A tie alone does not earn a crown.
- **AC23** Use drifting mist and sparkles on the menu and map, glints on actions and feedback on control icons. During play, send twin lights around the board edge, sweep highlights across tiles, stagger fresh tray arrivals and lift available pieces on desktop hover. Pulse valid footprints and send a staggered light along projected clears. Animate the gold best crown, line meter and warning banner. On touch, light or compress the pressed control. Give mode art, stage faces, icons, action buttons and tray pickups their own motion. A short cyan or gold ring and sparks mark activation even when a fast tap changes screens. Keep feedback decorative, clear it on interruption and suppress travel under reduced motion. Preserve immediate input, even during a deal or clear.
- **AC24** Give Restart, Level passed, Level failed and Campaign complete distinct headline and lighting effects. Use animated rays, a trophy entrance and tile glints for Endless results. With reduced motion, suppress decorative movement, zoom, score rolls and custom map coasting. Retain readable totals, clear feedback, outcome labels, sound preferences and usable controls.

## Board feedback and piece selection

- **AC25** The engine detects exhausted boards immediately. In both modes defer loss until one failed drag with the lifted piece center over the board. Allow any remaining piece. Taps, cancellation, lost capture and outside releases do not count. Preserve tray, score, board and streak. Wins take precedence. Keep waiting through Home and reload using an optional pending flag in Endless and active level history. Finalized losses restore directly to results.
- **AC26** Decide at refill using the board after clears and the updated score. Before 600 points exclude diagonals. From 600 points, allow at most one per new Endless tray, in either slope and length 2 or 3. If a regular piece fits, a diagonal qualifies only if some legal placement completes a row or column immediately. With N ordinary shapes and H qualifying diagonals, offer one uniformly chosen qualifying shape in a random slot outside any reserved helpful piece with probability `1 − (N / (N + H))³`. If no regular piece fits, always offer one fitting diagonal when possible. If none fits, apply AC25. Leave partial trays unchanged. Count only occupied cells.
- **AC27** On a fresh game, retry, replay or new level, fill bottom-up in multicolor groups, briefly hold a full board, then empty top-down to the true layout. Stagger tile clicks and a release sound over about 1.2 seconds. Skip on resume, restored results and reduced motion. Keep input live and cancel on pickup. Effects expose optional intro(tile) and cancelIntro().
- **AC28** Add a tile-colored splatter of bright droplets and streaks with gravity on accepted drops. Layer Good on the first single clear, Great on multi-line clears and ×2–4 and Amazing from ×5 while retaining COMBO ×N and real awards. Preserve hit stop, 800 ms cap, reduced motion, mute and preview priority.

### Optional playtest controls

- **AC29** After launch, F2 toggles an in-game panel. With `?debug` show it automatically and provide a touch button to reopen it. Tune audio, motion, lighting, visual scale and particles across views. Offer UI layout sliders for scale, X and Y offsets and opacity on the current screen. Include individual resets and layout overrides in JSON export. Apply transient settings on the next effect. Keep the panel on screen when dragged by its title with mouse or touch and on resize. Allow switching sides, hiding, resetting one group or all groups and downloading the values as JSON. Keep the default experience, mute, reduced motion, placement coordinates, game rules and save formats intact. Reset tuning on reload.

## Non-goals

The browser, Android and Windows share one game. iOS, cross-device save sync, automatic desktop distribution and gameplay redesign are outside this scope.

No ads, sharing during play, automatic posts, social integrations, analytics, accounts, leaderboards, external services, purchases, revives, power-ups, undo, rotation controls, timers, installation prompts or copied branding, artwork and sounds.

## Architecture and interfaces

Use static HTML, CSS and browser ES modules with Node tooling. The pure engine owns all legal moves. The UI owns transient pointer state and calls the engine only on release. Render the committed state first and animate from the returned event on an independent overlay. Persistence stores only committed state. Only the browser registers the service worker. Android and Windows embed their assets. Each runtime stores progress separately.

- Coordinates are zero-based [row,column] from top left. Board is 64 row-major integers, 0 empty and 1–6 palette indices. A piece is {shape,color} with a catalog ID and palette index. Each catalog entry is a normalized list of occupied offsets. Retain the single cell for old saves and replays. Include straight lengths 2–5, 2×2 and 3×3 squares, 2×3 rectangle, three-cell corner, four-cell L, T and zigzag. Include both slopes of 2- and 3-cell diagonals. Include unique quarter turns and mirrors as separate fixed entries.
- Endless state is `{version:1,board,tray,score,best,streak,over,sound}`. The UI saves optional pending: true for AC25 and adds optional `newRecord: true` when this run exceeds the saved best. Results require both that flag and score equality with best for the record celebration. Tray holds three pieces or nulls with at least one piece. Scores and streak are nonnegative safe integers, best ≥ score, over and sound are booleans. Storage key is burst-grid.v1.
- src/engine.js exports fresh(rng,best=0,sound=true), fits(board,piece,row,col), hasMove(board,tray), preview(state,slot,row,col) and place(state,slot,row,col,rng). Inject rng() in [0,1). Invalid preview or placement returns null without mutation or random draws. Preview returns {cells,rows,cols} as index arrays. Placement returns {state,event} with new state and event {cells,rows,cols,cleared,points,streak}. Each cleared entry is {index,color} before removal, including newly placed tiles.
- src/save.js exports load(storage) returning valid state or null and save(storage,state) returning success boolean. Validate structural data against the shared catalog. At startup the UI also rejects completed lines or a move-availability mismatch. Both pending and finalized losses require a blocked board.
- src/save.js accepts injected synchronous getItem(key) and setItem(key,value) storage. Only the browser adapter accesses localStorage and handles denied access.
- src/audio.js exports createAudio() returning play(event), setSound(enabled) and dispose() methods. The browser audio adapter also supplies `intro()`, `cancelIntro()`, `menu(active,volume=1)`, `hover()`, `locked()`, `click()`, `pickup()`, `returnPiece()`, `deal()`, `almost()`, `levelWin(final)`, `fail(delaySeconds)`, `tally(progress)`, `impact()` and `victory()`. Initialize Web Audio lazily after user interaction. src/effects.js exports createEffects(overlay,audio) returning {play(event),setSound(enabled),intro(tile),cancelIntro(),dispose()}. Forward audio calls to the injected adapter. The board-sized overlay uses browser animation APIs. Use #score in Endless and #line-progress in Levels as the active feedback target. Render only the active target before creating effects. Derive line count from event.rows.length + event.cols.length.
- src/platform.js exports createPlatform() returning {storage,createAudio,sharePng,savePng,haptic,onVisibility,registerOffline}. sharePng(blob) resolves to shared, canceled or unavailable. savePng(blob) downloads only on request. haptic(kind) accepts placement, clear or combo. onVisibility(callback) reports a visible boolean and returns unsubscribe. registerOffline() is best effort.
- src/main.js exports mount(root,platform) returning a cleanup function. It coordinates views, input, save scheduling, PNG rendering and feedback. src/browser.js registers offline support and mounts the game once the opening clip ends, is skipped or fails. Only this entry point selects the platform. sw.js precaches local assets, handles scoped same-origin GETs and removes only obsolete Burst Grid caches.

- src/engine.js exports `startLevel(id,legacy=false,layout=legacy?1:3)` to create a run and `playLevel(run,slot,row,col)` returning {run,event} or null on invalid play. Run extends the base game state with id, legacy, layout, moves (placement history), lines, target and status (playing, won, lost). Use originalLevels for layout 1, layoutTwo for 2 and LEVELS for 3. Use fixed trays even if blocked. src/save.js exports loadLevels(storage) and saveLevels(storage,data) for structural storage. UI handles replay validation.

## Android release

**Status** · Owner approved AND1–AND6, com.santoodev.burstgrid, local upload key generation and Google Play distribution. Free in all available countries. Intended for children ages 6 and up, teens and adults. Review Families compliance and actual age suitability before filing. Follow the [light-to-hard work plan](ANDROID.md) and keep the browser contracts above intact.

| ID | Acceptance condition |
| --- | --- |
| AND1 | Install the local APK and cold-start in airplane mode with the PC off. The packaged assets support both modes and all 50 stages. A failed intro still reaches Home. |
| AND2 | Reuse the existing rules, scoring, rendering and save schemas. Preserve progress and preferences across restart and an in-place upgrade. Browser data remains separate. |
| AND3 | Respect cutouts, system bars, rotation, reduced motion and mute. Back dismisses transient UI before leaving a run. Backgrounding cancels input and audio without committing an extra move. |
| AND4 | Share the existing Endless PNG through the Android chooser with no forced download. Cancellation retains results. An unavailable share offers a preview with an explicit save action. |
| AND5 | Release builds load the approved layout and tuning without exposing the debug panel via F2 or query strings. Include no development host, test fixtures or signing secrets. |
| AND6 | Deliver an installable test APK, then a signed release AAB and the [release record](ANDROID.md#release-handover). Check Play requirements and obtain owner approval before distribution. |

## Savepoints and verification

| Stage | Phone preview |
| --- | --- |
| Starting point | `2ab0b14` preserved the LAN preview and previously untested game changes. |
| S1 | `eae6693` through `2af23bb` recorded contracts, scoped assignments and required evidence. |
| S2 | `f0418560abd72bf59baed869252229d05700eb68` recorded independent tests. The baseline had 66 passes and five expected behavioral failures. |
| S3 | `b0e2865` passed 71 of 71 tests. A fresh reviewer approved that exact candidate with no blocking issues. The pipeline promoted it to main. |
| Feedback S2 | d0e12aa recorded five expected failures out of 73 tests. |
| Feedback S3 | fb57f64 passed 73 of 73 and independent review. |
| Diagonals S2 | 53634d9 includes an isolated-hole fixture for dot rescue. |
| Diagonals S3 | 4e93a02 passed 82 of 82 and independent review. |
| Focused changes | `0b7970f` adjusted music and clear rewards. `d8c68a1` separated the artwork. `6bba391` added the movie. `4fd999e` enlarged the mode art. `6c5e2be` added the looping logo. |
| v25 | `beb3b72` changed launch controls, single tiles, diagonal eligibility and campaign replay. No test run for this savepoint. |
| v27.2 | `8aa5f0b` includes tuning, sharing and locked-island feedback. `0d2f649` adds the two-part intro, icons and listing previews. |
| Android 1.0 (1) | `6fb7467` (tag `v1.0.0-1`) generated the debug APK and the signed bundle published to closed testing. Device checks remain open. |
| Windows 1.0.0 | `d0b2760` generated the unsigned portable EXE and per-user installer. The verification run passed 134 checks and failed two. |
| Human Checkpoint 2 | Pending feedback on the updated physical-phone experience. |

The first browser cycle completed Human Checkpoint 2 at `checkpoint-2-87b26e9` with 64 tests. Keep this tag for historical comparison. The newer S3 tag identifies the phone build. After the 2026-12-18 authorship rewrite, every hash in this table was updated to its rewritten commit. The local `checkpoint-2-*` and `S3-verified-*` tags were moved to the matching commits and keep their original names.

See [AGENTS.md](AGENTS.md) for engineering rules and the [acceptance checklist](.agents/acceptance.md) for review. The [kickoff plan](.agents/kickoff-tasks.json) describes completed scopes. The phone feedback assignments are complete. Use [workflow selection](AGENTS.md#choose-the-workflow-by-scope) for future changes. Define fresh assignments only for full pipeline work.

## Match-3 mode (Checkpoint 1 approved)

Integration of the owner's Match-3 Gameplay Specification v1.7 (13 pages, kept outside the repository). Add a third Home option, **Match-3**, with one replayable board titled **LEVEL 1**. The existing Endless and Levels rules, saves, unlocks, scores and replay formats stay intact. Keep the public interaction preview unchanged. Where v1.7 gives exact values, they are prototype settings and are reproduced here.

### Identity

Match-3 is a separate mode that lives beside Burst Grid and reuses its shared assets: the sky, the round Home, Sound and Restart buttons, the shared sound setting, synth and mixer, and the italic `system-ui` HUD style. The board sits in a strong blue frame with a quiet navy checkerboard, as in the owner's mockup.

**Home stays exactly as it is.** Do not move, resize or restyle the Burst Grid logo, the Endless and Levels labels, outlines or buttons. Match-3 is reached from a round button, `button.round[data-action="match3"][aria-label="Match-3"]`, with a three-disc icon. It sits under the music button in portrait and beside it on wide screens. The painted label `art/match3.png` is kept in the repository for the planned Home redesign but is not used or shipped yet.

**Code separation.** All Match-3 code lives in `src/match3/`: `engine.js` (rules), `view.js` (screen), `audio.js` (cues), `index.js` (host adapter) and `match3.css` (styles). Nothing in `src/match3/` imports Burst Grid game modules. The host passes shared services in. Burst Grid keeps only a thin set of hooks in `src/main.js`, a one-argument extension point in `createAudio(extend)`, and asset lists in `index.html`, `server.js`, `sw.js` and the stage scripts.

### Board and turns

- M3-01. **Deal.** 8 columns × 7 rows (56 cells). Start at 0 / 600 with 20 moves. Families and weights: violet flame 22, orange moon 22, lime star 22, cyan note 22, pink hourglass (gold) 12. All tiles spawn at tier 1. Use injected randomness. Reject boards with a starting match and require at least one legal drag. On first open, Replay, Retry and confirmed Restart, the actual deal rises bottom-up with slight overshoot, holds briefly and settles top-down within 1,100 ms. The deal plays the shared Burst Grid `intro()` sound. Input can reveal it immediately and then calls `cancelIntro()`. Reduced motion skips the wave and its sound. An injected existing state renders directly.
- M3-02. **Drag.** Pick up anywhere in a cell's square, including its corners. A press lifts the disc 5%. A tap without travel is free. The held disc follows the pointer freely. While the pointer is in the origin's row or column, preview the insertion there. The destination snaps at cell midpoints and each preview is rebuilt from the saved board. Outside both lanes, keep the origin gap and restore the neighbors. The player may enter the other lane directly. Returning to the origin clears the preview. Displaced neighbors ease into their slots in 85 ms with a fast start and gentle finish, and retarget from their current position when the direction changes.
- M3-03. **Insert and validate.** Inserting moves the held disc to the destination and shifts each crossed disc one cell toward the origin. Highlight every qualifying line in the preview. A nonmatching drop restores the saved board in 140 ms with a soft low thud. A release outside the grid, a tap, an off-lane release, cancellation or losing focus restores the board silently. None of these cost a move, score or refill.
- M3-04. **Commit.** A valid release locks input and, in regular play, spends one move. Lines are horizontal or vertical runs of three or more of one family, regardless of tier, including runs formed by displaced discs. Diagonals and separated groups do not qualify. Same-family runs that share a cell merge into one group and the shared cell counts once. Parallel runs without a shared cell are separate groups. All groups in a wave resolve together.
- M3-05. **Score.** Flat scoring with no wave multiplier: tier 1 pays 10 and tier 2 pays 20 per cell. Gold pays no points. Each distinct gold group adds one move instead, including in cascades. A gold-only turn spends one move and returns it, and both changes are shown separately. Score the original discs before creating upgrades.
- M3-06. **Upgrade.** A non-gold group of four or more cells pays every cell and leaves one tier 2 disc of its family. In wave 1, place it on the drop cell if it is in the group, otherwise on an intersection cell, otherwise on the lowest then leftmost cell of the group. In later waves, use an intersection, otherwise the lowest then leftmost cell. Tier 2 is the cap. Gold is always tier 1 and never upgrades.
- M3-07. **Cascades.** After clearing and upgrading, surviving discs fall straight down keeping their order. Replacements spawn from above as tier 1 discs. Scan again after settling. Each further wave is free.
- M3-08. **Result check.** Check the target after each wave. When a wave takes the total to 600 or more, latch the win once. Finish the remaining waves of that turn. Below the target, wait for every wave and refund before checking moves. If moves remain, play continues. At zero moves below target, the round fails. Once the final rewards settle, keep the score in the HUD. Show the shared "Out of moves" status over the board for 1,100 ms with the Levels failure cue. Fade in the shared lost dialog over 115 ms, then play the near-miss cue and run the heading entrance. Reduced motion uses a static banner for the same duration and a 1 ms reveal. The dialog contains only "LEVEL FAILED", green Retry and blue Home. Example: at 500 / 600 with one move, a turn clears three violet tier 1 and one violet tier 2 for 50 points, then the next wave clears three lime tier 1 for 30 points and a gold group for one move. Play resumes at 580 / 600 with one move. Starting at 520 would reach 600 and win without the logo.
- M3-09. **Shuffle.** If play continues and the settled board has no legal drag, shuffle for free. Keep every disc's family and tier, and reject boards with a match or without a legal drag.

### Victory and results

The owner removed Overdrive and its three-second free play from this version. Reaching the target ends the level.

- M3-10. **Clear cue.** When the win latches, play a jackpot: a latch and three reel stops, two bright octave chimes a fifth apart ("ting ting!") with stereo echoes, then coins scattering left and right. It is a pre-rendered stereo sample in `src/match3/payoffs.js`. Sweep a gold highlight across the full bar, reveal a checkmark and clear any low-move warning. The board stays visible while the winning turn's cascades finish. Input stays locked.
- M3-11. **LEVEL PASSED!** After the winning turn settles, play the victory flourish. Use Burst Grid’s won dialog, gold title, glow, rays and stacked buttons. Show only the heading "LEVEL PASSED!", Replay, disabled Next and Home. No numbers or statistics appear in the dialog. The HUD retains the final total and goal.

### Interface and motion

- M3-12. **HUD.** Under the "LEVEL 1" title in Burst Grid level lettering at 8cqw, the score bar and Moves sit side by side. The bar fill is a rainbow gradient clipped to exactly min(displayed score / target, 1), so 300 / 600 is 50%. The gradient loops violet, cyan, lime, yellow and orange over six seconds, even while the value holds still. The empty track is dark, and the centered white "score / target" digits are outlined.
- M3-13. **Low moves.** At 3, briefly enlarge the number and make its frame amber. At 2, pulse the border once per second. At 1, keep only the numeral, slightly enlarged, with a pulsing double red border. No text or sound. At 0, show "Resolving…" until rewards settle. Recompute after every refund. Red is reserved for this warning.
- M3-14. **Tokens.** Square cells with discs 88% of the cell width and open corners. Use the painted Burst Grid palette, beveled rim, bright upper-left glint and lower-right reflection. `art/match3-discs.png` is a transparent 5 × 2 sheet of 128 px cells. Columns are violet flame, orange moon, lime star, cyan note and a hot-pink hourglass. Rows show tier 1 and tier 2. The hourglass repeats because it never upgrades. It is not a disc: it has no round rim, gloss or ring, and its shadow and highlights follow its silhouette. Its flying emblem is an hourglass in #ff0088. Keep the tinted relief emblems and dark contact shadow. Discs stay stationary at idle while a diagonal sheen crosses the columns in staggered phases every eight seconds. The shared glowing frame carries two moving edge lights. Reduced motion keeps the static glints and frame without the sweeps or moving lights. Tier 1 shows one large emblem. Tier 2 keeps the same disc and colour and shows a cluster with one dominant shape and two accents. Flame: a diagonal main flame with a wisp high left and one low right. Moon: three crescents in a loose triangle, the largest low left. Star: a broad star with two smaller stars stepping up the right edge. Note: the beamed pair with one small note above left and one below right. The extra-move tile shows no letters. The upgrade appears with accents 45 ms apart and a small settling bounce, finished within 220 ms. Reduced motion shows the whole cluster at once. Clusters must be identifiable at 40 px.
- M3-15. **Selection.** Hovering or touching a token lights its entire row and column with translucent cool-white bands at 14% opacity and a fine pale edge. The bands sit beneath the tokens, overlap brightly at the start cell and are clipped to the board. On press, they anchor to the origin for the whole drag. They clear on release or cancel. Hover resumes only on pointer movement, and the bands hide during cascades. A hovered token gets a fine pearly rim that fades in over 90 ms and out over 100 ms. At a 40 px disc that is a 1 px stroke, a soft 2 px halo and a brighter curved glint upper left. While held, the rim moves with the disc and the bands stay at the origin. Reduced motion switches the rim instantly. There are never move suggestions. Ten seconds on an untouched board shows no arrow or hint.
- M3-16. **Clear timing.** From a valid release:
  - 0–90 ms: brighten the matched rims together. Squeeze to 90%, spring to 112%, then collapse. The family sound starts at the squeeze, and an upgraded emblem stays visible through the burst.
  - 90–230 ms: show a small point value at each paid cell, a flash and one miniature symbol per cell, plus one +1 label per gold group. Neighboring pops stagger by 25 ms.
  - 150–1,000 ms: launch the first symbol at 150 ms with the same 25 ms stagger for neighbors. Score emblems are 8cqw wide before scaling. Over 850 ms they lift gently for 150 ms, flow in a wave with less curvature near the top row and shrink over the final 150 ms. They reach the moving edge of the displayed fill, capped at the track end, then fade there for 100 ms. The arrival tone plays once per wave. Gold refunds arc to Moves in 470 ms. Reduced motion skips flights.
  - 180–540 ms: the refill overlaps the flights. Each disc falls for 100 ms plus 30 ms per row, then settles with a short bounce. Scan after the last disc settles, never waiting for decorative tails.
  - On arrival, pulse the destination once per wave and roll the digits and fill together over 240 ms.
- M3-17. **State over effects.** Rewards are credited in game state, wave by wave, exactly once. The display may count up behind the real score, but points are never awarded on particle arrival. The next drag unlocks as soon as the board settles, even while earlier symbols are in flight. Skipping or disabling effects must leave every outcome identical. Reduced motion uses static outlines and short fades.

### Sound

- M3-18. Use one explosive sound per wave, all synthesized and subject to the shared mute and mixer:
  - Pickup: a soft sine plip rising from 420 to 760 Hz in 65 ms, without duplicates.
  - Hover tick: quiet, played instantly when the pointer enters a new cell.
  - Deal: the shared Burst Grid `intro()`, cancelled with `cancelIntro()` when input skips the deal.
  - Invalid drop: a muted 180 to 70 Hz "bup" in 120 ms, synced to the snap-back. An outside drop is silent.
  - Every wave: the shared Burst Grid blast (crack, debris and low thump), a placement thunk on the first wave, growing with group count, upgrades, refunds and cascade depth.
  - On top, each distinct colour in the wave adds its own signature. None of them falls in pitch. Flame: a fast rising flare. Moon: a rounded upward knock with a long glass harmonic. Star: three high sparkles. Note: a separated plucked major third. Hourglass: a rising reward chime.
  - A refund adds a bright ping when the +1 reaches Moves.
  - The fifth wave of one turn's chain also plays the ultimate sound once: a huge hit, a rising charge, a bright power-chord stab and a shimmering tail.
  - Tier 2 adds a softer octave layer. Consecutive waves rise one semitone each, up to +3.
  - Each wave shows Burst Grid's praise label with the same classes and animation: "Good!" for a single group in the first wave, "Great!" for other waves up to the third, "Amazing!" from the fourth wave. Reduced motion shows no label.
  - A soft bubbling sweep follows each score flight for 850 ms. At most two sweeps play at once, and the gold chime has priority.
  - Also: score arrival, clear chord, a victory flourish and the shared Levels fail(0) and almost() cues for M3-08. All respect mute.
  - Every outcome must still read clearly with audio muted.

### Shared contract (S1)

- **Engine** `src/match3/engine.js` is pure and deterministic. It never reads the clock, `Math.random` or the DOM, and never mutates its inputs. Cells are row-major indices `row*8+col`. A disc is `{family,tier}`. Families are `0` flame, `1` moon, `2` star, `3` note and `4` gold. To draw a family, compare `rng()*100` with the cumulative weights `[22,44,66,88,100]`.
- **State** `{version:1,board,score,moves,target:600,phase,secured}`. `phase` is `'playing'`, `'complete'` or `'lost'`.
- **Exports** `ROWS=7`, `COLS=8`, `TARGET=600`, `MOVES=20`, `WEIGHTS=[22,22,22,22,12]`, `fresh(rng)`, `shift(board,from,to)`, `findGroups(board)`, `hasLegalMove(board)`, and `release(state,from,to,rng)`.
- **`shift`** returns a new board with the disc at `from` moved to `to` and the crossed discs shifted one cell toward `from`. It returns `null` if `from===to`, if the cells are not in the same row or column, or if either index is outside 0–55. This one function serves drag previews and `hasLegalMove`.
- **`findGroups(board)`** returns the merged groups `{family,cells,intersections}`, sorted by their smallest cell, with `cells` ascending. `intersections` lists the cells that are in both a horizontal and a vertical run of the group.
- **`hasLegalMove(board)`** is true when some `shift` between two cells of one row or one column yields at least one group.
- **`release(state,from,to,rng)`**
  - An invalid release returns `{valid:false,state}` with the same state object. Invalid means `phase` is `'complete'` or `'lost'`, or `shift` returns `null`, or the shifted board has no group.
  - A valid release returns `{valid:true,state,waves,secured,shuffled}`. It subtracts one move before wave 1.
  - Each wave is `{groups,points,refunds,board}`. Each group is `{family,cells,points,gold,created}`. `created` is the upgrade cell or `null`. `board` is the board after clearing, upgrading, gravity and refill.
  - `secured` is true only on the release that first latches the win.
  - After the last wave: a secured run becomes `'complete'`. An unsecured run with zero moves becomes `'lost'`. Otherwise, if the board has no legal drag, it is shuffled and `shuffled:true`.
- **Refill order.** Process columns left to right. In each column, after gravity, fill the empty cells from the bottom-most empty cell upward, drawing one family per cell.
- **Shuffle.** Fisher–Yates using `rng`, repeated until the board has no group and has a legal drag. `fresh` redraws the whole board until both hold.
- **View** `src/match3/view.js` exports `mountMatch3(container,{audio,sound,rng,reducedMotion,state})` and returns `{pause(),resume(),setSound(on),restart(),dispose()}`. It drives time only through `requestAnimationFrame` and `performance.now()`.
  - It starts from the optional engine `state`, otherwise from `fresh(rng)`. Restart, Retry and Replay deal `fresh(rng)`. It uses `rng` only for `fresh` and `release`, in that order of events.
  - HUD text: `.m3-score` reads `"<score> / 600"` with the displayed score, and `.m3-moves` shows the move count with `data-left` set to the actual moves left. Once effects settle, the displayed score equals the state score.
  - Markup: the `.m3` structure in style.css, with `.m3-board[aria-label="Match-3 board"][tabindex="0"]` and tokens `.m3-token[data-cell][data-family][data-tier]`.
  - Panels: the loss panel has "LEVEL FAILED" with no numbers, Retry (`data-m3="replay"`) and Home (`data-action="home"`). The win panel has "LEVEL PASSED!" with no statistics, Replay (`data-m3="replay"`), a disabled Next and Home (`data-action="home"`).
  - Keyboard: the focus cell starts at cell 0. Arrows move it, Enter or Space picks up, arrows move the held disc along its row or column, Enter releases and Escape cancels for free.
- **Saves.** Only Endless saves. Match-3, like Levels, has no save of its own.
- **Host adapter** `src/match3/index.js` exports `match3Button()` (the Home button markup) and `openMatch3(container,{createAudio,sound,reducedMotion,rng})`. It creates the cue-extended audio, mounts the view and returns `{pause,resume,restart,setSound,dispose}`.
- **Integration** `src/main.js` opens a `match3` screen for `data-action="match3"`, with a header holding Home, the "LEVEL 1" title, Sound and Restart.
  - Restart uses the existing "Restart?" modal and calls `restart()`.
  - The view is disposed on Home, paused when hidden and resumed when visible. Sound changes are forwarded.
  - Menu music is off during play. Android Back reaches the `data-action="home"` buttons as it does today.
  - Leaving Match-3 discards the run. It never touches `burst-grid.v1` or `burst-grid.levels.v1`.
- **Audio** `src/match3/audio.js` exports `match3Cues({tone,withAudio,blast,effect})`. `effect(pcm,at,level,rate)` plays a cached stereo buffer through the shared effects bus. Passed to `createAudio(match3Cues)`, it adds these methods: `m3Hover()`, `m3Pickup()`, `m3Thud()`, `m3Wave(wave,groups,families,special,tier2)`, `m3Bonus(wave)`, `m3Ultimate()`, `m3Sweep()`, `m3Arrive()`, `m3Chord()`, `m3Victory()` and `m3Fail()`. They obey `setSound(false)` and the existing mixer, with peaks below 1.
- **Not in v1:** Overdrive and timed free play, move hints, Match-3 saves or records, more boards, sharing and campaign links.

### Verification before release

Test with seeded refills and an injected clock. Keep the suite lean: one focused test per behaviour, small hand-built boards, no long simulations or exhaustive sweeps, and browser tests only where the DOM matters. Cover:

- multi-cell shifts both ways, off-lane recovery, axis changes, rejection and free cancellation
- intersection scoring and tier placement in waves 1 and 2
- gold-only turns, zero-move refunds and the 500 → 580 example
- no-move reshuffles, simultaneous victory and refund, and the 660-point win example
- the same outcome with effects on, reduced and skipped

Verify hover and touch at narrow and wide layouts, audio on and muted, reduced motion, the no-hint check, offline loading and both existing modes. Follow the full pipeline in AGENTS.md and .agents/acceptance.md.
