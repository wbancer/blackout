import { Container, Graphics, GraphicsContext } from 'pixi.js';
import { ALARM, AMBER, CREAM, createText, shade, traceArc } from './paint';
import { createNeedle } from './needle';

const RADIUS = 27;
const SPACING = 64;
const DIAL_Y = 34;
const DIGIT_Y = 77;
const INK = 0x2a1a08;
const NEEDLE = 0xbf1f0c;
const BRASS = 0xc9973f;
const DRUM = 0x090b11;
const LOW = 0xff4229;
/** One slow blink of a low battery. */
const BLINK_SECONDS = 1.2;

let parts: { face: GraphicsContext; needle: GraphicsContext; glass: GraphicsContext } | undefined;

/** What all dials are made of: their own size, with the middle at the origin. */
function dialParts() {
  if (parts) return parts;
  const face = new GraphicsContext().circle(0, 0, RADIUS - 2).fill(shade(CREAM, -0.16)).ellipse(0, 1.5, RADIUS - 3.5, RADIUS - 4).fill(CREAM);
  for (let n = 0; n < 10; n++) {
    const [sin, cos] = [Math.sin((n * Math.PI) / 5), Math.cos((n * Math.PI) / 5)];
    const inner = n % 5 === 0 ? 15 : 18;
    face.moveTo(inner * sin, -inner * cos).lineTo(22 * sin, -22 * cos).stroke({ width: n === 0 ? 4 : 2, color: INK });
  }
  const needle = new GraphicsContext().poly([-4.8, 9, -1, -21, 1, -21, 4.8, 9]).fill(NEEDLE).poly([-4.8, 9, -1, -21, 0, -21, 0, 9]).fill(shade(NEEDLE, 0.18));
  needle.circle(0, 0, 4.4).fill(INK).circle(0, 0, 2.2).fill(BRASS);
  // The glass throws back a bit of light, and the brass rim holds it.
  const glass = new Graphics().circle(0, 0, RADIUS).stroke({ width: 5, color: shade(BRASS, -0.55) }).circle(0, 0, RADIUS).stroke({ width: 3, color: BRASS });
  traceArc(glass, 0, 0, RADIUS, -2.7, -0.9).stroke({ width: 1.6, color: shade(BRASS, 0.6) });
  glass.ellipse(-8, -14, 9, 5).fill({ color: 0xffffff, alpha: 0.2 });
  return (parts = { face, needle, glass: glass.context });
}

/** Meter with one dial per digit, 0 at the top and clockwise, with the digit below. */
export function createMeter(count: number, unit: string) {
  const view = new Container();
  const { face: faceShape, needle: needleShape, glass } = dialParts();
  const dials = Array.from({ length: count }, (_, i) => {
    const x = (i + 0.5) * SPACING;
    const [face, shadow, needle, cover] = [new Graphics(faceShape), new Graphics(needleShape), new Graphics(needleShape), new Graphics(glass)];
    for (const g of [face, shadow, needle, cover]) g.position.set(x, DIAL_Y);
    shadow.position.set(x + 1.5, DIAL_Y + 2.5);
    shadow.tint = 0x000000;
    shadow.alpha = 0.25;
    // The digit is on a drum behind a little window.
    const drum = new Graphics().roundRect(x - 14, DIGIT_Y - 13, 28, 25, 4).fill(DRUM).roundRect(x - 14, DIGIT_Y + 11, 28, 1.5, 0.7).fill({ color: 0xffffff, alpha: 0.16 });
    const digit = createText({ fontSize: 22, fontWeight: 'bold', fill: CREAM });
    digit.anchor.set(0.5);
    digit.position.set(x, DIGIT_Y);
    view.addChild(face, shadow, needle, cover, drum, digit);
    return { face, shadow, needle, digit, swing: createNeedle() };
  });
  const label = createText({ fontSize: 16, fontWeight: 'bold', fill: AMBER });
  label.text = unit;
  label.anchor.set(0, 0.5);
  label.position.set(count * SPACING + 2, DIGIT_Y);
  view.addChild(label);
  let time = 0;

  return {
    view,
    width: label.x + label.width,
    /** `isLow`: there is not much left, which its dials show by going red. */
    update(value: number, seconds: number, isLow = false) {
      time = isLow ? time + seconds : 0;
      // Red at once, and then slowly back and forth.
      const red = isLow ? 0.74 + 0.26 * Math.cos((2 * Math.PI * time) / BLINK_SECONDS) : 0;
      // Like a real meter, it starts over after the last digit.
      const digits = String(value).padStart(count, '0').slice(-count);
      dials.forEach(({ face, shadow, needle, digit, swing }, i) => {
        face.tint = shade(LOW, 1 - red);
        // Red on red would not be seen.
        needle.tint = isLow ? INK : 0xffffff;
        digit.text = digits[i]!;
        digit.tint = isLow ? shade(ALARM, 0.35) : 0xffffff;
        needle.rotation = shadow.rotation = swing.update(Number(digits[i]), seconds);
      });
    },
  };
}
