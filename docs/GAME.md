# Battery, last houses and ending (build step 6)

Details behind [SPEC.md](SPEC.md). [S] = from a source, [D] = design decision. Every number is a named constant and meant to be tuned.

## Battery
- One charge lasts for a job: the house and the sewer after it. It is full in each new house, and at the start of a game wherever that begins. [S/D]
- It counts down from 9999 to 0 in 360 s, shown on four dials next to the KWH meter's six, as in the original. [S: dials] It drains in houses and in sewers alike, also while the player is dead, but not while the game waits for Space. [D]
- **Low:** below 2000 (20%) the dials blink and the bar says once per charge "Battery low!". The headlamp gets shorter in proportion, from its full 420 down to 160 at zero. This is a rule and not only a picture: walls and eggs are found by the light that is left. [D]
- **Empty:** costs a life, cause 'battery', also during protection. In the claws of a bat it waits until he is himself again. It refills when he returns. If it was the last life, the game is over as usual. Other deaths do not refill it, unless it has run out by the time he returns: nobody pays twice. [D]
  - It also waits for the end of a jump or a fall. So he is always seen standing, or holding on to a ladder, where his light went out; the raft takes him along. [D]
  - The picture: his lamp is out, a house goes dark around him, and "Battery empty" rises over him and stands in the bar. [D]
- A house pays 1000 points plus a tenth of the charge that is left, so at most 1999. [D]
- "Battery low!" stands in the bar for 5 s. Only what is urgent, like a bat, comes before it. [D]
- Measured in 20 whole games of the bot, left at the end of each job, median and lowest: 8274 and 8144 (job 1), 7024 and 6673 (2), 7305 and 6707 (4), 6587 and 5809 (5), 6965 and 5772 (7), 6276 and 5497 (8), 6480 and 4957 (10), 7321 and 6590 (12, without a sewer). Who needs more than about twice as long as someone who knows every way sees it get low.

## Houses 8, 10 and 12
| House | Shape | Enemies | Deaths of the bot, at most |
|---|---|---|---|
| 8 | 1 column, 5 rows | caterpillars, rats, 2 spiders, bat, spark | 2.5 |
| 10 | 2 columns, 4 rows | rats, 3 spiders, bat, spark, few caterpillars | 3 |
| 12 | 2 columns, 5 rows | all kinds, 4 spiders, bat, 2 sparks | 3.5 |

- "Bot" is the one in `npm run difficulty` which never dodges (for the one that does, see [POLISH.md](POLISH.md)); for comparison, it dies 1.6 times in house 5 and 2.65 times in house 7. House 8 is a short rest after 7: at most as hard as that.
- They get harder by their mix and size. Nothing gets faster, so what the player has learned about timing stays true. [D]
- Measured, 20 runs each: house 8 2.4 deaths in 76 s, house 10 2.85 in 63 s, house 12 2.85 in 84 s. As 20 runs leave much to chance, the places were chosen with 300 runs: 2.6 (house 7), 2.1 (8), 2.45 (10) and 3.2 (12) deaths.
- The second spark begins at the top of the left main, all else as for the first. [D]
- All rules of `tests/houses.test.ts` hold for them, too. Rooms should not look like copies of earlier ones.

## Sewers to them
- Crocodiles: 3 in the first sewer and one more in each later one, but at most 6 per building number of distance: 3, 4, 5, 6, 6, 8, 9. [D]
- Measured: 1.5, 2.4 and 2.8 deaths per sewer (7 to 8, 8 to 10, 10 to 12), in 38, 66 and 67 s.

## Ending
After house 12 there is no sewer. The game is won, and the ending is shown instead of the house. [S: there is an ending; its content is D]
- A night street with all eight buildings of the game side by side, each in its real shape (rows, columns, room colours from the house data) with its number. At first all are dark.
- They light up one after the other from left to right, room by room, as the current runs along a cable from house to house. At last the electrician in front of them jumps for joy.
- Then "All houses are live!", the score, and "Space: new game". Space is ignored until then (6 s).
- They light up in 5 s: the current gets to the first house after 0.8 s and to each next one 0.48 s later, and a house is lit from the bottom to the top in 0.6 s. The status bar is not shown. [D]
- `?ending` in the address shows it at once; Space then starts a new game in house 1.

## Proof that the game can be won
A scripted player goes through the whole game in one run, 8 houses and 7 sewers, from house 1 to 'won', for several seeds, with enemies. As it never dodges, the test gives it more lives; but its battery is the real one, and must never run out. `tests/whole-game.test.ts` does so with 8 seeds, and `npm run difficulty` measures 20 more. The test file also lets the careful player of [POLISH.md](POLISH.md), who reacts and errs like a person, win 5 games with the lives the game gives.
