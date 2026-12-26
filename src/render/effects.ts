import { Container, Graphics, type Text } from 'pixi.js';
import { createText, drawGlow } from './paint';

const POPUP_SECONDS = 1.3;
const POPUP_RISE = 70;
/** Popups that start together at one place are stacked. */
const POPUP_LINE = 36;
export const ZAP_SECONDS = 0.8;
const ELECTRIC = 0x8fe9ff;
const GRAVITY = 900;

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: number;
  age: number;
  life: number;
}

const random = (min: number, max: number) => min + Math.random() * (max - min);

/** Short-lived pictures in level coordinates. They know nothing of the game and take care of their own end. */
export function createEffects() {
  const view = new Container();
  const zapLayer = new Container();
  const particlePicture = new Graphics();
  view.addChild(zapLayer, particlePicture);
  let particles: Particle[] = [];
  let popups: { text: Text; x: number; y: number; age: number }[] = [];
  let zaps: { bolts: Graphics; body: Graphics; x: number; middle: number; age: number }[] = [];

  return {
    view,
    /** Sparks, crumbs or dust flying off from one point. */
    burst(x: number, y: number, color: number, count: number, speed = 260) {
      for (let i = 0; i < count; i++) {
        const angle = random(-Math.PI, 0);
        const v = random(0.3, 1) * speed;
        const life = random(0.3, 0.7);
        particles.push({ x, y, vx: v * Math.cos(angle), vy: v * Math.sin(angle), size: random(2.5, 5), color, age: 0, life });
      }
    },
    /** Text that floats up from (x, y). */
    popup(x: number, y: number, content: string, color: number) {
      const text = createText({ fontSize: 34, fontWeight: 'bold', fill: color, stroke: { color: 0x120c1c, width: 6 } });
      text.text = content;
      text.anchor.set(0.5);
      const below = popups.filter((p) => p.age < 0.4 && Math.abs(p.x - x) < 120 && Math.abs(p.y - y) < 120).length;
      popups.push({ text, x, y: y - below * POPUP_LINE, age: 0 });
      view.addChild(text);
    },
    /** Lightning around a body, which `draw` pictures as it looks under current. Its middle is `up` above y. */
    zap(x: number, y: number, draw: (g: Graphics) => void, up = 18) {
      const body = new Graphics();
      draw(body);
      body.position.set(x, y);
      const bolts = new Graphics();
      zapLayer.addChild(bolts, body);
      zaps.push({ bolts, body, x, middle: y - up, age: 0 });
    },
    update(seconds: number) {
      particlePicture.clear();
      for (const p of particles) {
        p.age += seconds;
        p.vy += GRAVITY * seconds;
        p.x += p.vx * seconds;
        p.y += p.vy * seconds;
        const left = 1 - p.age / p.life;
        if (left > 0) particlePicture.circle(p.x, p.y, p.size * (0.4 + 0.6 * left)).fill(p.color);
      }
      particles = particles.filter((p) => p.age < p.life);

      for (const p of popups) {
        p.age += seconds;
        const t = Math.min(1, p.age / POPUP_SECONDS);
        p.text.position.set(p.x, p.y - POPUP_RISE * (1 - (1 - t) ** 2));
        p.text.alpha = Math.min(1, 3 * (1 - t));
        if (t === 1) p.text.destroy();
      }
      popups = popups.filter((p) => p.age < POPUP_SECONDS);

      for (const z of zaps) {
        z.age += seconds;
        const left = 1 - z.age / ZAP_SECONDS;
        if (left <= 0) {
          z.bolts.destroy();
          z.body.destroy();
          continue;
        }
        drawBolts(z.bolts, z.x, z.middle, left);
        z.body.x = z.x + random(-3, 3);
        z.body.alpha = Math.min(1, 3 * left);
      }
      zaps = zaps.filter((z) => z.age < ZAP_SECONDS);
    },
  };
}

export type Effects = ReturnType<typeof createEffects>;

/** New at every frame; `strength` goes from 1 to 0. */
function drawBolts(g: Graphics, x: number, y: number, strength: number) {
  g.clear();
  drawGlow(g, x, y, 170 * (0.5 + strength / 2), ELECTRIC);
  g.ellipse(x, y, 58, 36).fill({ color: ELECTRIC, alpha: 0.45 + 0.4 * strength });
  const bolts = Array.from({ length: 9 }, (_, i) => {
    const angle = (i / 9) * 2 * Math.PI + random(-0.2, 0.2);
    const length = random(70, 120) * (0.4 + 0.6 * strength);
    return [0.35, 0.55, 0.75, 1].flatMap((r) => {
      const bend = angle + random(-0.3, 0.3);
      return [x + length * r * Math.cos(bend), y + length * r * 0.75 * Math.sin(bend)];
    });
  });
  for (const style of [{ width: 8, color: ELECTRIC, alpha: 0.6 }, { width: 3, color: 0xffffff }]) {
    for (const points of bolts) g.poly(points, false);
    g.stroke({ ...style, join: 'round' });
  }
}
