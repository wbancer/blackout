import { describe, expect, it } from 'vitest';
import { createGate, joinInputs } from '../src/input/join';
import { noInput, type Input } from '../src/sim/types';

const input = (held: Partial<Input>): Input => ({ ...noInput, ...held });

describe('keyboard and gamepad together', () => {
  it('hold whatever one of them holds', () => {
    expect(joinInputs(input({ left: true, wire: true }), input({ jump: true, wire: true }))).toEqual(input({ left: true, wire: true, jump: true }));
    expect(joinInputs()).toEqual(noInput);
  });
});

describe('what is held when a menu closes', () => {
  it('does not count until it has been let go of', () => {
    let held = input({ jump: true, right: true });
    const gate = createGate(() => held);
    gate.close();
    expect(gate.read()).toEqual(noInput);
    held = input({ jump: true });
    expect(gate.read()).toEqual(noInput);
    held = input({ right: true });
    // The one let go of counts again, and the other one from now on.
    expect(gate.read()).toEqual(input({ right: true }));
    held = input({ jump: true, right: true });
    expect(gate.read()).toEqual(held);
  });

  it('leaves alone what is pressed after that', () => {
    let held = input({ jump: true });
    const gate = createGate(() => held);
    gate.close();
    held = input({ jump: true, left: true });
    expect(gate.read()).toEqual(input({ left: true }));
  });
});
