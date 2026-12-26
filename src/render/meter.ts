import { Container, Graphics } from 'pixi.js';
import { AMBER, CREAM, createText } from './paint';

const DIALS = 6;
const RADIUS = 27;
const SPACING = 64;
const DIAL_Y = 34;
const DIGIT_Y = 77;
const INK = 0x2a1a08;
const NEEDLE = 0xc8321e;

const UNIT_W = 50;

export const METER_W = DIALS * SPACING + UNIT_W;

/** Electricity meter: one dial per digit of the score, 0 at the top and clockwise, with the digit below. */
export function createMeter() {
  const view = new Container();
  const dials = Array.from({ length: DIALS }, (_, i) => {
    const x = (i + 0.5) * SPACING;
    const face = new Graphics().circle(0, 0, RADIUS).fill(CREAM).stroke({ width: 3, color: AMBER });
    for (let n = 0; n < 10; n++) {
      const [sin, cos] = [Math.sin((n * Math.PI) / 5), Math.cos((n * Math.PI) / 5)];
      const inner = n % 5 === 0 ? 16 : 19;
      face.moveTo(inner * sin, -inner * cos).lineTo(23 * sin, -23 * cos).stroke({ width: n === 0 ? 4 : 2, color: INK });
    }
    const needle = new Graphics().poly([-4.5, 8, 0, -21, 4.5, 8]).fill(NEEDLE).circle(0, 0, 4).fill(INK);
    const digit = createText({ fontSize: 22, fontWeight: 'bold', fill: CREAM });
    face.position.set(x, DIAL_Y);
    needle.position.set(x, DIAL_Y);
    digit.anchor.set(0.5);
    digit.position.set(x, DIGIT_Y);
    view.addChild(face, needle, digit);
    return { needle, digit };
  });
  const unit = createText({ fontSize: 16, fontWeight: 'bold', fill: AMBER });
  unit.text = 'KWH';
  unit.anchor.set(0, 0.5);
  unit.position.set(DIALS * SPACING, DIGIT_Y);
  view.addChild(unit);

  return {
    view,
    update(score: number) {
      // Like a real meter, it starts over after the last digit.
      const digits = String(score).padStart(DIALS, '0').slice(-DIALS);
      dials.forEach(({ needle, digit }, i) => {
        digit.text = digits[i]!;
        needle.rotation = (Number(digits[i]) * Math.PI) / 5;
      });
    },
  };
}
