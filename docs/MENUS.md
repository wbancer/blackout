# Menus, pause, saves and gamepad (build step 8, slice A)

Details behind "Menus" and "Controls" in [SPEC.md](SPEC.md). All of this is [D]. The rules of the game do not change: nothing in `src/sim` knows of menus, saves or devices.

## Flow
```
Title ─ Play ─────────────► game ─ Esc / Start ─► Pause ─ Continue ► game
  ├ Start from house… ────►  │                      ├ Settings
  ├ How to play              │                      ├ Start again
  ├ High scores              ▼                      └ Quit to title
  └ Settings            game over / ending ─ Space: again ─ Esc: title
```
- The address without parameters shows the title. `?house`, `?sewer`, `?ending` still go straight to the place, for tests and for trying things out. Such a game saves neither progress nor score.
- **Play** begins in house 1. **Start from house…** offers the houses already reached, the others are shown locked; score 0, 6 lives, as always. It is left out as long as only house 1 has been reached.
- After game over and after the ending, Space begins again where that game began. Esc leads to the title from both, and the words on the screen say so.
- "Start again" and "Quit to title" do not ask back; the score is kept in the list if it is good enough.

## Pause
- Esc, P or Start. Also by itself when the window loses the focus, the tab is hidden, or the gamepad in use is unplugged; never in a menu or while the game waits for Space anyway.
- Everything stands still: simulation, animations, particles, battery. The picture stays visible under a dark veil.
- Going on, the game takes up exactly where it was. Time that has passed meanwhile is not caught up.

## Look
- Drawn in the world like all else, sharp at 4K, legible from the sofa: no text below 28 units except notes, which have at least 22.
- **Title:** night over the city, and the brick building of the original with the neon sign BLACKOUT on its roof. The letters come on one by one with a flicker, windows of the city light up. The electrician stands on the roof and looks around. The menu stands clear of all that. It shares its parts with the game over screen, whose lights go out.
- **Source code:** at the upper right of the title, and only there, a line says that the game is free and open source. It is a real link to GitHub in `index.html`, not drawn in the world, and opens in a new tab. Tab and Enter reach it as well.
- **Entries:** a plain column. The chosen one is marked by a live cable to its left and brighter text, not by colour alone. Amber and magenta as in the game.
- **How to play:** one page, pictures rather than words: the actual drawings of the game (cable, sockets, live corridor, exit; what each enemy does and what helps against it; sewer, key, raft), each with one short line. Two pages if one gets crowded.
- Notes at the bottom tell the keys for the device in use.

## Handling
- Up/Down choose (from the last to the first and back), Left/Right change a value, Space or Enter confirm, Esc goes back. W A S D as well. Holding a direction repeats after 0.4 s, then every 0.12 s.
- The mouse works too: pointing chooses, a click confirms, a click on a value changes it, and the arrows beside a volume turn it down and up. The pointer is hidden while the game is being played and shown in menus once it moves.
- What is held when a menu closes does not count in the game until it has been let go. So the Space that starts the game is no jump.
- F switches full screen everywhere, M mutes (see [SOUND.md](SOUND.md)).

## Settings
| Setting | Values | At first |
|---|---|---|
| Graphics | High, Low | High |
| Screen shake | On, Off | On |
| Sound | 0 to 10 | 7 |
| Music | 0 to 10 | 6 |
| Full screen | On, Off | as it is; not stored |

They take effect at once, also in a game that is paused. `?quality=low` in the address goes before the setting, and is not stored. Low leaves out the glow of the brightest places, halves the light map, and gives the canvas at most as many pixels as 1920x1080 has, which the browser enlarges. A click on the name of a volume, or Enter, makes it one louder, and after 10 silent. Changing one of them ends the muting.

## Saves
- In the browser (`localStorage`), one entry `blackout` with a version number: settings, the furthest house reached, the high scores, and whether the hint about slow graphics was shown (see [POLISH.md](POLISH.md)).
- What is missing, damaged or of another version is replaced by the values at first, entry by entry; nothing on it may stop the game. The same if the browser does not allow storage: then all works, but is forgotten.
- A house counts as reached when it is entered.
- **High scores:** the best 5, each with score, house reached (or "all houses"), the house it began in if not the first, and the date. No names. A score of 0 is not listed. Entered at game over, at the ending, and when a game is given up. The overlay says "New best!" if it is the first in the list.

## Gamepad
- Standard layout. D-pad or left stick: move, climb, duck. A: jump and confirm. X or right trigger: wire. B: back. Start: pause.
- The stick counts from 0.5 of its way for each axis on its own, so that slanted is both. The trigger counts from 0.4.
- Keyboard and gamepad work at the same time. Hints and prompts name the keys of the device that was used last: "Jump: A" instead of "Jump: Space". They change at the first press.
- Several gamepads: each one works.
- A browser shows a gamepad only after a button has been pressed; nothing needs to be done about that.

## Touch
The controls on a touch screen, and what they change in the words: [TOUCH.md](TOUCH.md).

## Structure
- `src/input/`: keyboard and gamepad each give an `Input`, which are joined; the same goes for menu commands (up, down, left, right, confirm, back, pause). Pure mapping functions, tested without a browser.
- `src/ui/`: what the menus contain and how they react is plain data and functions, tested without a screen. Drawing is separate.
- `src/save.ts`: reads, checks and writes. Tested with a fake storage.
- `src/main.ts` only ties things together.

## Settled in slice A [D]
- **Address:** `?seed` or `?quality` alone still show the title. `?quality=low` holds until Graphics is changed in the settings; then the new value is used and stored.
- **Esc, P and Start** pause while "House complete" waits for Space as well. B does nothing while the game is being played. In "Pause", B, Esc, P and Start all go on.
- Leaving full screen with a key of the browser pauses the game: the browser keeps that press of Esc for itself.
- While the game is paused, the words over the picture ("House complete") are hidden, so that they do not stand behind the menu.
- A change in the settings builds the picture of the stage anew. Particles that are in the air at that moment are gone.
- "Start from house…" begins with the farthest house chosen. Locked houses are passed over by the keys and do not react to the mouse.
- Every screen but the title and "Pause" has an entry "Back", for those who only use the mouse.
- **How to play** has two pages, the houses and the sewer. Its pictures move. The keys stand in one line above them. The title is not drawn behind it: the page costs about as much as a house by itself.
- Of two equal scores the older one comes first, so that an equal score is no "New best!".
- When the gamepad in use is unplugged, the hints go back to the keyboard.
- Only what is held is known of a gamepad, once per frame. A press that begins and ends within one frame is lost. The keyboard tells of every press: a jump pressed again before the first frame after a menu counts.
