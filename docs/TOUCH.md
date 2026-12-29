# Touch controls (step 1)

Details behind "Controls" in [SPEC.md](SPEC.md). All of this is [D]. Every number is a named constant and meant to be tuned on a real phone. The rules of the game do not change: nothing in `src/sim` knows of touch.

**The aim:** the whole game can be played on a phone held sideways, from the title to the ending, with two thumbs and no keyboard.

## When
- Touch is a third device beside keyboard and gamepad. The one used last counts: the first touch shows the controls, the first key or gamepad button hides them.
- A device whose main pointer is a finger (`pointer: coarse`) begins with touch, so that the first hints are already right.
- The controls are seen only while the game is being played. In menus they are gone, and a tap chooses, as a click does today.

## Layout
```
┌──────┬──────────────────────┬──────┐
│      │                      │  ❚❚  │
│      │         game         │      │
│      │                      │CABLE │
│  ◯   │                      │ JUMP │
└──────┴──────────────────────┴──────┘
```
- They stand at the edges of the *screen*, not of the picture, and clear of the notch. So on a long phone most of them lie on the black bars. The picture stays where it is.
- Sizes are in pixels of the page, as thumbs do not shrink with the picture: Jump 88, Cable 72, Pause 48 across, with at least 12 between them.
- See-through (40 %), brighter while pressed. On a 16:9 screen there are no bars and they cover the edges of the picture, there and in the sewer.

## Stick
- It appears where a thumb lands in the left 40 % of the screen. Before that, a faint ring at the lower left shows where to put it.
- Radius 56. The first 14 do nothing. If the thumb goes farther than the radius, the stick follows it, so that turning round is always equally short.
- The angle decides, measured from the horizontal: up to 35° only left/right, 35° to 60° both, above that only up/down. So a run does not turn into a duck by accident, but "jump and hold Up" and stepping off a ladder still work.
- It gives the same on/off directions as the keys. There is no slow walking.

## Jump
- Held longer, the jump is higher, as with Space. A tap shorter than a step of the simulation still counts.
- With the stick to one side it jumps off a ladder, as with the keys.

## Cable: a switch
- A tap turns it on, another one off. On, it glows magenta like live cable and its plug is in the socket; off, it is grey and the plug is out. So it is not told by colour alone.
- While it is on, the player lays cable wherever he walks between the mains, as if Wire were held.
- It is off at the start of each house. It stays as it is through deaths, ladders, bats and pauses.
- In the sewer it does nothing, and is not shown.
- Keyboard and gamepad keep "hold". One of them used at the same time adds to the switch.

## Down, while Cable is on
With the keys, Wire + Down never ducks. With a switch that stays on, that would be deadly under a bat or a spark. So the touch controls decide what Down means, anew in each step:

| Situation | Down |
|---|---|
| An open socket below is in reach | connects it |
| He is running, Down and sideways are both held, and such a socket is at most 80 ahead | he runs on and connects it on the way |
| Down has just connected something | nothing for 0.25 s, then he ducks |
| Anything else | ducks |

- To duck, the controls hold back Wire from the game for as long as he ducks. No gap is left in the cable: he slides at most 15 units, and a piece is 20 long.
- Up connects appliances. Where there is none in reach it does nothing, as now.
- While Cable is off, Down always ducks and Up and Down connect nothing.
- The second row is there because a socket is in reach for only 0.17 s at a run. Without it, Down a moment too early would stop him short of the socket.

## Pause and going on
- The pause button does what Esc does: it pauses, and leads to the title after game over and after the ending.
- Where the game waits for Space, a tap anywhere but on that button goes on. The lock that ignores Space at first holds for taps too.
- Whatever interrupts the page (a call, another app, a turned phone that takes the touch away) lets go of stick and Jump. Losing the focus pauses, as now.

## Words
| Where | Touch says |
|---|---|
| Bar, house | Stick: move, duck, Jump: jump / Cable on: lay cable, + Up/Down: connect |
| Bar, sewer | Stick: move, duck, climb, Jump: jump |
| Socket in reach, Cable on | Down: connect lamp / Up: connect appliance |
| Socket in reach, Cable off | Turn on Cable to connect |
| Ladder | Jump + Left/Right: jump off the ladder |
| Bat | Bat! Duck (never "Let go of Wire") |
| Waiting | Tap: down into the sewer / Tap: new game, Pause: title |
| Notes in menus | Tap to choose |

"How to play" names the touch controls in its line of keys.

## The page
- No zooming, scrolling, selecting or long-press menus over the game (`touch-action: none` and the like). The link on the title stays a normal link.
- `viewport-fit=cover`, with the controls inside the safe area.

## Structure
- `src/input/touch.ts`: from touches to directions and Jump; joined with keyboard and gamepad in `devices.ts`.
- `src/input/touch-wire.ts`: the switch and the table for Down. Gets the input and the state of the house, gives an `Input`. Applied once per step, since a socket may be connected between two frames.
- `src/render/touch-controls.ts`: the controls, as elements of the page with inline SVG. They cannot be drawn in the world, because the canvas ends at the picture. No image files.
- `src/ui/words.ts`: `touch` as a third device.

## Tests
- **Unit:** angles and dead zone; the stick that follows; two thumbs at once, let go in any order; a cancelled touch; the switch through death, pause, sewer and new house; each row of the Down table; no gap in the cable after a duck.
- **Whole house:** a scripted player wires house 1 through the touch layer, with Cable never turned off, and ducks under a spark.
- **Browser**, 844×390 with touch: from the title into the game by taps, run, jump, lay cable, connect, duck, pause, go on; controls hidden after a key; no console errors.
- **By hand**, which no test replaces: house 1 and the first sewer on a real phone. Emulated touch says nothing about thumbs, speed or Safari.

## Not in step 1
Larger hints and menu rows, "Turn your phone", "Add to Home Screen", full screen on phones, Low graphics by itself, a closer camera, vibration, moving or resizing the controls, the switch for keyboard and gamepad. Until then `?quality=low` helps a slow phone.

## Open
It has not been tried on a real phone yet.
