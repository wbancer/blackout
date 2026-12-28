# Polish (build step 9)

Details behind step 9 in [SPEC.md](SPEC.md). All of this is [D]. No new content and no new rules: what is there gets smoother, fairer and easier to run.

## Speed
The goal is 60 frames per second at 4K on an ordinary graphics card. That can only be seen on a real one, so the game must be able to tell how it does, and must have a remedy that works.
- **`?fps`** in the address shows a small line at the bottom left: frames per second, the slowest frame of the last seconds, the time the script needs per frame, the size of the canvas in pixels, the graphics setting, and the name of the graphics card. Someone can read it out or send a picture of it. Otherwise it costs nothing.
- **Script time** per frame is measured by itself, because it does not depend on the graphics card: at most 4 ms in the median and 8 ms in the worst 5 % in the busiest house and sewer, on the development machine (8 cores, no graphics card). What takes more is found with a profile and made cheaper.
- **Draw calls** and large layers that cover the whole screen are counted per scene and written down; those that bring nothing go.
- **Graphics: Low** becomes a real remedy: besides what it does now, the canvas gets at most as many pixels as 1920x1080 and the browser enlarges it. High stays as sharp as the screen.
- **Hint:** if the game runs below 45 frames per second for 5 s in a row on High, it says once "Runs slowly? Settings > Graphics: Low". It changes nothing by itself. Never in the first 5 s of a scene, in a pause or in a hidden tab, and never again once it was shown.
- **Start:** the title is seen within 1 s after the files are there, and nothing stands still for more than 100 ms because of the sounds being made.

## Browsers
- Works in Chrome/Edge and Firefox, checked by a short test: title, a house, a sewer, sound, pause, saving. Safari as far as it can be checked here. What differs is written down.
- An icon in the tab (a live socket in magenta on dark), a description of the page.
- If there is no WebGL, a sentence says so instead of a black page.

## Difficulty
The scripted player so far never dodges. Its deaths tell which house is harder than another, not whether a person can win.
- **A careful player** is added to the measuring: it reacts to what it sees with the delay of a person (0.25 s, sometimes more), ducks under sparks and bats, keeps away from spiders and their thread, jumps over crocodiles and kicks or stomps when it can. It makes mistakes now and then. It is a measuring device, not a part of the game.
- **Aims** for the careful player, who has 6 lives and finds the extra ones as he goes: deaths per house and per sewer rise from one to the next without a jump, house 1 costs hardly any; from house 1 it wins between a fifth and a half of its games; no single place, enemy or cause makes up more than half of all deaths in the whole game.
- Only numbers and places may be tuned (houses.ts, constants of the enemies and the sewer), each with the figures before and after. If the aims are met already, nothing is changed.
- What the player has learned stays true: no enemy changes its speed or its habits from house to house.

## Small things known
- A gamepad button pressed for less than a frame is lost, as is a jump pressed again within the first frame after a menu. The first cannot be helped; the second can.
- A TV that gets away says so: a short sad tone.
- Changing Music in a paused game lets a few notes be heard.

## Settled for speed and browsers [D]
- **On a real graphics card** (`?house=12&fps`, Chromium on an Apple M5 Max, 3122x1756, High): 120 frames per second, slowest frame 9 ms, script 1.7 ms. This is a fast computer; an ordinary one has not been measured yet.
**Proof** below is what does not depend on the graphics card: script time, draw calls, sizes, the start. The development machine has no graphics card that a browser can use, so frame rates come from `?fps` on real ones.

Script time per frame in Chromium, 200 frames, a canvas of 640x360 (a large one costs the script the same), in ms:

| Scene | Before: median / worst 5 % | After | Draw calls before | After |
|---|---|---|---|---|
| House 12, all live, enemies about | 5.2 / 7.1 | 3.8 / 5.0 | 118 | 27 |
| House 12, dark, all enemies | 5.5 / 7.5 | 3.8 / 6.4 | 99 | 25 |
| House 12, a corridor goes live | 5.5 / 7.8 | 4.5 / 9.0 | 120 | 37 |
| Sewer 10 | 6.9 / 9.9 | 3.0 / 4.6 | 123 | 42 |
| Raft crossing, two crocodiles | 7.4 / 9.9 | 3.9 / 5.5 | 125 | 42 |
| Title | 1.3 / 1.8 | 1.2 / 1.7 | 23 | 24 |
| Ending, while the houses light up | 1.7 / 8.2 | 1.6 / 7.7 | 93 | 92 |
| How to play | 6.3 / 9.8 | 5.5 / 7.8 | 80 | 80 |

- Single runs scatter by about 10 %. The limits are met in the houses and sewers. They are not met in the second in which a corridor goes live: its first frame takes 11 ms (before: 13), when the enemies burn and the points appear; the others about 4. How to play is above 4 ms; nothing is steered there.
- **What took the time** was turning drawings into triangles, and Pixi going through everything again whenever one of them was new. So enemies out of view are not drawn; what stands still is a group for itself; smooth outlines and straight limbs need a third of the triangles; the raft is drawn once.
- **Layers:** how many times the screen is painted over, at 1920x1080 and 3840x2160 alike: house 4.4 to 4.7 (before 5.4 to 5.7), sewer 3.8, raft 4.3, title 3.4, ending 6.1. The black for the end of a battery was laid over every house while it was invisible; it is gone. The others are all seen. On High the light map and the bloom have 480x270 pixels each on any screen.
- **Graphics: Low** at 4K paints a quarter of the pixels, 3.8 to 4.3 times over, with a light map of 240x135. Edges and letters are visibly softer there.
- **Look on High:** the same moments before and after differ by single pixels at outlines. While he blinks after a death, his elbows and knees shine through a little. The crackle of a spark fades in steps of four pieces instead of one by one.
- **Hint:** it stands at the bottom for 8 s, and while a pause lasts. Counted second by second, so that one quick frame does not put it off. After a pause its first 5 s begin again. It comes only in a game, not on the title.
- **Start** of the built game on the development machine: the title is seen 0.1 to 0.3 s after the last file is there. While the sounds are made nothing stands still for 100 ms any more (before: twice for 80 to 230 ms); they are rendered in slices one after the other, which takes 3 s instead of 2. On the first visit the title itself takes one stretch of 0.2 s.

**Browsers.** `npm run e2e:browsers` checks the others in 15 s; it is not part of `npm run e2e`. See `playwright.browsers.config.ts`.
- Chromium: the whole suite.
- Edge 159 under Linux, with software rendering: the tests of the menus and the sound, and the short test. Not checked under Windows.
- Chromium under Ubuntu, on the computer of a player: long triangles flickered all over the picture. It stopped once shapes got new storage at every upload instead of being written into that of the frame before; see `src/render/fresh-uploads.ts`. It never happened on the development machine, where `e2e/uploads.spec.ts` only checks how they are uploaded.
- Firefox 162: title, house, sewer, sound, pause and saving work, and it looks the same. `?fps` showed about 6 ms of script in house 5, where Chromium showed 3 to 4 in house 1: probably slower, but not compared in the same scene. It names only the family of the graphics card. Under Linux it has WebGL only in a window, so the test needs `--headed` there.
- **Safari: not checked.** WebKit of Playwright does not start on the development machine, because system libraries are missing (`npx playwright install-deps webkit` gets them). The test for it is there: `-- --project webkit`.

## Settled for difficulty [D]
**The careful player** (`tests/careful-*.ts`) plays whole games in `npm run difficulty`, 360 of them in about a minute, besides the bot that never dodges.
- He sees only what is on the screen, and that 0.2 to 0.4 s late. Every danger is one roll of the dice: 8 % he overlooks, or notices 0.3 to 0.6 s too late. 1 % of his jumps over an edge begin too late.
- He ducks under sparks and bats, stays away from spiders that tremble or hang, tears webs, kicks rats, stomps when nothing is near, fetches the TV and bulbs, jumps over jaws or waits for them. In a sewer he does not know the way: he believes in every wall and ladder only once he has seen it, and runs into dead ends. In a house he knows what to wire next.
- A weaker one takes 0.35 s and makes twice the mistakes, a stronger one 0.2 s and half of them.
- The game goes on after his last life, so that every place is measured by every game. Whether he would have won follows from the count of lives.

**Before and after**, 840 games each; the margin is 0.02 to 0.04 for a place and 0.1 for a game:

| Deaths in | 1 | 2 | 4 | 5 | 7 | 8 | 10 | 12 |
|---|---|---|---|---|---|---|---|---|
| House, before | 0 | 0 | 0 | 0.11 | 0.28 | 0.29 | 0.28 | 0.24 |
| House, after | 0 | 0 | 0 | 0.12 | 0.31 | 0.26 | 0.31 | 0.24 |
| Sewer to it, before | | 0.04 | 0.07 | 0.06 | 0.11 | 0.08 | 0.15 | 0.15 |
| Sewer to it, after | | 0.07 | 0.11 | 0.11 | 0.13 | 0.12 | 0.16 | 0.19 |

| | Before | After |
|---|---|---|
| Deaths per game; extra lives found | 1.9; 5.7 | 2.1; 6.0 |
| Weaker player, stronger player (280 games each) | 3.6, 1.1 | 3.8, 1.2 |
| Games won, average / weaker / stronger | 100 / 100 / 100 % | 100 / 99 / 100 % |
| By cause: spider, crocodile, spark, creature | 52, 32, 12, 4 % | 47, 38, 12, 4 % |
| The worst place | house 8, 15 % | house 10, 15 % |

**What was changed:** only the number of crocodiles: 3 in the first sewer instead of 2, and at most 6 per building number instead of 4, so 3, 4, 5, 6, 6, 8, 9 instead of 2, 3, 4, 5, 4, 7, 8. Spiders made up just over half of all deaths, and the sewer to house 8 was easier than the one before it. With the second number alone the spiders stayed at 51 %. The houses are as they were; what differs there is chance.

**The aims:**
- *Rising without a jump, house 1 for nothing:* met in the sewers. In the houses it rises to house 7 and then stays level; the step from 5 to 7 is the largest. Houses 1, 2 and 4 cost nothing at all.
- *Nothing over half:* met, for causes and for places.
- *A fifth to a half of the games won:* **not met.** He wins practically all: he loses 2 lives and finds 6. Only someone who overlooks half of all dangers wins 44 % (30 %: 91 %, 60 %: 25 %). Slower eyes alone hardly matter (0.45 s: 100 %, 2.9 deaths), as every danger gives a warning.

**Why that was left.** What it would take was tried, 140 games each:

| Change | Won, average / weaker | Deaths |
|---|---|---|
| 5 crocodiles at first, 8 per number | 100 / 99 % | 2.3 / 4.3 |
| A spider in every corridor from house 5 on | 100 / 99 % | 2.8 / 4.7 |
| Two sparks from house 7 on | 100 / 99 % | 2.2 / 3.8 |
| No bulbs | 100 / 99 % | 1.8 / 3.6 |
| All four | 100 / 93 % | 3.5 / 6.1 |
| All four, and two spiders in every corridor | 77 / 22 % | 8.4 / 13.5 |

The last one comes near the aim, but with 77 % of the deaths from spiders, and it is another game. To make the game four times as dangerous because a program plays it well would be wrong as long as no person has been watched. The strongest gentle lever, should people find it too easy, is lives: he starts with 6 and finds as many.

**Deaths that are hardly avoidable.** About one in five of his follows no mistake. Looked at one by one, these are the kinds that a person would hardly avoid either, more than half of that fifth. They are findings; only for the ladder something was changed:
- *Held by an old web while a spider trembles above it*, houses 5 to 12, about 7 in 100 games. To tear it takes about as long as the spider takes to come down.
- *Dropped by a bat* beside a spider on its thread or a spark, houses 5 to 12, about 7 in 100 games.
- *Off the ladder onto a spider,* houses 5 to 12, about 4 in 100 games. **Fixed since:** jumps from the ladder land up to 93 inside the wall, so a spider now stays 145 away from walls and gaps instead of 100, as [ENEMIES.md](ENEMIES.md) had promised. In 210 games after that: 1.9 deaths per game, 100 % won; crocodile 43 %, spider 37 %, spark 17 %, creature 3 %.
- *Pushed to a main by a rat while a spark passes*, houses 7 to 12, about 3 in 100 games.
- *A creature close behind a crocodile* on the same tier, from the sewer to house 5 on, about 2 in 100 games: he would have to duck and to jump at once.

**What this says, and what not.** It compares places and causes, and shows what a change does. It does not say how many people win: reaction and mistakes are assumed, not measured. He knows all rules, never hesitates, never panics, sees the whole screen at once, presses every key to the moment and wires without a detour. People will die more often, also in the first houses, where he never does.

## Last round
- README: what it is, how to play, how to run, test, measure and deploy it, how the code is laid out.
- Documents agree with the game. Code that is no longer used is gone.
