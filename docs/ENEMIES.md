# Enemy rules (build step 4)

Details behind the enemy table in [SPEC.md](SPEC.md). [S] = from a source, [D] = design decision. All speeds in units/s; every number is a named constant and meant to be tuned.

## Common
- Vermin (caterpillar, rat, spider) live in one corridor and stay there. Placement is part of the house data: `{ kind, corridor, x }`.
- They turn round at floor edges, and before the mains (x 430..1490; the spider at 470..1450, where the ceiling ends) while their corridor is not live.
- **Chewing [S]:** a vermin that reaches a *connected* socket it can get at stops and chews for 1.5 s, then the socket is disconnected. Visible while it happens; stomping, kicking or scaring it off resets it. After chewing, or being scared off it, it ignores sockets for 3 s, so that the player can always win in the early houses [D].
  - Floor vermin chew the lamp branches (`down`), the spider on the ceiling chews the appliance sockets (`up`). [D]
- **Live corridor:** vermin lose their caution and walk on; the first live branch or main they touch electrocutes them. [S] They never come back. [D]
- Kicked or dropped vermin that touch a main are electrocuted at any time, since mains are always live. [S]

## Caterpillar
Speed 55. Harmless to touch. Landing on it stuns it for 5 s with a small bounce, then it revives. [S]

## Rat
Speed 110.
- **From the front** it pushes the player along at its own speed, over the edge if need be. [S]
- **Two rats from both sides at once kill.** [S]
- **From behind**, walking into it kicks it: it slides at 700 in the player's direction, chewing nothing, until it hits a main (electrocuted, 150 points) or slides off an edge. [S] Down the gap it falls out of play, without points. [D]
- Can be jumped over. Landing on it only bounces, and scares it off a socket. [D]
- Runs through a player who is still protected after a respawn. [D]

## Bat
Speed 230, wavy flight. The first one comes after 10 s, so that the start of a house is calm. [D]
- Enters from outside on either side, flies through a corridor that is not live at head height, then along the ladder to another such corridor, and so on. Before each corridor it hovers outside for 0.8 s. The basement, where the player comes in and leaves, is spared. With all corridors live it only goes up and down outside. [D]
- Its lowest edge is 52-72 above the floor: a ducked player (48) is safe, a standing one (80) is not. Ducking evades it. Since Down connects sockets while Wire is held, ducking means letting go of Wire first; the HUD says so from 2 s of flight before a bat arrives. On a ladder, where ducking is not possible, it says to get off. [D]
- On touch it carries the player for 1-2 s and drops him at a random spot, sometimes beside the house. [S] It flies on through dark corridors and along the ladders, in a random direction and at double speed, so nothing is teleported. [D]
- The drop is over a corridor floor or within reach of a ladder, never over the gap between columns. The normal fall rules apply from there; holding Up grabs the ladder, from any height. Afterwards the bat leaves the player alone for 4 s. [D]
- A protected player is not grabbed. In the claws of the bat he can do nothing, and nothing else can hurt him; only a walking TV may still be caught in passing. [D]
- Electrocuted if the corridor goes live while it is inside; the mains alone do not harm it. A new one arrives after 10 s. [D]

## Spider
Speed 80 on the ceiling. Kills on touch. [S]
- Up there it is no danger to someone who walks below, only to someone who jumps. Its thread is harmless. [D]
- Every 4-7 s (the first time after 7 s) it lowers itself on a thread to the floor, waits 1 s and climbs back. The thread trembles for 0.6 s first as a warning. It never comes down within 145 of a gap or of the outer wall, so that it is clear of anyone who lands there from a ladder. [D]
- Leaves a nearly invisible web on the floor where it came down (at most 3 per corridor). [S] A web holds the player until he has pressed left/right alternately 4 times; the key he walked in with does not count. He can still connect sockets in reach and duck. A rat or the bat can take him out of it, and webs at the spot of a respawn vanish. [D]
- Dies on live wire only: the first live appliance branch, or a main. If it is on its thread when the corridor goes live, it climbs up first. [S]

## Spark
Speed 260. Runs along mains and live corridor cables, choosing at random at junctions, and turns back only at an end. It starts at the top of the right main, far from the player. On the mains it stays between the cable heights of the attic and of the basement, so that ducking is safe on the ground too. [D] Kills on touch [S], within 22 of its centre: under a cable (95 high) it hits a standing player (80) but not a ducked one (48). At the mains, which every ladder jump crosses, the counter is timing: a crackle runs 1 s ahead of the spark, and it never waits at a junction. The crackle chooses the way and the spark follows it, so the warning is always true. [D] One spark at first; the second one of house 12 starts at the top of the left main.

## Walking TV
When the corridor below a TV goes live, the TV drops into it, walks left at 90, hops over a gap, and leaves over the edge. It is immune to live wire. Touching it: extra life and 500 points. [S] Its place in the room stays empty. Off the edge it walks on along the ground, out of the picture, and can still be caught there. [D]

## Lives, death, score
- 6 lives. A death costs one, respawns the player at the last safe spot after 1 s, wiring kept, with 2 s of blinking protection. A player killed in mid-air falls to the floor first. [D] No lives left: game over, after that same pause; Space is then ignored for 0.7 s.
- Socket 10 (only the first time each socket is connected, so chewing cannot be farmed), corridor 250, electrocution 100, rat kicked into a main 150, TV 500, house 1000 and more for the battery ([GAME.md](GAME.md)). [D]

## Houses for this step
To try every enemy now, houses 1, 2, 4, 5 and 7 are playable in a row, without sewers in between: caterpillars; + rats; + bats; + spiders; + sparks. House 2 is the first with two room columns. `?house=4` in the address starts at that house. The houses after them are in [GAME.md](GAME.md).

| House | Shape | Enemies |
|---|---|---|
| 1 | 1 column, 3 rows | 3 caterpillars |
| 2 | 2 columns, 3 rows | 2 caterpillars, 3 rats |
| 4 | 1 column, 4 rows | 3 caterpillars, 2 rats, bat |
| 5 | 2 columns, 3 rows | 4 rats, 2 spiders, bat |
| 7 | 2 columns, 4 rows | 2 caterpillars, 3 rats, 3 spiders, bat, spark |
