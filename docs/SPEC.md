# Blackout: spec and build plan

## Context

You want to play something like *Electrician* (Synapse, Atari 8-bit, 1984) at FullHD/4K. The project folder is empty, so this is a new build.

Your choices: **faithful 1984 rules with modern feel**, **crisp vector art with real lighting**, **browser game**.

All art, sound and code will be original. Nothing is copied from the 1984 game. Intended for personal use. The name *Blackout* is not that of the original; before publishing, check that no other game holds it.

Marks used below: **[S]** = from a source (Hardcore Gaming 101, Atarimania player notes, original screenshots). **[D]** = my design decision, because no source covers it. If you remember it differently, correct it.

## Game spec

### Loop
House → basement exit → sewer → next house → … → ending screen. [S]
- 8 jobs, at building numbers 1, 2, 4, 5, 7, 8, 10, 12. Skipping building 3 is [S]; the rest is [D].
- 6 lives at start [S, from screenshots]. Losing one respawns you at the last safe spot and keeps finished wiring [D].

### House level
- Cross-section of a tower, scrolling vertically. Rooms are stacked with crawl corridors between them. A live power main runs down each side. [S]
- Ladders stand free on both outer sides, a jump away from every upper floor. Jump off with Space plus a direction; jump back and hold Up or Down to grab one. Missing means falling. [user feedback, 2026-12-26]
- Later houses have two room columns with a gap you must jump. [S]
- **Wiring [S]:**
  - Hold *Wire* while moving to lay cable along the corridor.
  - Still holding it, press Up/Down at a socket to connect the lamp below or the appliance above.
  - A corridor goes live when the cable reaches both mains and every socket is connected.
- **Going live:**
  - The room below lights up, and appliances in the room above switch on. [S]
  - Vermin touching live wire are electrocuted. [S]
  - Live corridors can no longer be chewed. [D]
- **Walking TV:** powering a room's TV makes it drop into the corridor and walk left. Catch it for an extra life. [S]
- **Exit:** once every corridor is live, connect the key at the bottom to open the sewer hatch. [S]
- **Falling:** up to two storeys is survivable, more kills. [S]
- **Jump:** 90 units high (a bit more than the player) and about 200 long, just fitting the 180-high corridors. [user feedback, 2026-12-26]

| Enemy | Behaviour | Counter |
|---|---|---|
| Caterpillar | Chews socket connections, harmless to touch [S] | Stomp stuns it, then it revives [S] |
| Rat | Chews; pushes you from the front; two at once kill [S] | Kick from behind into the main [S] |
| Bat | Grabs you, drops you at a random spot [S] | Avoid; live wire |
| Spider | Kills on touch; leaves near-invisible webs that tangle [S] | Live wire only; tap left/right to break webs [D] |
| Spark | Runs along live wire and kills [S] | Duck with Down [D] |

Exact numbers: [ENEMIES.md](ENEMIES.md).

Introduced gradually: caterpillars in job 1, rats in 2, bats in 3, spiders in 4, sparks in 5, then faster mixes. [D]

### Sewer level
- Scrolls horizontally: 4 dry tiers plus a flooded bottom tier with a drifting raft. Ladders join the tiers. [S]
- Walls are placed randomly and stay unseen until your headlamp reaches them [S]. Once seen, they keep a faint outline [D]. The generator guarantees a route to the exit [D].
- Crocodiles: only the jaws kill; jump over them. [S]
- A crocodile passing a wall gap on screen may leave an egg. Lighting it hatches an extra life or a flying creature. [S]
- Your key has a building number. Only the matching house opens; the others stay locked. [S]
- Touching the water costs a life. [D]

Exact numbers: [SEWER.md](SEWER.md).

### HUD and scoring
- Same idea as the original: six KWH meter dials for score, four battery dials, lives, key number, building number. [S] Small digits sit under the dials so they are readable. [D]
- Battery drains slowly and refills with each new house. Below 20% the headlamp dims; at zero you lose a life and it refills. [D]
- Points [D]: socket 10, corridor 250, electrocution 100, rat kicked into main 150, TV or egg 500, house 1000 plus a tenth of the remaining battery (0..9999).

Exact numbers, the last houses and the ending: [GAME.md](GAME.md).

### Controls
| Action | Keyboard | Gamepad |
|---|---|---|
| Move / climb / duck | Arrows or WASD | D-pad / stick |
| Jump | Space | A |
| Wire (hold) | Shift or X | X / right trigger |
| Pause / fullscreen / mute | Esc or P / F / M | Start, -, - |

Modern feel: variable jump height, short coyote time and jump buffering, snap to sockets and ladders.

### Look and sound
- World is 1920×1080 units, drawn as geometry at the screen's native resolution, so 4K is really sharp and not upscaled. Other aspect ratios are letterboxed.
- Keeps the original's identity: grey shell, magenta wiring, green ladders, one bold colour per lit room, brick title building with a neon sign that reads BLACKOUT.
- Additions: night skyline, dark rooms that flood with warm light, glowing cable, spark particles, headlamp cone with wall shadows, water reflections, small screen shake (can be turned off).
- Sound is synthesised in code: footsteps, cable, connect, power-up swell, zaps, live-wire hum, sewer drips, and a short original title tune.

Exact rules: [ART.md](ART.md).

### Menus
Title, how-to-play, pause, settings (volume, shake, quality), game over, ending. High scores and settings are stored in the browser. You can start from any house already reached.

Exact rules: [MENUS.md](MENUS.md), and for sound [SOUND.md](SOUND.md).

## Architecture

TypeScript, Vite, PixiJS v8 (WebGL), Vitest, Playwright.

Main rule: **the simulation never imports rendering, audio or browser code.** It advances at a fixed 120 Hz from `(state, input)` with a seeded random generator, so every rule is testable without a screen. It emits events (`corridorLive`, `zap`, `lifeLost`…) that drive effects, sound and score.

```
src/
  sim/      constants, rng, types, game (house/sewer/lives/score)
    player.ts           movement, jump, ladders, falling, ducking
    house/              layout, wiring, enemies/*, tv, step
    sewer/              generate, crocodile, egg, raft, step
  data/houses.ts        the 8 houses: rooms, sockets, enemies, palette
  render/   app (scaling, camera), lighting, house, sewer, actors/*, hud, effects
  audio/    synth, sounds
  input/    keyboard, gamepad → one Input object
  ui/       title, pause, settings, gameover
  main.ts   loop with render interpolation
tests/      sim unit tests;  e2e/  Playwright smoke and screenshots
```

Wiring model: each corridor holds `laid: boolean[]` (20-unit cells between the mains) and `sockets: {cell, side, connected}[]`. It is live when all of both are true. Chewing only disconnects sockets.

## Build steps

Each step is one subagent task (Opus): failing tests first, then code. I review and run it before starting the next.

1. **Scaffold:** project setup, scripts, fixed-step loop, scaling, input. *Test:* loop timing, input mapping.
2. **Movement:** walk, jump, ladders, gaps, falls. *Test:* jump clears a gap; a two-storey fall survives, a three-storey fall kills; ladder to floor and back.
3. **Wiring and house 1:** first playable build with simple shapes. *Test:* corridor goes live only when complete; exit needs all corridors live.
4. **House enemies, TV, lives, score:** *Test:* one per behaviour in the table above.
5. **Sewer:** generator, headlamp, crocodiles, eggs, raft, keys. *Test:* 1,000 seeds are all solvable; only the matching house opens.
6. **All 8 houses, battery, ending:** *Test:* every house is well formed and can be finished by a scripted player.
7. **Final art and lighting:** characters, rooms, light map, bloom, particles, HUD dials.
8. **Audio, menus, saves, gamepad.**
9. **Polish:** difficulty tuning, performance, README.

**Checkpoint after step 3:** you play house 1 and tell me whether the movement and wiring feel right before I build on it.

Git: the folder is not a repository. With this plan approved I run `git init`, but I ask before each commit.

## Verification

- `npm test`, `npm run typecheck` and `npm run build` pass after every step.
- Playwright starts the real game, plays part of house 1 with key presses, checks for console errors, and takes screenshots at 1920×1080 and 3840×2160 that I inspect.
- A scripted player finishes all 8 houses and sewers in the simulation, proving the game can be completed (the original shipped with a bug that made it unbeatable).
- Performance target is 60 fps at 4K. This machine has a virtual GPU, so I can only measure simulation and draw cost here. **You need to confirm the frame rate on your real screen**; the quality setting lowers bloom and light resolution if needed.
- To play: `npm install && npm run dev`, open the printed address, press F.

## Not included

Famicom extras (city backdrops, thieves, power-ups), multiplayer, touch controls, level editor, desktop installer.
