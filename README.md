# Afterimage

**A single-player co-op puzzle platformer in eight single-screen chambers.** Every time you fold the timeline, the self you leave behind comes back to help.

![Afterimage — title screen](docs/screenshots/title.jpg)

You cannot stand on two plates at once. But the archive remembers every attempt: fold the timeline with `R` (or fall), and the run you just made becomes an **echo** that replays beside you, holding plates, waking relays, riding slabs and shoving reliquaries out of the way.

Afterimage runs entirely in the browser: no backend, no accounts, no network calls, and no external art or audio files. Visuals are drawn procedurally with Phaser 3 and Canvas, and the soundtrack and sound effects are synthesised live with WebAudio.

| | |
|---|---|
| ![Chamber select](docs/screenshots/chambers.jpg) | ![Chamber VIII with three echoes at work](docs/screenshots/echoes.jpg) |
| ![Scorecard](docs/screenshots/scorecard.jpg) | ![Finale verse](docs/screenshots/finale.jpg) |

## Run it locally

Requirements: **Node.js 20.19+ or 22.12+** (Vite 8's minimum; developed on Node 24) and npm.

```bash
npm install
npm run dev      # Vite dev server at http://127.0.0.1:5173
npm run build    # type-check + production build into dist/
npm run preview  # serve the production build at http://127.0.0.1:4173
```

The production build uses relative asset paths (`base: './'`), so `dist/` can be dropped into any static host or subfolder as-is.

## Controls

| Action | Keys |
| --- | --- |
| Move | `A` / `D` or `←` / `→` |
| Jump | `Space`, `W` or `↑` — hold for height, release early to cut the jump short |
| Fold the timeline (leave an echo) | `R` |
| Clear the timeline (erase echoes, restart the clock) | `Backspace` in play, or from the pause menu |
| Pause / resume / back | `Esc` |
| Confirm / advance | `Enter` in menus, on the scorecard and at the finale |
| Mute / unmute anywhere | `M`, or the **Sound** button in the HUD |

Every menu, overlay and dialog also works with the mouse, including the settings sliders and toggles. Focus moves to the primary button whenever a dialog opens, so `Enter` and `Esc` alone are enough to move through the whole game.

### Touch controls

On phones and tablets the game shows on-screen controls during play: **Left** / **Right** pads (hold to move), **Jump** (hold for height), **Fold**, and **Clear**. They are multi-touch, so you can hold a direction and jump or fold at the same time, and they only appear on touch devices — desktop play keeps the keyboard layout. Rotating to landscape is recommended for the largest controls; a hint reminds you in portrait. Menus, dialogs and the HUD buttons work by tapping.

Movement has a few quality-of-life details under the hood: 6 ticks of coyote time, a 7-tick jump buffer, and variable jump height (ascending gravity is lower while jump is held). You can steer in the air, and stepping off a ledge never eats a jump press.

## How the echoes work

- **An attempt is one timeline.** Each attempt starts at the chamber's spawn with every switch, reliquary, slab and veil in its initial state, and runs on a fixed 60 Hz clock. The clock starts when you enter the chamber and only stops when you pause.
- **Folding records the attempt.** Pressing `R` ends the current attempt and commits everything you did since spawn as an echo. Falling into a hazard or a pit does the same, and also counts as a fall. Either way you respawn immediately and the next attempt starts at tick 0.
- **Echoes replay on the same clock.** Every echo repeats its recorded path from tick 0 of the new attempt, in real time, as a cyan figure. When its recording ends it settles where it stopped and stays there for the rest of the attempt. Echoes are never solid and cannot be hurt.
- **What echoes can do:**
  - **Plates** carry weight from you, a reliquary, or any echo overlapping them. Plates power their channel while held.
  - **Relays** toggle when you touch them, and toggle again at the same tick whenever an echo's replay crosses them.
  - **Veils (gates)** open while their channel is powered and are solid until they are at least half open. A closing veil never shuts on you or a reliquary; it waits at its last open frame until the doorway is clear.
  - **Reliquaries (crates)** can be pushed by walking into them. Echoes shove them too if their recorded path runs into one.
  - **Slabs** of the oscillating kind keep their own clock; channel-driven slabs travel while their channel is powered and carry whoever stands on them.
- **Capacity is finite.** Each chamber holds a fixed number of echoes. Folding once more when the chamber is full dissolves the oldest echo, with a short notice.
- **Reaching the exit** (the arched light) with the way open completes the chamber. Par echoes is what a tidy solution needs, not a requirement; any number of folds and falls gets you through, with a lower score.

Clearing the whole timeline (`Backspace`, or **Clear timeline** in the pause menu) removes every echo, resets both tallies and restarts the chamber clock. **Restart attempt** in the pause menu only resets your current run, without recording it, and keeps the clock and echoes running.

## The eight chambers

Four chapters, two chambers each. Every chamber is one screen: no scrolling, no camera tricks.

| # | Chamber | Chapter | Echo slots | Par echoes | Par time | The idea |
| --- | --- | --- | --- | --- | --- | --- |
| I | First Light | I · The Low Archive | 2 | 1 | 0:14 | Stand on the plate, fold, then walk through the veil your echo holds open. |
| II | Small Hours | I · The Low Archive | 3 | 1 | 0:24 | Leap to a high shelf, touch a relay that stays lit, then fold on the far plate. |
| III | The Weight of Things | II · Foundry of Small Hours | 3 | 1 | 0:32 | Leave an echo on the first plate and push the reliquary onto the second. |
| IV | Turning Hours | II · Foundry of Small Hours | 3 | 1 | 0:34 | Ride an oscillating slab over the shard floor and fold on the far plate. |
| V | Signal Bridge | III · The Glass Meridian | 4 | 2 | 0:36 | A plate slides a bridge across a breach and a second plate across it powers the exit veil; one echo must hold each. |
| VI | Counterweight | III · The Glass Meridian | 2 | 2 | 0:48 | Three plates, three veils, only two echo slots: the reliquary has to carry one veil. |
| VII | Triangulation | IV · The White Aperture | 3 | 3 | 1:04 | Three plates behind three veils, shard strips in between, and a moving slab over the second breach. |
| VIII | Afterimage | IV · The White Aperture | 4 | 4 | 1:24 | Four plates (one high above the archive), three veils and a retractable bridge. Every past self is needed. |

Chambers unlock in order. Each completed chamber keeps its best score, best time and highest grade, and the archive total is shown on the chamber select screen. Completing all eight opens the finale.

## Scoring and grades

Each chamber is scored out of **1000**:

| Category | Points | How it is earned |
| --- | --- | --- |
| Completion | 300 | Always awarded when you reach the exit. |
| Time | up to 300 | Full marks at or under par time, sliding linearly to zero at 2.2× par. |
| Finesse | up to 250 | `par echoes ÷ max(1, folds + falls)`, capped at 1. Fewer attempts than par keeps full marks. |
| Unbroken | 150 | Awarded only if you finish with zero falls. |

| Total | Grade |
| --- | --- |
| 900–1000 | **LUCID** |
| 750–899 | **ATTUNED** |
| 600–749 | **DRIFTING** |
| below 600 | **FRACTURED** |

A flawless run that folds exactly as many times as par and never falls earns 1000 and **LUCID** in every chamber. All eight chambers were solved to 1000/LUCID by the deterministic test suite.

## Settings and saved data

Settings open from the title screen or from the pause menu.

- **Music** and **Sound effects** volume sliders (default 72% / 80%).
- **Mute all sound** — same as pressing `M` anywhere; the HUD shows `Sound Off`.
- **Screen shake** — emphasise folds, falls and thresholds (on by default).
- **Reduced motion** — calmer flashes, fewer particles and drift, shorter transitions.
- **In-chamber prompts** — the teaching annotations pinned near each puzzle. Turning them off hides all hints; turning them on brings them back.

Everything is stored locally in the browser, with no cookies or network requests:

| `localStorage` key | Contents |
| --- | --- |
| `afterimage.progress.v1` | `{ unlocked, completed, records }` — highest unlocked chamber, archive-complete flag, and per-chamber `{ bestScore, bestTime, grade, completed }`. |
| `afterimage.settings.v1` | `{ music, sfx, muted, screenShake, reducedMotion, showPrompts }`. |

If storage is blocked (for example by a strict embedding sandbox), the game still runs normally; progress and settings simply last for the session. To wipe a save, clear those two keys from the browser's site data.

## Project structure

```
index.html                 page shell, frame, canvas mount and overlay layers
src/
  main.ts                  boots Phaser, attaches the scene to the UI controller
  styles.css               all UI styling, touch controls, animations and reduced-motion rules
  game/
    constants.ts           view size, physics constants, palette
    types.ts               level definitions, simulation events, stats, persisted shapes
    simulation.ts          pure deterministic 60 Hz engine + scoring (no DOM, no Phaser)
    levels.ts              the eight chamber definitions, hints and formatting helpers
    storage.ts             localStorage load/save and record merging
    GameScene.ts           Phaser scene: input sampling, simulation loop, rendering, attract loop, FX
    draw.ts                procedural sprites and level geometry
    art.ts                 generated textures (glows, grains, particles)
    backgrounds.ts         procedural backdrop dispatcher: paints one canvas texture per theme
    bg/                    backdrop painters (common helpers, archive, foundry, meridian, aperture)
    themes.ts              per-theme colour and bloom tokens
    audio.ts               WebAudio synthesised music and sound effects
  ui/
    app.ts                 screen flow, keyboard/mouse/touch input, HUD, hints, focus and dialogs
    templates.ts           HTML templates for menus, HUD, scorecard, settings and finale
tests/
  sim.test.ts              headless simulation and scoring suite (no browser needed)
  solvers.ts, bot.ts       scripted input drivers used by the simulation suite
  e2e.ts, browser.ts       real-browser end-to-end suite (headless Chrome/Edge)
docs/screenshots/          images used in this README
scripts/build-standalone.mjs  inlines dist/ into a single shareable afterimage.html
.github/workflows/deploy.yml  GitHub Pages deployment workflow
```

A few architectural notes:

- **Simulation and presentation are separate.** `simulation.ts` has no DOM or Phaser imports. It takes one `InputFrame` per fixed 1/60 s tick and returns a list of events (`fold`, `plateOn`, `gateOpen`, `push`, `complete`, …). The same inputs always produce the same events, tick for tick.
- **The UI layer is plain DOM on top of the canvas.** Menus, HUD, hints, pause, settings, the scorecard and the finale are HTML/CSS, which keeps text crisp, accessible and easy to focus. The 1280×720 frame is scaled uniformly to fit the window, with the Phaser canvas rendering underneath the HUD during play and the attract loop idling behind the menus.
- **Rendering is reactive.** `GameScene` samples held keys, steps the simulation, forwards events to audio and UI, and draws the current state with eased motion, particles, gate glow, ripples and screen shake. A demo attract loop plays behind the title and chamber select.
- **Audio is procedural.** A small WebAudio engine schedules pads, bells, pulses and noise bursts per chapter, ducks under overlays, and maps simulation events to sounds. It unlocks on the first key or click, as browsers require. Muting fades the master output.

## Testing

Two suites ship with the project. Both run from the command line and exit non-zero on failure.

### Simulation suite

```bash
npm run test:sim
```

Runs in Node via `tsx` — no browser required. It checks chamber data integrity, solves all eight chambers with scripted inputs and asserts 1000/LUCID, verifies byte-identical event streams across repeated runs (Chambers VII and VIII), and covers echo plate-holding, echoes opening veils, capacity eviction, relay toggling, echo crate-pushing, clear-timeline behaviour, hazard deaths and respawn timing, the score/grade boundaries, and sanitising of saved progress records.

Last run: **56 passed, 0 failed**.

### Browser end-to-end suite

```bash
npm run build
npm run test:e2e
```

The suite starts a local static server for `dist/` on a random port and drives it in headless Chrome or Edge with real keyboard, mouse and touch events. It covers:

- title, settings sliders/toggles, `Esc` closing (restoring focus to the opener), mute via `M` and its persistence;
- entering a muted chamber keeps the HUD sound button in sync, and any key, `Enter` or a click dismisses the intro plate;
- pause keeps keyboard focus inside its dialog (`Tab` / `Shift+Tab` wrap), and settings returns focus to the control that opened them;
- chamber select and progress display;
- a full keyboard clear of Chamber I with a fold, the scorecard, and `Enter` moving on to Chamber II;
- pausing (clock frozen, `Esc` resumes), arrow-key movement, a fold, sound toggle from the HUD, **Restart attempt**, **Clear timeline**, `Backspace` clear, settings opened from pause (focus, prompts toggle), leaving to chamber select;
- progress and settings surviving a page reload;
- a seeded four-fold keyboard clear of Chamber VIII, every finale verse, the summary tally and the return to a completed title screen;
- a mobile/touch context: touch mode detection, the on-screen controls appearing only during play, jump/fold/clear from the pads, multi-touch holds, pause/resume, the portrait rotate hint, and a full Chamber I clear using touch only;
- zero console or page errors for the whole session.

Last run: **109 passed, 0 failed** (about 90 seconds).

Notes:

- Requires a local Chrome or Edge install. The suite looks in the standard Windows install locations; elsewhere set `CHROME_PATH` to the browser executable.
- Set `GAME_URL` to test an already-running server instead of `dist/` (for example in PowerShell: `$env:GAME_URL='http://127.0.0.1:5173/'; npm run test:e2e`).
- Screenshots from each run are written to `tests/shots/` (git-ignored) for inspection.
- Headless Chrome/Edge uses the machine's GPU when available. Software rendering is far slower (a few frames per second) and can make the real-time Chamber VIII sequence flaky; prefer a machine with working GPU acceleration for this suite.
- The 1280×720 frame layout was also checked at 1024×768, 1280×720, 1366×768 and 1920×1080 for clipping, scrollbars and legibility of every screen.
- The touch layout is exercised in a landscape phone viewport (844×390) with Playwright's mobile/touch context; portrait play adds a rotate hint suggesting landscape for larger controls.
- Audio is created and driven during the browser run, but automated tests cannot judge how it sounds. It was not auditioned by ear as part of this delivery; use headphones and the two volume sliders to taste.

## Deployment

The production build is fully static. Run `npm run build` and publish the contents of `dist/`.

### GitHub Pages

1. Create a repository and push this project to its `main` branch.
2. In **Settings → Pages**, set **Source** to **GitHub Actions**.
3. The included workflow (`.github/workflows/deploy.yml`) builds with Node 22 and deploys `dist/` on every push to `main`. You can also trigger it manually from the **Actions** tab.
4. The site appears at `https://<user>.github.io/<repo>/`. Because the build uses relative asset paths, it works from a project subpath without any extra configuration.

If you prefer not to use Actions, run `npm run build` locally and push `dist/` to a `gh-pages` branch (or upload it as a Pages artifact). The same relative-path build works at a user site (`<user>.github.io`) as well.

### itch.io

1. Run `npm run build`.
2. Zip **the contents of `dist/`**, not the folder itself, so that `index.html` sits at the root of the archive:
   ```powershell
   # PowerShell
   Compress-Archive -Path dist\* -DestinationPath afterimage-itch.zip
   ```
   ```bash
   # bash / zsh
   (cd dist && zip -r ../afterimage-itch.zip .)
   ```
3. On itch.io create a new project, set **Kind of project** to **HTML**, and upload `afterimage-itch.zip`. Tick **This file will be played in the browser**.
4. In **Embed options**, use 1280 × 720 (or enable the fullscreen button and let players scale it). Keyboard, mouse and touch controls all work; phones and tablets get on-screen pads during play, and landscape orientation is recommended.
5. Optionally tick **Mobile friendly** so touch devices open the game at the right scale, and leave **Automatically start on page load** off.

### Sharing a single file

```bash
npm run build:single
```

Builds the game and inlines the entry script and stylesheet into `dist/afterimage.html` (about 1.3 MB). That one file can be sent as an attachment and opened by double-clicking, with no server or network needed; saved progress lives in the browser's `localStorage` for that file.

To share the regular build instead, send the whole `dist/` folder (or its zip), keeping `index.html` next to `assets/`. Opening `dist/index.html` directly from `file://` does not work, because external ES modules require HTTP(S); use `afterimage.html` for local double-click play, or any static host for `dist/`.

The build requests nothing from the network, so it also works on any other static host (Netlify, Cloudflare Pages, S3, a plain folder on a web server).

## Technical notes

- **Stack:** Phaser 3.90 (WebGL renderer with Canvas fallback), TypeScript 7, Vite 8. Tests use `tsx` and `playwright-core` only as dev dependencies. Runtime dependencies: Phaser alone.
- **No external assets:** backgrounds, sprites, textures, the grain overlay, icons, music and sound effects are all generated at runtime. Fonts are system font stacks (Palatino Linotype / Georgia for display, Bahnschrift / Segoe UI for UI, Cascadia Mono / Consolas for numerals), so no web fonts are fetched.
- **Determinism:** the simulation has no randomness and no dependence on frame rate. Oscillating platforms are evaluated analytically from the tick counter; echoes are sampled from recorded trajectories. That is what makes replays and the test solvers exact.
- **Persistence:** `localStorage` only; see *Settings and saved data* above.
- **Reduced motion:** both a settings toggle and the CSS `prefers-reduced-motion` media query calm the UI transitions.

Third-party packages (Phaser, Vite, TypeScript, tsx, playwright-core and their transitive dependencies) remain under their own licenses. Everything specific to Afterimage — design, code, text, procedural art and audio — is original to this project.
