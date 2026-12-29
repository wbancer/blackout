import { describe, expect, it } from 'vitest';
import { HELP } from '../src/ui/help';
import { noteOf, WORDS } from '../src/ui/words';
import type { ScreenName } from '../src/ui/menu';

describe('the words that name keys', () => {
  it('name those of the keyboard', () => {
    expect(WORDS.keyboard.house).toBe('Move: arrows    Jump: Space    Down: duck\nHold Shift/X: lay cable, + Up/Down: connect');
    expect(WORDS.keyboard.sewer).toContain('Jump: Space');
    expect(WORDS.keyboard.ladder).toBe('Space + Left/Right: jump off the ladder');
    expect(WORDS.keyboard.socket.down).toBe('Hold Shift + Down: connect lamp');
    expect(WORDS.keyboard.controls).toMatch(/Pause: Esc {4}Mute: M$/);
    expect(WORDS.keyboard.over).toBe('Space: new game    Esc: title');
  });

  it('name those of the gamepad', () => {
    expect(WORDS.gamepad.house).toBe('Move: stick    Jump: A    Down: duck\nHold X/RT: lay cable, + Up/Down: connect');
    expect(WORDS.gamepad.sewer).toContain('Jump: A');
    expect(WORDS.gamepad.ladder).toBe('A + Left/Right: jump off the ladder');
    expect(WORDS.gamepad.socket.up).toBe('Hold X + Up: connect appliance');
    expect(WORDS.gamepad.controls).toMatch(/Pause: Start$/);
    expect(WORDS.gamepad.over).toBe('A: new game    B: title');
  });

  it('name the controls on a touch screen', () => {
    expect(WORDS.touch.house).toBe('Stick: move, duck    Jump: jump\nCable on: lay cable, + Up/Down: connect');
    expect(WORDS.touch.sewer).toBe('Stick: move, duck, climb    Jump: jump');
    expect(WORDS.touch.ladder).toBe('Jump + Left/Right: jump off the ladder');
    expect(WORDS.touch.socket).toEqual({ down: 'Down: connect lamp', up: 'Up: connect appliance' });
    expect(WORDS.touch.socketFirst).toBe('Turn on Cable to connect');
    expect(WORDS.touch.batWhileWiring).toBe('Bat! Duck');
    expect(WORDS.keyboard.batWhileWiring).toBe('Bat! Let go of Wire and duck');
    expect(WORDS.touch.goOn).toBe('Tap: down into the sewer');
    expect(WORDS.touch.over).toBe('Tap: new game    Pause: title');
  });

  it('never name a key on a touch screen', () => {
    const screens: ScreenName[] = ['title', 'houses', 'help', 'scores', 'settings', 'pause'];
    const all = JSON.stringify([WORDS.touch, HELP.map((page) => page.cards.map((card) => card.text(WORDS.touch.keys))), screens.map((s) => noteOf(s, 'touch'))]);
    expect(all).not.toMatch(/Space|Shift|Esc|arrows|Enter|Hold/);
  });

  it('never name a key that the gamepad does not have', () => {
    const screens: ScreenName[] = ['title', 'houses', 'help', 'scores', 'settings', 'pause'];
    const all = JSON.stringify([WORDS.gamepad, HELP.map((page) => page.cards.map((card) => card.text(WORDS.gamepad.keys))), screens.map((s) => noteOf(s, 'gamepad'))]);
    expect(all).not.toMatch(/Space|Shift|Esc|arrows|Enter/);
  });
});

describe('the notes below a menu', () => {
  it('tell what can be done there', () => {
    expect(noteOf('title', 'keyboard')).toBe('Up/Down: choose    Space: confirm\nF: full screen    M: mute');
    expect(noteOf('settings', 'keyboard')).toBe('Up/Down: choose    Left/Right: change    Esc: back');
    expect(noteOf('title', 'touch')).toBe('Tap to choose');
    expect(noteOf('scores', 'gamepad')).toBe('A: confirm    B: back');
    expect(noteOf('help', 'gamepad')).toBe('Left/Right: turn the page    B: back');
  });
});

describe('How to play', () => {
  it('has short lines only, the more cards on a page the shorter', () => {
    for (const device of ['keyboard', 'gamepad', 'touch'] as const) {
      for (const { cards } of HELP) for (const card of cards) expect(card.text(WORDS[device].keys).length).toBeLessThanOrEqual(cards.length > 6 ? 42 : 54);
    }
  });
});
