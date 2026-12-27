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
- **Not drawn until found:** a wall is found when the headlamp reaches it: same tier, on the side he faces, within 420 (less with a low battery, see [GAME.md](GAME.md)), no other wall before it. [S] A found wall stays visible as a faint outline when out of the light. [D]
- The generator lays a route from start to goal first, with runs of 2-4 columns ended by walls and changes of tier by ladder, then adds decoy ladders and walls off the route. A route always exists. [D]
- Dead ends mean going back and trying another ladder. [S] Never more than about 6 columns of detour. [D]

## Water and raft
- From the second sewer on, one place blocks all 4 dry tiers, and only the flooded tier leads past it. [S: "in a few cases"] The first sewer has none.
- The barrier is one column boundary with a wall in every dry tier. On each side a ladder leads from the lowest dry tier down to deck height; they are 3 columns (720) apart, with the wall in the middle. It lies at least 5 columns from any house. Without the raft the goal cannot be reached. [D]
- A raft, 160 wide, drifts back and forth between the two ladders at 120, waiting 1.5 s under each. So nobody waits longer than about 15 s. [D] When the sewer begins it lies at the first ladder. Its deck is at the height of the missing fifth floor (`tierFloor(4)`), 10 above the water.
- Climb down when it is below, ride, and grab the other ladder with Up, or jump on and off. [S] Climbing down without the raft leaves the player hanging at the end of the ladder, safe; with Down still held he steps onto the raft when it comes. [D]
- Measured: someone in the middle of the raft can grab the ladder with Up for 2.0 s, 20 off the middle for at least 1.7 s; farther out he has to walk a bit. A jump from the ladder reaches the raft in a window of 1.7 s each time it comes or goes, a jump from its front half to the ladder ahead in one of 2.6 s. Stepping down onto it works for 2.2 s. `tests/raft.test.ts` asserts a bit less.
- The raft carries the player; he can walk, jump and duck on it. A jump keeps the speed of the raft, or stops with it: he always comes down where he took off, unless he steers. [D]
- Touching the water kills (cause 'water'), also during protection. [D] There is no way out of the water, and nothing but the raft to stand on. He sinks, and his cap floats up.
- The bar tells the way when he is at the first of the two ladders or on the raft: "Wait for the raft", "Ride across, then hold Up at the ladder". The second one needs no words for someone who has just left it behind. [D]
- The raft hangs with a ring at its mast on a rope between two posts: so it is seen to come back. A lantern on it makes it stand out in the dark. Both are on the screen from the lowest dry tier. [D]

## Headlamp
A cone of light from the helmet in the direction he faces, 420 long, shorter with a low battery, plus a small glow around him. The rest is dim, not black: slabs, ladders, water, and crocodiles with glowing eyes stay recognisable, as they were in the original. Walls stop the light. [S/D]

## Crocodiles
- 170 long, 44 high, speed 110, walk along one dry tier. Walls do not stop them: they have a low gap that only they fit through. [S] The gap is drawn only in walls already found; a wall not found yet shows nothing when one walks through it. [D]
- **Only the jaws kill:** the front 55, touched from any side or from above. The rest is harmless to walk through. [S] They bite whoever has his *feet* between their floor and 36 above it, a bit less than they are high, which makes the jump fairer, so on a ladder he is safe above and below that, even with his head up on their tier. [D]
- Meeting one head-on: a running jump with Space held clears the jaws if he takes off 31-151 before them, a window of 121 units or 295 ms. A jump straight up never does. A jump forwards from standing does as well (14-127, a whole second while it walks up to him), as he gets up to speed in the air. [D, measured; `tests/crocodile.test.ts` asserts at least 280 ms and 1 s]
- Overtaking one: landing on its back bounces, low by itself, as high as a full jump with Space held: 90 above the floor, just below the ceiling. Pushing off like that makes the crocodile stop for 0.5 s, without which there is next to no moment from which the jump clears the jaws. That vaults over them, if he comes down on the front half of the back: take-off up to 52 behind the tail, 300 ms. Too early, and he comes down on the jaws. [D]
- Turn at the ends of their beat, or after 5-9 s, but only after standing still for 0.5 s, and never within 260 of the player: they walk on until he is farther away, whatever tier he is on. Only at the closed ends of the sewer they have to. [D]
- **They turn round their jaws:** those stay where they are and the body swings over to the other side. So the jaws never move faster than a crocodile walks, and cannot suddenly be on someone who stands behind the tail, not even at a closed end: they are then a body length (115) away from him, more than a second. Someone who stands *inside* the body there has the half second of the turn to leave. [D]
- None within 700 of the start. 3 in the first sewer, one more in each later one, but at most 6 per building number of distance: 3, 4, 5, 6, 6, 8, 9. [D; why in [POLISH.md](POLISH.md)]
- Placement: the sewer beyond those 700 is cut into as many stretches as there are crocodiles, one in each, neighbours on different tiers. Two on one tier are at least three stretches apart, so the player is never caught between two. Behind him, in the first 700, there are none. [D]
- Stepping off a ladder: nobody is bitten by what he could not see. The eyes glow above the darkness on every tier, the screen shows about 600 or more to each side of him, which takes a crocodile 5 s, and what he sees stays true, as none turns within 260 of him while he climbs. [D]

## Eggs
- When a crocodile passes through a wall within 800 of the player, there is a 50% chance that it leaves an egg, at most 3 at a time: for a fourth one the farthest from him goes. [S; chance D]
- It lies on the floor 50 from the middle of the wall, on the side where the player is. Measured over 240 sewers he can get there within 6 steps of the maze in 60% of the cases, against 50% for the side the crocodile came from or went to. [D]
- An egg in the light for 0.6 s in all hatches: 35% a free life, 65% a flying creature. [S; numbers D] The light passes over an egg less than about 180 in front of someone who stands (90 if he ducks). Walking over one does nothing. [D]
- Free life: a floating light bulb, 8 s to catch it: a life and 500 points.
- Creature: 0.5 s of wing-flapping in which it does no harm, then it flies along the tier at the player at 320, its lowest edge 58 above the floor. Kills on touch; ducking (48) evades it, just as with bats. [S; ducking D]
- Ducking within those 0.5 s always saves him, from wherever he has lit the egg. Where he cannot duck it takes no advantage of that: while he is in a jump it goes on flapping, and it passes by someone on a ladder. [D]
- It ends at the first wall: a wall shelters from it just as it keeps the light from the egg. So it is always gone after a run of 4 columns at most. [D]

## Death
As in houses: back at the last safe spot on a dry tier after 1 s, 2 s of protection. Causes: 'croc', 'creature', 'water', 'battery'. Water kills in spite of protection, like a fall. After it he returns to the top of the ladder that he came down, on the lowest dry tier; the raft is never a safe spot.

After a bite he returns right behind the jaws, as these have walked on for a second. Should jaws stand on the safe spot, the protection covers him: a crocodile never stands still for longer than 0.5 s, and in 2 s he runs 600. [D]

`npm run difficulty`, for a bot that knows the way and takes no notice of crocodiles: 0.8, 1.3, 1.4, 2.1, 1.5, 2.4 and 2.8 deaths per sewer (1 to 2, 2 to 4, 4 to 5, 5 to 7, 7 to 8, 8 to 10, 10 to 12), none of them in the water, in 27, 66, 38, 66, 38, 66 and 67 s. The raft and the ways to it add 10 to 12 s to that; he spends 7 to 22 s below the dry tiers, 14 as a rule.
