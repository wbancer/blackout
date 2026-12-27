# Sound and music (build step 8, slice B)

Details behind "Sound" in [SPEC.md](SPEC.md). All of this is [D]. All sounds are made in code with WebAudio; there are no sound files. The tune is our own and must not remind of a known one.

## Idea
**The house wakes up by ear, too.** Dark, it is quiet: steps, drips, the scratching of vermin. Every live corridor adds to a warm hum, and at last the whole house sings.

## Rules
- **Sound tells something first.** A danger that comes is heard before it is there: spark, bat, spider that trembles, crocodile. It comes from its side (left or right) and gets louder as it comes closer. What cannot be heard from a place where it matters is left out rather than added to the noise.
- Nothing depends on hearing alone; every sound has a picture.
- Short, soft at the edges, never shrill: little above 6 kHz, no hard clicks at start or end. Sounds that come often (steps, cable) are quiet and vary a little.
- At most 24 voices at once; the same sound not twice within 40 ms. A compressor keeps the sum from clipping.
- `src/sim` knows nothing of it: sounds follow from its events and from its state. `Math.random` is allowed here.

## Sounds
| What | Sound |
|---|---|
| Steps, ladder, landing | soft tap in step with the feet of the picture; metal on ladders; a deeper thud after a fall; wood on the raft |
| Jump | short, light swish |
| Laying cable | quiet ticking of the coil, only while it gets longer |
| Socket connected / chewed off | click with a small rising tone / falling tone with a crackle |
| Corridor live | the great moment: the current runs in from both sides, a warm chord swells up, relays click as the lamps flicker (in time with the picture). Each corridor of a house a step higher, the last one resolves the chord |
| Electrocution | crackling buzz, below the volume of "corridor live" |
| Stomp, kick, bounce off a crocodile | rubbery thump, slap, spring |
| Bat grabs, drops; web tangles, tears | flutter and squeak; dull threads, a rip |
| TV wakes, is caught; bulb; life won | cheerful jingle of static and tone |
| TV gets away | two falling notes of the same small machine and a third that sinks |
| Exit open; way out locked; right house | hatch and rising tone; dull rattle; bell |
| Wall found, egg laid, hatched, creature | stone scrape; plop; crack; hiss |
| Death | falling tone, by cause: thud, bite, splash, zap, dying lamp |
| Battery low / empty | two soft warning tones once per charge / everything winds down |
| Menu | tick for moving, click for confirming |

**Lasting:** hum of the live corridors (louder with their number, and close by), wind outside the house, spark that runs, flapping bat, sewer with drips and echo, water that gets louder near the bottom, raft. They fade in and out and stop in a pause.

## Music
- **Title:** an original tune of about 30 s that repeats without a gap: square and triangle voices like a home computer of 1984, with a warm bass and a little echo.
- **Short pieces of 2 to 5 s:** house complete, game over (the machine winds down with the lights), life lost (under 1.5 s).
- **Ending:** the title tune in major and in full, in time with the houses that light up.
- No music while playing: there one listens.

## Handling
- Browsers allow sound only after a key or click. Until then all is silent, and no sound is kept for later.
- M mutes everywhere. Settings: Sound and Music, 0 to 10 each, at first 7 and 6; stored with the other settings, muting too.
- In a pause and in a hidden tab all is silent; menus still tick, and a new volume of the music is heard for a moment.
- Without WebAudio the game runs as before.

## Structure
- `src/audio/`: what is to be heard (pure functions from events and state to names, volumes, sides, pitches; tested without a browser), how it sounds (recipes), music as data (notes), and the player that owns the context.

## Checks
- Every recipe and tune is rendered in the browser with an `OfflineAudioContext` and measured: not silent, no value above 1, no jump at its start and end, length as meant, share above 6 kHz small. The loudness of the sounds follows the order above.
- A whole house and a sewer are recorded in the same way with all that sounds at once: no clipping.
- Files for listening are written to the scratch folder. Whether it is pleasant, only a person can judge.

## Settled in slice B [D]
- **Key and tempo:** everything belongs to D. The title is in D minor at 125 beats a minute: 16 bars, 30.72 s, form A A' B A''. A beat is as long as a house of the ending takes to light up. The ending is the same tune in D major, after eight notes for the first eight houses, and closes with a long chord.
- **Corridor live:** the chords D, E minor, F sharp minor, G, A and D in a rising row. A house with fewer corridors begins further up, so that each ends with the last chord. The hatch opens 1.7 s later, so as not to spoil it.
- **Rendered beforehand:** every sound and tune is rendered once at the start into memory (about 3 s beside the title, in slices so short that nothing stands still, 57 MB) and then only played. What lasts and the title are loops without a seam.
- **Two outputs:** one for the game, which stands still in a pause and goes on where it was, and one for the menus: their ticks and, if Music is changed in a pause, the first 2.5 s of the tune of the title.
- **Where:** what happens elsewhere gets quieter with the distance, but never below 30 % where it matters. What lasts is heard up to about half the screen away, through a floor much less. Of several of a kind, only the nearest is heard.
- **Music** starts at the right place if it comes late, except for the title. The hum of the house goes on under "House complete".
- **Also heard** while they last: vermin that walks close by or chews, crocodiles, and the creature of the egg (the wings of the bat, faster).
- **Silent:** a rat that falls; it asks for nothing.
- **Muting** shows a small crossed-out loudspeaker at the bottom right. It is stored; changing a volume ends it.
- **Volumes:** the loudness goes with the power 1.5 of the setting.
