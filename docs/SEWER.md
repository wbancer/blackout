# Sewer rules (build step 5)

Details behind the sewer section of [SPEC.md](SPEC.md). [S] = from a source, [D] = design decision. Every number is a named constant and meant to be tuned.

## Flow
House complete → overlay, Space → sewer under that house → climb to the house that matches the key → next house. [S] Opening the right house leads straight into it, without another overlay. No sewer after the last house. Lives, score and protection carry on. `?sewer=2` in the address starts in the sewer that leaves house 2; a new game then starts there again. `?seed=5` fixes all chance, for tests.

## Place
- Scrolls sideways; the whole height nearly fits the screen (level 1200 high, the camera follows a little). [D]
- Top to bottom: a strip of street at night with houses, 4 dry tiers, and the flooded tier with water. [S]
- A tier is 184 high: 14 of slab and 170 clear, which a full jump just fits. Slabs are one-way platforms that ladders pass through; ladders join the floors here, so left/right step off. [S from screenshots]
- Built on a grid: columns 240 wide, 20 columns per building number. From house 2 to house 4 is 40 columns and passes house 3.
- Each house on the street has a ladder up from tier 1, with its number on a sign. The player starts at the foot of the one he came from. Both ends of the sewer are closed.
- **Key [S]:** the status bar shows the number on the key and the building overhead. The matching house opens at the top of its ladder: 500 points. Any other house is locked: a barred gate at the top of its ladder, and the bar says which number the key fits.

## Walls
- Block one tier at a column boundary, from slab to slab. New and random every time. [S]
- **Not drawn until found:** a wall is found when the headlamp reaches it: same tier, on the side he faces, within 420, no other wall before it. [S] A found wall stays visible as a faint outline when out of the light. [D]
- The generator lays a route from start to goal first, with runs of 2-4 columns ended by walls and changes of tier by ladder, then adds decoy ladders and walls off the route. A route always exists. [D]
- Dead ends mean going back and trying another ladder. [S] Never more than about 6 columns of detour. [D]

## Water and raft
- From the second sewer on, one place blocks all 4 dry tiers, and only the flooded tier leads past it. [S: "in a few cases"] The first sewer has none.
- A raft drifts back and forth there at 90, waiting 1.5 s at each end. The ladders on both sides end at deck height, within its path. Climb down when it is below, ride, and grab the other ladder with Up, or jump on and off. [S]
- The raft carries the player. Touching the water kills (cause 'water'). [D]

## Headlamp
A cone of light from the helmet in the direction he faces, 420 long, plus a small glow around him. The rest is dim, not black: slabs, ladders, water, and crocodiles with glowing eyes stay recognisable, as they were in the original. Walls stop the light. [S/D]

## Crocodiles
- 170 long, 44 high, speed 110, walk along one dry tier. Walls do not stop them: they have a low gap that only they fit through. [S]
- **Only the jaws kill:** the front 55, touched from any side or from above. The rest is harmless to walk through. [S]
- Meeting one head-on: a running jump clears the jaws with room to spare; a jump from standing does not. [D, follows from the numbers]
- Overtaking one: landing on its back bounces, low by itself, as high as a full jump with Space held. That vaults over the jaws. [D]
- Turn at the ends of their beat, or after 5-9 s, but only after standing still for 0.5 s, and never within 260 of the player. [D]
- None within 700 of the start. 2 in the first sewer, about one more in each later one. [D]

## Eggs
- When a crocodile passes through a wall within 800 of the player, there is a 50% chance that it leaves an egg, at most 3 at a time. [S; chance D]
- An egg in the light for 0.6 s in all hatches: 35% a free life, 65% a flying creature. [S; numbers D]
- Free life: a floating light bulb, 8 s to catch it: a life and 500 points.
- Creature: 0.5 s of cracking and wing-flapping, then it flies along the tier at the player at 320, at head height, and is gone. Kills on touch; ducking evades it, just as with bats. [S; ducking D]

## Death
As in houses: back at the last safe spot on a dry tier after 1 s, 2 s of protection. Causes: 'croc', 'creature', 'water'. Water kills in spite of protection, like a fall.
