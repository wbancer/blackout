# Blackout

![The title screen: a brick house with a glowing sign](docs/images/title.png)

A browser game in the spirit of *Electrician* (Synapse, 1984, Atari 8-bit): wire up dark apartment houses floor by floor, keep vermin off the sockets, and find your way through the sewer to the next house. Eight houses, seven sewers, one ending.

The rules follow the original. Pictures, sound, music and code are new and made entirely in code; nothing is copied. Everything is drawn at the resolution of the screen, so it is sharp at 4K.

**Play it at https://blackoutgame.dev**, or run it yourself (needs Node 24):

```
npm install
npm run dev        # then open http://localhost:5173
```

| | |
|---|---|
| ![A house with all corridors live](docs/images/house.png) | ![The sewer, with crocodiles](docs/images/sewer.png) |

## How to play

Lay cable along each corridor between the two live mains, and connect every socket. The corridor then goes live: the rooms light up and vermin on it is electrocuted. When all corridors are live, leave through the hatch at the bottom. In the sewer, find the house whose number is on your key.

| Action | Keyboard | Gamepad |
|---|---|---|
| Move, climb | Arrows or WASD | D-pad, left stick |
| Duck | Down | Down |
| Jump | Space | A |
| Lay cable (hold) | Shift or X | X, right trigger |
| Connect a socket | Shift + Up or Down | X + Up or Down |
| Pause | Esc or P | Start |
| Full screen, mute | F, M | |

On a phone, hold it sideways: a stick for the left thumb, Jump and Pause at the right, and a switch that lays cable for as long as it is on. With Cable on, Down and Up connect sockets.

"How to play" in the menu shows every enemy and what helps against it. If the game does not run smoothly, choose Settings > Graphics: Low.

Settings, the furthest house reached and the best scores are kept in the browser.

## For trying things out

Add these to the address. A game started with one of the first three saves nothing.

| Parameter | Effect |
|---|---|
| `?house=7` | begins in that house (1, 2, 4, 5, 7, 8, 10, 12) |
| `?sewer=7` | begins in the sewer after that house |
| `?ending` | shows the ending |
| `?seed=5` | the same chance every time |
| `?quality=low` | low graphics, without changing the setting |
| `?fps` | shows how fast the game runs |

## Development

| Command | Does |
|---|---|
| `npm test` | unit tests |
| `npm run typecheck` | checks the types |
| `npm run e2e` | browser tests in Chromium (about 20 minutes without a graphics card) |
| `npm run e2e:browsers -- --project firefox` | short test in another browser; on Linux add `--headed` |
| `npm run difficulty` | lets scripted players play and prints how hard each part is |
| `npm run build` | builds into `dist/` |
| `npm run deploy` | for the maintainer: builds and uploads to Cloudflare, which serves https://blackoutgame.dev (sign in once with `npx wrangler login --device`). A copy of the game needs its own name and address in `wrangler.jsonc` |

```
src/sim/      the game itself: pure, 120 steps per second, seeded chance; knows no screen, sound or browser
src/data/     the eight houses
src/render/   draws the state (PixiJS)
src/audio/    makes sounds and music from events and state (WebAudio)
src/input/    keyboard, gamepad, touch and mouse
src/ui/       contents and behaviour of the menus
tests/        unit tests and scripted players
e2e/          browser tests
docs/         the rules
www/          leads www.blackoutgame.dev to the main address
```

The rule that holds it together: `src/sim` never imports anything from outside it, which a test enforces.

## Documents

[SPEC](docs/SPEC.md) (overview) · [ENEMIES](docs/ENEMIES.md) · [SEWER](docs/SEWER.md) · [GAME](docs/GAME.md) (battery, last houses, ending) · [ART](docs/ART.md) · [MENUS](docs/MENUS.md) · [SOUND](docs/SOUND.md) · [TOUCH](docs/TOUCH.md) · [POLISH](docs/POLISH.md)

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Do you remember the original and something is different here? Open an issue.

## Licence

[MIT](LICENSE). The built game contains PixiJS and a few small libraries; their licences are in `licenses.txt` next to it.

This is a fan project. It has no connection to Synapse Software, Atari or whoever holds the rights to *Electrician*, and contains no code, graphics or sound from that game.
