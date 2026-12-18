# FLAPSCAPE 3D

**A little bird. A big sky. One more run.**

FLAPSCAPE is a juicy, fully 3D take on Flappy Bird. Fly a chunky orange bird through jade-and-gold pillars, scoop up sun feathers, charge a shield, and watch the sky slide from bright morning through golden hour into a starry night.

Every run **auto-saves**, every pillar opening is a **different size**, there is a secret code that unlocks a proper set of over-powered admin hacks, and a **RESET** button lets you wipe your progress whenever you want a clean slate.

**Play online:** [https://weedjasonpigs-lgtm.github.io/](https://weedjasonpigs-lgtm.github.io/)

![FLAPSCAPE 3D title screen](screenshots/menu.png)

## Play now

No install, no build, no network needed.

**Option A — just open it**

Double-click `index.html`. That's it. The fonts are embedded, the 3D engine is bundled, and the whole thing runs offline.

**Option B — serve it locally** (recommended if your browser is strict about local files or high scores)

```bash
# from this folder
python3 -m http.server 8080
# then open http://localhost:8080
```

The game needs a browser with WebGL (a recent Chrome, Edge, Firefox, or Safari is perfect).

## Controls

| Action | Input |
| --- | --- |
| Flap | `Space`, `↑`, `W`, click, or tap anywhere |
| Pause / resume | `P` or `Esc` (or the pause button) |
| Mute / unmute | `M` or the speaker button |
| Retry | `R` on the game-over screen, or `Space` once the card appears |
| Back to menu | `H` while paused or on the game-over screen |
| Enter a code / open hacks | `C` on the title screen, while paused, or on the results screen — or tap **ENTER CODE** / **OP HACKS** on the title or pause card |
| Reset progress | **RESET** in the top bar (shown on the title, pause and results screens), then confirm the dialog |

The game pauses itself when you switch tabs or the window loses focus.

## Autosave — close the tab, come back, keep flying

- A run is saved automatically as you fly (every 1.5 seconds, plus when you pause or leave the page). Runs with no points yet aren't saved, so there's nothing to resume before your first score.
- Reload the page and a **WELCOME BACK** card shows your score, pillars and feathers. Choose **CONTINUE RUN** to restore the exact bird position, velocity, current score, shield charge, every pillar and its gap size, feather placements, and the time of day. It drops you on a "RIGHT WHERE YOU LEFT IT" pause card so you can take a breath before resuming.
- **NEW RUN** throws the save away and starts fresh. Quitting to the menu from pause also abandons the saved run. Finishing a run clears the save.
- Your personal best, mute preference, and unlocked admin hacks are stored separately and survive everything.
- Saves live in this browser's `localStorage`. Private/incognito windows may wipe them when closed.

## Reset progress

Tap **RESET** in the top bar. It appears on the title screen, while paused, and on the results screen (during a flight, pause first). The confirmation card shows exactly what you're about to lose:

- **Best score** — back to zero.
- **Saved run** — deleted, so there's no "Welcome back" prompt next time.
- **OP Hacks** — the secret code is relocked and all four hack switches are turned off.

Choose **RESET EVERYTHING** to wipe it or **KEEP MY STUFF** to back out. Resetting while paused or on the results screen drops you back on the title screen with a clean slate. Your mute preference is kept. This cannot be undone.

![Reset progress confirmation](screenshots/reset-progress.png)

## Secret codes — OP Admin hacks

![Code entry dialog](screenshots/code-entry.png)

Open the code dialog with the **ENTER CODE** chip on the title screen or pause card, or press `C` on the title, pause, or results screen.

The key isn't written down in the game. Enter the code you know and press Enter (or tap **UNLOCK**). The right code unlocks the **OP HACKS** panel and switches every hack on at once. Chips relabel to **OP HACKS**; tap one any time to reopen the panel. Hacks stay on across runs and page reloads until you switch them off.

| Hack | What it does |
| --- | --- |
| **GOD MODE** | Pillars stop hurting, the bird flies straight through them, and hitting the sea bounces you back instead of ending the run. |
| **AUTO-PILOT** | The bird flies itself using gap- and feather-aware steering. You take the credit. |
| **SCORE x5** | Every point counts five times — pillars, feathers, best score, rank progress and the speed of day/night changes. |
| **SLOW TIME** | The whole simulation runs at 55% speed, for when you want to feel like a hero. |

![OP Admin hacks panel](screenshots/admin-hacks.png)

Because hacks are saved separately from the run, you can enable them mid-flight from the pause menu, or turn them off again without losing your save. The code is checked locally in the page; this is a playful game, not a bank vault.

## How it works

- **Dodge the pillars.** Every opening is rolled at a different size — snug, normal or roomy — around the current difficulty baseline. The very first opening is generous, and early gaps get a friendly floor so new players can settle in. Pillar spacing and gap position vary too, so no two stretches of sky feel the same.
- **Collect sun feathers.** Every feather is worth **2 points** and fills one of the three pips in your feather meter.
- **Charge a shield.** Three feathers switch the meter to **SHIELD**. The next pillar you hit gets smashed instead of ending your run. You get a short ghost window afterwards, then it's business as usual.
- **Chase your best.** The top score is saved in your browser and shown on the title screen and HUD.
- **Ride the day.** Every 8 points the sky changes: **Sunny Isles → Golden Hour → Starlit Sky → and round again**. The palette, lighting, ocean, clouds and stars all change with it.
- **Fly a little faster, a little tighter.** Speed rises, the baseline gap narrows and the pillars get bolder as you pass more of them.
- **Earn a rank.** Hatchling → Sky Scout → Cloud Rider → Storm Chaser → Sky Legend. (Or unlock the hacks and let `SCORE x5` do the paperwork.)

| Day | Night |
| --- | --- |
| ![Day gameplay](screenshots/gameplay-day.png) | ![Night gameplay](screenshots/gameplay-night.png) |

![Game over screen](screenshots/game-over.png)

## What makes it feel alive

- Fully 3D world: a sculpted hero bird with a flapping wing rig, blinking eyes, a wind-blown scarf, jade pillars with gold collars, and a sky that turns around you.
- Depth and motion: perspective camera, sunlight shadows, drifting clouds, floating islands, sea stacks, a living ocean shader, stars and a moon.
- Handling: snappy flap physics, nose-up/nose-down tilt, squash-and-stretch, a speed-based field-of-view kick, near-miss callouts and camera shake on impacts.
- Juice: feather-collect bursts, shield saves, crash feathers, a splash with rings, screen flashes, floating `+2`/`+10` score popups, count-up results and a saved personal best.
- Presentation: custom Fredoka type, hand-built SVG icons, a glassy HUD, a start screen, pause card, and a medal-carrying game-over card. Fully responsive for desktop, portrait phones and short landscape screens.
- Extras: a saved-run welcome card, versioned autosave, a top-bar **RESET** button with a confirmation dialog, a secret-code system, and a four-switch OP Hacks panel with persistent settings.
- Audio: every sound is synthesized live with the Web Audio API — no audio files, no third-party services. Flaps, score pings, feather sparkles, shield shimmers, crashes and a soft wind bed. Mute with `M`.
- Accessibility touches: keyboard play, visible focus states, ARIA labels, inert backgrounds behind dialogs, `prefers-reduced-motion` support (less shake, fewer particles), and safe-area padding for notched phones.

## Screenshots

| Title | Mobile |
| --- | --- |
| ![Title screen](screenshots/menu.png) | ![Mobile title screen](screenshots/mobile-menu.png) |

| Welcome back | OP Admin |
| --- | --- |
| ![Saved-run welcome card](screenshots/welcome-back.png) | ![OP Admin hacks](screenshots/admin-hacks.png) |

## Project layout

```
flapscape/
├── index.html              # markup, icon sprite, screens, dialogs
├── styles.css              # glass UI, responsive layout, embedded Fredoka fonts
├── game.js                 # three.js world, physics, FX, audio, input, autosave, hacks
├── vendor/
│   ├── three.min.js        # three.js r160 (MIT)
│   ├── three.LICENSE
│   └── fonts/
│       ├── fredoka-*.woff2 # Fredoka variable font (OFL)
│       └── OFL.txt
├── screenshots/            # images used above
└── README.md
```

## Under the hood

- Vanilla JavaScript + three.js r160, loaded as a classic script. No bundler, no framework, no runtime dependencies to install.
- World content is generated procedurally: pillar geometry, feather extrusions, islands, clouds, sea stacks, glow textures and particle shaders.
- Gaps are rolled in three buckets (snug / normal / roomy) around a difficulty baseline that tightens with pillars cleared, then clamped to a playable range. Early gaps get a floor; the first gap is extra generous.
- Physics is a simple, dependable vertical translator: gravity `27`, flap impulse `8.1`, terminal fall speed `12.5`, with a forgiving collision radius for the bird.
- Three environment palettes are interpolated every frame in linear color space, so biome transitions are gradual rather than cutscenes.
- Autosave is versioned JSON in `localStorage`: run state every 1.5 seconds, on pause, and on page hide/unload. Restoring rebuilds pillars, feathers, the shield and the biome from that snapshot. Admin access and hack switches use their own storage key.
- Performance is kept in check with a capped pixel ratio, pooled particles, a shared geometry/material cache, and a lower-cost shadow map on coarse-pointer devices.

## Credits and licenses

- **three.js** — MIT License. © 2010–2023 three.js authors. See `vendor/three.LICENSE`.
- **Fredoka** — SIL Open Font License 1.1. © 2016 The Fredoka Project Authors. See `vendor/fonts/OFL.txt`.
- Everything else — art direction, code, sound design and copy — was made for this project.

Have fun. Try not to rage-quit before your first shield.
