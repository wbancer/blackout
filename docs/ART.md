# Final art and lighting (build step 7)

Details behind "Look and sound" in [SPEC.md](SPEC.md). All of this is [D]. It changes pictures only: nothing in `src/sim` changes, no hitbox, no timing.

## Idea
**Light is the reward.** A house begins as a dark building at night. Every corridor that goes live brings colour and warmth back, until the whole tower glows. What the player sees must tell the state of the wiring from across the room.

## Rules for every picture
- **Legible first.** The player, enemies, webs, threads, sockets, missing cable and floor edges are recognisable in the dark at a glance, at 1920x1080. Darkness is mood, never a difficulty. If a picture is prettier but harder to read, it is wrong.
- **Two kinds of drawing.** What moves or can be touched has a dark outline (3 wide, near black) and full colour. Scenery has no outline and is a bit calmer, so that the actors stand out.
- **Shading by shape:** a base colour, one darker tone away from the light, one lighter edge towards it. No photo textures, no noise; geometry only, sharp at 4K.
- **Colours keep their meaning:** magenta = live wire, amber = missing or attention, green = way out or good, red-orange = danger. Scenery never uses them at full strength.
- The identity of the original stays: grey shell, magenta wiring, green ladders, one bold colour per lit room.

## Lighting
- One light map per scene, as the sewer already has: a small texture (a quarter of the resolution) that starts with the colour of the night, gets all lights added, and is then multiplied with the picture. The sewer and the houses share the code.
- **Night in a house:** dim and bluish, clearly darker than now, but see "Legible first".
- **Lights in a house:** the mains (narrow, magenta), live cables and branches (magenta, on walls, floors and whoever stands there), lit rooms (warm light that also spills a little into the corridors around them), running appliances, the walking TV, sparks and their crackle, lightning, the open hatch, the moon on the outer walls, and a small warm glow around the player, so that he is never lost.
- **Bloom:** what shines gets a soft halo: a second small texture with only the shining things, blurred and added. It replaces the hard-edged strips around cables. No filter ever runs at full resolution over the whole screen.
- An empty battery turns the player's own glow off and dims the rest, as now.

## Going live
The moment the whole game is about, about 1 s, without holding up the player:
1. A bright pulse runs along the cable from both mains to the middle and up and down the branches (0.25 s).
2. Lamps in the room below flicker twice and come on, colour floods the room (0.5 s); appliances above start one after the other.
3. Dust falls from the slabs, sparks fly from the junctions, a very small shake (at most 5 units, 0.2 s).

The picture follows from the time since the event. The state of the simulation is live at once.

## House
- **Shell:** plaster with a few patches of bare brick, pipes, vents, junction boxes and a skirting line in the corridors; slabs with a lit upper edge and a shadow under them. Decoration never looks like a socket, a cable, a web or an enemy, and stays away from cable height.
- **Each house has a face of its own** that follows from its building number, without new data in `houses.ts`: a tint of the grey (still grey), wallpaper patterns, and what is on the roof (chimney, water tank, aerial, dish, sign with its number).
- **Rooms:** wallpaper with a quiet pattern in the colour of the room (stripes, dots, panels, tiles, diamonds), skirting, a floor, one or two things on the wall where there is room (window with the night outside, picture, clock, shelf). In the dark only silhouettes, as now.
- **Furniture and appliances** get the shading above, and those that run move: the drum turns, the bars of the stereo jump, steam rises, text runs over the computer, the fridge hums with light.
- Lamps sway a little after going live.
- The city behind gets more depth: haze between its layers, windows that go on and off now and then, blinking lights on aerials. Quieter than the house.

## Electrician
A person of our own, who must not remind of a known game figure: yellow hard hat with a ridge, ginger hair, small nose and a crooked smile (no moustache); a blue work suit with a reflecting band over a white shirt (no bib, no braces, no buttons); brown boots, gloves, a tool belt and a coil of cable on the back. With an outline, and an eye that blinks.
- Same height as now (80, ducked 48), and never wider than about 20 to each side of his feet, apart from hands and cap, so that what hits him looks as if it did.
- **Walk** with bent knees and swinging arms, feet that do not slide; **stand** with breathing, and after 4 s he looks around or scratches his hat; **jump** with a stretch going up and arms up coming down; **land** with a short squash; **climb** hand over hand; **duck** as a real crouch; **lay cable** with a hand at the cable overhead, and the coil turning; **connect** with a twist of the hand; carried by the bat with kicking legs; the deaths as now, in the new look.
- Poses change smoothly within about 0.08 s, never slower: the controls must not feel heavy.
- He is lit like the rest, but keeps at least the legibility he has now.

## Cost
- 60 frames per second at 4K on an ordinary graphics card is the goal. Static parts are drawn once, moving parts stay small, and there are two small textures per scene at most.
- Graphics: Low, or `?quality=low`, leaves out the bloom, halves the light map and limits the pixels of the canvas to those of 1920x1080.
- Measured on the development machine (software rendering), a frame at 1920x1080 may take at most 1.3 times as long as before the change.

The figures below are of their time. What a frame costs since step 9 stands in [POLISH.md](POLISH.md).

Measured after slice A, on 8 cores in software rendering, both versions in turn on the same page size (median of 21 frames, 9 for the ending):

| Scene, 1920x1080 | Before | After | Ratio | After, `?quality=low` |
|---|---|---|---|---|
| House 7, all dark | 222 ms | 241 ms | 1.09 | 239 ms |
| House 7, all live | 245 ms | 264 ms | 1.08 | 234 ms |
| Sewer 2-4 | 216 ms | 162 ms | 0.75 | 158 ms |
| Ending | 277 ms | 193 ms | 0.70 | same |

## Settled in slice A [D]
- **Two layers of night in a house.** The light map lies over the scenery in full, and over the actors and the wiring at half strength. That is what makes a rat or a floor edge stand out in the dark without a trick of its own. The light map is one texture, shown twice.
- The night multiplies by `0x7380a8`, a lit room away from its lamps by `0xe6d8c4`. Wallpaper and furniture of a room without light are toned down to 0.36 on top of that; an appliance that runs there is not.
- The night and its lights cover the house only. City, ladders and pavement are painted as dark as they should be.
- The light of the lamps leaves a room to all sides and joins that of the room beside it. In a corridor that is live the walls get a little light all over, besides the magenta close to the cable.
- **Bloom:** cables, sockets, lamps, screens of appliances, the hatch, sparks. A quarter of the resolution, cut off 60 units beside the house. The sewer gets its bloom in slice B.
- Sockets that wait keep a small amber glow of their own in the dark.
- Edges on which one can stand are drawn with the actors, in one light line.
- The sign on the roof turns from blue to green when all corridors are live, as in the sewer and the ending.
- The canvas is as large as the letterbox lets the world be, instead of the whole window with a mask: a frame costs a good part less, and that pays for the light of the houses.
- What the house hides of sky and city is not drawn.
- The ending shows its row of houses from one texture, drawn anew only when a room lights up.
- The bent legs and the turned-back head of the electrician come from hands, feet and two joints that are looked up per pose and blended number by number, so any two poses mix.

## Slice B

### Sewer
- **Depth:** the back wall gets calmer and darker, with damp streaks, moss that follows the joints, and arches that lead into the dark (a second, farther wall or a hint of light behind a few grates). Fewer things repeat in step on all tiers: the same arch, pipe and hanging cable no longer stand in every tier at the same spacing.
- **Floors:** a lit upper edge as in the houses, so that one sees where to stand; the dashed magenta strip becomes a quiet live cable in the slab. Magenta means live, so it is allowed there, but not at full strength.
- **Headlamp:** the cone is the hero of this level. Warm, with a soft edge, a bright core at the lamp, dust floating in it, and wall shadows as now. What it touches shows its colour; what lies outside is night. Remembered walls keep their faint outline.
- **Bloom:** lamp, bulb, the lights at the way out, eyes, signs, street lamps and live cable.
- **Air:** drops fall from the ceiling now and then and splash on floor or water; a little mist above the water. Never in a colour or size that could be taken for an egg, a creature or a crocodile.
- **Signs of the ways out** read from a distance: a locked one blue and calm, the matching one green and shining.

### Water
- A surface with a bright moving edge, slow waves, a darker depth, and reflections of the lamp cone and of the raft as broken light. It must be clear at a glance that it is deadly and that the raft is not.
- The raft gets the shading of the actors, bobs in the picture only (its hitbox does not move) and leaves a small wake.

### Street above the sewer
- The houses there take after the towers: number sign, tint and roof thing of that house from the same source as in slice A. Those already finished have their windows lit, the others are dark. The street lamps work and their light falls on pavement and trees.

### Enemies
- All enemies of the houses and the sewer are looked at in the new light, dark and live, and are redrawn where they fall short of "Rules for every picture": outline, two tones, one light edge, smooth cycles for walking and flapping, a clear pose for each state (stunned, chewing, about to strike). Danger is visible: jaws, the tangle, the spark.
- Hitboxes and timing do not move. What is drawn matches what hits.

### Status bar
- Same contents and places. It becomes a panel of its own: dark enamelled metal with screws and a lower edge that glows, brass-rimmed dials under glass with needles that swing, with a little overshoot. It does not outshine the level.
- A low battery is seen without reading: the dials go red and blink slowly.
- Words stay as large as they are, at least.

### Particles
- One small pool shared by all effects, drawn in one go. Electrocution, stomp, kick, egg, splash, score numbers, a life won or lost. Short, sharp, never hiding an enemy.

### Overlays
- Start, life lost, game over, pause of the kind that exists today: a calm dark veil, clear type, one line that tells the key. No menus; they come in step 8.
- The game over screen: the lights of the city go out window by window. The name of the game is *Blackout*.

### Ending
- Bloom, warm light from the houses on the pavement, reflections on a wet street, windows of the city that come on with the houses. The electrician stands on the pavement or the street with a shadow under him, not in front of the picture.

### Cost
- As above, measured against the state after slice A: at most 1.3 times per scene, and the raft crossing is measured too.

Measured after slice B, in the same way ("before" is the state after slice A). Single runs scatter by about 10 %:

| Scene, 1920x1080 | Before | After | Ratio | `?quality=low` before | after | Ratio |
|---|---|---|---|---|---|---|
| House 7, all dark | 236 ms | 237 ms | 1.00 | 204 ms | 217 ms | 1.06 |
| House 7, all live | 265 ms | 271 ms | 1.02 | 230 ms | 234 ms | 1.02 |
| Sewer 2-4 | 163 ms | 203 ms | 1.25 | 162 ms | 188 ms | 1.16 |
| Raft crossing | 185 ms | 227 ms | 1.23 | 178 ms | 216 ms | 1.21 |
| Ending | 202 ms | 243 ms | 1.20 | 202 ms | 213 ms | 1.05 |

Over 15 changes of scene the number of textures and buffers and the heap settle and stay level.

## Settled in slice B [D]
- **Night in the sewer** has the two layers of the houses: scenery in full; whatever moves, ladders and floor edges by half. With bloom, that half and the halos are laid over in one pass, which saves a full-screen layer.
- What stands along the sewer wall follows from the number of the building and the ladders only. It never follows the hidden walls of the maze, or it would give them away.
- **Signs of the ways out** hang beside their ladder, before the first spot where a wall can stand. Only the matching house is green, on its roof and below; all others are blue, finished ones too. Those are known by lit windows and live cable at their sides.
- The way up is offered by an arrow and the word "Climb" under the number. The full sentence is in the status bar.
- The water has a warning sign at both ends of the crossing. Reflections are dashes of broken light.
- **Low battery:** red at once, then a slow blink of 1.2 s.
- The lives in the status bar flash red when one is lost and green when one is won.
- **Overlays:** while the game goes on, words stand on a soft band and not on a veil, so that no enemy is hidden. The game has no pause today, so there is no picture for it.
- **Game over** covers the level, which is not drawn meanwhile. The windows of the city go out within 6 s, then the letters of a sign that says BLACKOUT, one by one.
- **Ending:** the electrician is smaller than before (1.45 instead of 2 times) and stands on the wet road. The row of houses is one picture that also serves for its reflections and halos. A quarter of the city is lit at the start, all of it at the end.
- Light map and halos start below the status bar.

## Slices
- **A:** light map shared by both levels, bloom, going live, house, rooms, furniture, city, electrician (in the sewer, too).
- **B:** sewer, water and street in the same quality, all enemies seen again in the new light, status bar, particles, overlays and ending.
