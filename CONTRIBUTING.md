# Contributing

Bug reports, corrections by people who remember the original, and pull requests are welcome. For anything larger than a fix, open an issue first, so that no work is done in vain.

## Setup

Needs Node 24.

```
npm ci
npm run dev                       # http://localhost:5173
npx playwright install chromium   # once, for the browser tests
```

The README lists all commands and what can be added to the address (`?house=7`, `?seed=5`, …) to get to a place quickly.

## Rules

- **The rules of the game stand in `docs/`.** A change of behaviour changes the document too. [S] marks what a source about the original says, [D] what this project decided.
- **`src/sim` is pure.** It imports nothing from outside, knows no clock and no `Math.random`, and tells the rest what happened through events. `tests/sim-purity.test.ts` enforces it.
- **Test first.** A bug fix starts with a test that fails because of the bug.
- **Everything in the game is made in code.** No image, sound or font files, and nothing taken from the original game or any other.
- **No new runtime dependency** without talking about it first. PixiJS is the only one.

## Before a pull request

```
npm run typecheck
npm test
npm run build
npx playwright test smoke         # and the files that touch what you changed
```

These also run on GitHub. All browser tests (`npm run e2e`) take about 20 minutes without a graphics card. After a change to houses, enemies or sewers, run `npm run difficulty` and compare with [docs/POLISH.md](docs/POLISH.md).

Commit messages are one short line, such as "Keep spiders away from ladder landings".

Contributions are published under the [MIT licence](LICENSE) of this project.
