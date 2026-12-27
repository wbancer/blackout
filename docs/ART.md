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
- `?quality=low` leaves out the bloom and halves the light map. (It becomes a setting in step 8.)
- Measured on this machine (software rendering), a frame at 1920x1080 may take at most 1.3 times as long as before the change.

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

## Slices
- **A:** light map shared by both levels, bloom, going live, house, rooms, furniture, city, electrician (in the sewer, too).
- **B:** sewer, water and street in the same quality, all enemies seen again in the new light, status bar, particles, overlays and ending.
