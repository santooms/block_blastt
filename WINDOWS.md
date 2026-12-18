# Burst Grid for Windows

The Windows x64 preview uses Tauri 2 and Microsoft Edge WebView2. The browser and Capacitor app keep their existing entry points. All three use the same game rules, save format, artwork and tuning defaults.

## Verification

Local candidate `d0b2760` produced the x64 binaries below. The standalone window played the intro transition, opened Endless and the level map, and returned Home. Development opened on loopback and F2 showed the panel. A separate preview check confirmed reload after CSS and JavaScript edits. Both packaging checks passed. Installer execution, in-place upgrades and native score file export remain unverified. The [handoff](HANDOFF.md) lists the broader verification failures.

## Play

- [Portable EXE](src-tauri/target/release/burst-grid.exe) runs directly. You can copy the EXE outside this project.
- [Per-user installer](src-tauri/target/release/bundle/nsis/Burst%20Grid_1.0.0_x64-setup.exe) adds a Start menu entry. If WebView2 is missing the installer needs internet access to obtain it. The game runs offline once the runtime is installed.

The preview binaries are unsigned. Windows may warn about an unknown publisher. Generated binaries are local build outputs and are excluded from Git.

## Edit and play

From this folder in PowerShell run `npm.cmd run windows:dev`. Leave the terminal running. The desktop window loads the local development server on 127.0.0.1 port 4187. Saving a change to a bundled game module, stylesheet, index page or runtime asset reloads the window, including the intro. Tap twice to skip to Home. Press F2 for live tuning. Session-only slider changes reset on reload. Edit [tuning.js](src/tuning.js) to change the defaults.

Close the window or press Ctrl+C in the terminal to stop development. Desktop development and production load different origins. Expect separate progress from the installed game, browser and Android.

## Build and update

On this PC the npm commands use the isolated tools under `%LOCALAPPDATA%\BurstGridWindows`. On another x64 PC install Node.js 22, stable Rust MSVC, Visual Studio C++ Build Tools with the Windows SDK and WebView2, then run `npm.cmd ci`. See [Tauri prerequisites](https://v2.tauri.app/start/prerequisites/).

Run `npm.cmd run windows:build` in the project root. Production embeds the assets from `desktop/dist` without the live server, F2 panel or service worker. The first build needs internet access for dependencies and installer tools.

For a new version, increase the matching versions in `src-tauri/tauri.conf.json` and `src-tauri/Cargo.toml`, rebuild and run the new installer or replace the closed portable EXE. Keep the identifier and WebView origin stable for saved progress. There is no hosted updater. Android and browser updates remain separate.
