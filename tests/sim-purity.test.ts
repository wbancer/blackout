import { expect, it } from 'vitest';

const sources = import.meta.glob<string>('../src/sim/**/*.ts', { query: '?raw', import: 'default', eager: true });

/** Matches static, side-effect, dynamic and re-export specifiers. */
const specifiers = (code: string) =>
  [...code.matchAll(/(?:\bfrom|\bimport)\s*\(?\s*['"]([^'"]+)['"]/g)].map((m) => m[1]!);

/** src/sim may only import from src/sim: no pixi, DOM, audio or input code. */
const isAllowed = (file: string, specifier: string) =>
  specifier.startsWith('.') &&
  new URL(specifier, `file:///${file.replace('../', '')}`).pathname.startsWith('/src/sim/');

/** Anything that would make two runs with the same seed and inputs differ. */
const IMPURE = /\bMath\s*\.\s*random\b|\bDate\b|\bperformance\b/;

it('recognises forbidden imports', () => {
  const code = `import 'a'; import x from "b"; export * from './c'; await import('d');`;
  expect(specifiers(code)).toEqual(['a', 'b', './c', 'd']);
  expect(isAllowed('../src/sim/house/step.ts', '../rng')).toBe(true);
  expect(isAllowed('../src/sim/rng.ts', '../render/app')).toBe(false);
  expect(isAllowed('../src/sim/rng.ts', 'pixi.js')).toBe(false);
});

it('src/sim imports nothing from outside src/sim', () => {
  expect(Object.keys(sources).length).toBeGreaterThan(0);
  const violations = Object.entries(sources).flatMap(([file, code]) =>
    specifiers(code)
      .filter((s) => !isAllowed(file, s))
      .map((s) => `${file} -> ${s}`),
  );
  expect(violations).toEqual([]);
});

it('recognises impure code', () => {
  for (const code of ['Math.random()', 'Date.now()', 'new Date()', 'performance.now()']) expect(code).toMatch(IMPURE);
  for (const code of ['Math.round(x)', 'update()', 'random']) expect(code).not.toMatch(IMPURE);
});

it('src/sim takes chance and time from its state only', () => {
  expect(Object.keys(sources).filter((file) => IMPURE.test(sources[file]!))).toEqual([]);
});
