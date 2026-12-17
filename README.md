# Burst Grid

Run `npm start` and open http://127.0.0.1:4173/ . Static deployment works on HTTPS including a subdirectory. For tests run `npm ci` then `npm test` with Chrome or Playwright Chromium installed.

## UI contract
Mount into #app. Use buttons with accessible names Endless, Levels, Home, Sound on/off, Restart, Play again, Share high score, Save image, Level 1 through Level 15, Resume, Retry, Map, Next level. #board is the exact 8×8 hit surface. Tray slots have data-slot="0" through "2". Mouse centers the piece. #overlay covers #board. Render #score or #line-progress and #best in Endless. Effects use #overlay and target the active metric. Level IDs are one-based and LEVELS is a zero-based array. loadLevels returns null for absent data.
