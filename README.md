# Burst Grid

An ad-free, untimed puzzle for browsers, Android and Windows featuring **Burst Grid** (Endless and 50 Levels on a scrollable crystal-island map) and **Burst Match** (8×8 Match-3 with playable Endless mode, 50 progressive levels across 5 chapters, and scaling extra-move hourglasses, integrated directly into Home via edge arrow, swipe, or keyboard Left/Right). Runs and audio preferences are stored locally.

For private-network preview, run `npm start -- YOUR_PRIVATE_IPV4` and open the displayed address on the same subnet. The HTTP preview can download the PNG directly and does not provide the HTTPS offline experience.

**Current browser preview** · v28. See the [handoff](HANDOFF.md) for local changes and verification status. The last independent release sign-off (S3) applies to v28 at `95f5a86`.

## Windows

Run `npm run windows:dev` for live reload or `npm run windows:build` for the offline EXE and installer. See [Windows setup and updates](WINDOWS.md).

## Android and Google Play

**Live on Google Play:** Android 1.0 (1) in closed testing (Alpha), built from tag [`v1.0.0-1`](https://github.com/santooms/block_blastt/tree/v1.0.0-1). `main` contains newer work that is not yet live. See [builds and phone checks](ANDROID.md), [Play Store status](PLAY_STORE.md) and the [publishing guide](GOOGLE_PLAY_GUIDE.md). The [privacy policy](https://santooms.github.io/burst-grid-privacy/privacy.html) is hosted separately. See [Git, versions and releases](AGENTS.md#git-versions-and-releases) for how live versions are tracked.

## Run locally

Use Node.js and npm. The browser preview ran with Node 20.18. Use Node 22 for Capacitor. Start the local server with `npm start` and open [Burst Grid](http://127.0.0.1:4173/). The game uses bundled assets and browser ES modules. It needs no build step. A service worker caches the game after installation on localhost or HTTPS, including when hosted under a subdirectory. Both opening videos are optional and outside the offline cache. If either cannot load, the game opens the menu.

For development, run `npm ci` and use installed Chrome or install Chromium with `npx playwright install chromium`. Run `npm run lint` for syntax checks and `npm test` for the suite. See [engineering rules](AGENTS.md) and the [acceptance checklist](.agents/acceptance.md) for candidate verification and promotion.

## Live playtest controls

The panel is available in the browser and Windows development window only. After the intro, press **F2** to open or hide the panel. On a phone, append **?debug** to the game URL, for example [local playtest](http://127.0.0.1:4173/?debug). That opens the panel automatically and leaves a **Tune** button when hidden. Drag the **Playtest** title with a mouse or finger to reposition the panel. Use **⇄** to switch sides or **Hide** to uncover the board.

Choose **UI layout** and pick a visible element to tune its scale, X and Y offsets and opacity. The list updates as you navigate. **Reset item** restores just that element. **Save JSON** includes layout overrides.

Other groups include Audio, Motion, Lighting, Scale and Particles. Music plays only on Home and the map. The speaker and reduced-motion preference still apply. Continuous changes appear live. In Endless or a level, select **Motion** or **Particles** to preview a placement, clear or combo without changing your run. Hiding the panel cancels the preview. Reset a group or all controls to compare with defaults. **Save JSON** downloads the current values for reference. Reloading resets tuning and keeps your game saves.

## Play and resume

- The 3-second intro and 10-second transition play automatically. Tap anywhere to skip the current video. Two quick taps skip both. Android plays both with sound. On web and desktop, videos start muted unless you tap to skip the intro, which enables sound for the transition. Its audio fades over the final 1.5 seconds. Returning Home goes straight to the menu.
- Drag with a mouse or finger. The touch preview floats above your finger. Lit lines show what will clear. Try any piece. Invalid drops return to the tray.
- Endless opens with two three-cell bars and a pair that can fill a line together. Below 600 points, refills use simple shapes. Below 1,250, the game replaces pieces that cannot fit when a regular shape can play. From 1,250 the game still rescues blocked deals. Each refill prioritizes an immediate clear if possible, favoring multi-line scores and nearly finished lines. Otherwise it looks for a piece that can leave a single hole.
- New games have no single-cell pieces. At 600 points and above, a fresh Endless tray can include one two- or three-cell diagonal in either direction. It must be able to clear a line immediately or be the only type of piece that fits. The game checks this when dealing, so later moves can change what fits.
- A placement earns five points per cell plus `50 × lines² × streak`. A valid move without a clear resets the streak. When no piece fits, try dropping one on the board to confirm the loss. Dropping it outside the board keeps your attempt. A first single clear earns **Good!**, multi-line clears and streaks of 2–4 earn **Great!**, and streaks of 5 or more earn **Amazing!**.
- Home preserves unfinished games. Leaving finished Endless results through Home prepares a fresh run with your best intact. Reloading first keeps the results available through Endless.
- Endless results offer **Share Score** for direct download on wide, fine-pointer screens. Narrow screens or a coarse primary pointer get **Share Score** via native file sharing when supported. Otherwise press and hold the poster for browser options or tap **Save image**. Canceling the sheet skips the download. [AC12](SPEC.md#continuity-and-offline-use) defines the common latest-score image.
- Existing 15-level saves carry forward. The first five levels open with interlocking pieces. Levels have line targets and unlimited retries. Drag, swipe or use the mouse wheel to browse the map. Resume continues the one active challenge. Choosing a different unlocked level replaces it.
- The music note cycles through full volume, half volume and off on Home and the map. Hovering an unlocked stage or focusing it with the keyboard gives a short sound cue. Tapping a locked stage flashes its lock and plays a rejection sound. Gameplay has effects only. The speaker mutes game music and effects. The opening sequence has its own audio. Music starts when Home appears on Android or after a video skip. If you let both videos finish on web or desktop, music starts on your first interaction. The system reduced-motion preference limits animation. Touch controls give immediate press feedback and a brief burst on activation.

## UI contract

| Surface | Hooks and actions |
| --- | --- |
| Launch | `#intro` covers the screen. Its accessible name changes from Skip intro to Skip transition during playback. |
| Entry | `#app`, Endless, Levels, Switch to Burst Match / Back to Burst Grid, unified `...` Home controls (Sound, Music, Voice, placeholder) |
| Map | `.islands`, Burst Grid Level 1–50 or Burst Match Level 1–50 (with golden Boss crowns on Levels 10, 20, 30, 40, 50), Play Level N or Resume, Home |
| Play | `#board` (Burst Grid) or `.m3-board` (Burst Match) is the 8×8 hit surface. Tray slots use `data-slot` values 0–2 in Burst Grid. Home, sound and Restart remain available. |
| Metrics | Burst Grid uses `#score`/`#best` (Endless) or `#line-progress` + meter (Levels). Burst Match uses Score + Best + Moves (Endless) or rainbow target bar + Moves with scaling hourglass refunds (`3→+1`, `4→+2`, `5→+3`) in Levels. |
| Results | Endless offers Play Again, Peek and Share Score (dedicated poster per game). Levels offers Replay/Retry and Map, plus Next level after wins below level 50 and Campaign Complete! on level 50. Both provide Home. |

Level IDs are one-based. The `LEVELS` and `MATCH3_LEVELS` arrays and board coordinates are zero-based. Burst Grid uses `burst-grid.v1` and `burst-grid.levels.v1`; Burst Match uses isolated keys `burst-match.v1` and `burst-match.levels.v1`. The music preference uses `burst-grid.music.v1`. The fresh Endless board animation uses `burst-grid.endless-opened.v1`. See [interfaces](SPEC.md#architecture-and-interfaces) for state shapes and adapter contracts.

## Menu and intro assets

| What to change | Runtime file |
| --- | --- |
| Opening sequence | [intro](art/video/intro.mp4) and [transition](art/video/intro%20transition.mp4) |
| App icon | [Original 512px Play icon](art/icons/logo.png), [web app manifest](manifest.webmanifest) and [Apple touch icon](art/icons/apple-touch-icon.png) |
| Looping transparent logo on Home and the map | [art/burst-grid.webp](art/burst-grid.webp) |
| Static logo for reduced motion or animation failure | [art/burst-grid.png](art/burst-grid.png) |
| Burst Match logo, Starlane strip and Share Score poster | [art/burst-match.webp](art/burst-match.webp), [art/burst-match-top.webp](art/burst-match-top.webp) and [art/poster-match3.webp](art/poster-match3.webp) |
| Separate mode labels | [art/endless.png](art/endless.png) and [art/levels.png](art/levels.png) |
| Scenery without lettering | [art/scenery.webp](art/scenery.webp) |

On HTTPS or localhost, use the browser’s install or Add to Home Screen action where available. Windows and phone web app shortcuts use the supplied logo. For standalone builds see [Android](ANDROID.md) and [Windows](WINDOWS.md).

Position the three foreground images independently in [style.css](style.css). The WebP loops silently at 6 fps. Keep its transparent margins for the sparks. The original green-screen MP4 is unnecessary at runtime.

When changing runtime asset paths, check [server.js](server.js), the browser shell in [sw.js](sw.js), [Android staging](mobile/stage.mjs) and [Windows staging](desktop/stage.mjs). Bump the cache suffix for changed shell content. Restart the preview server after changing its routes.
