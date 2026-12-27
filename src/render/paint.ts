import { Container, FillGradient, Graphics, Text, type TextStyleOptions } from 'pixi.js';

export const AMBER = 0xffb52e;
export const CABLE = 0x9c3a88;
export const CABLE_LIVE = 0xff62e2;
export const LIVE_GREEN = 0x6be08a;
export const CREAM = 0xf6ead2;
export const ALARM = 0xff5a3c;

/** For what is drawn anew at every frame: it goes to the graphics card in one go with its neighbours, instead of by itself. */
export function createMoving(): Graphics {
  const g = new Graphics();
  g.context.batchMode = 'batch';
  return g;
}

/**
 * What seldom changes, as a group for itself. Pixi goes through a whole group again whenever a drawing in it is made anew or
 * comes into view, so that these are kept apart from what moves, and all go to the graphics card in a few pieces.
 */
export function createStill(...children: Container[]): Container {
  const view = new Container({ isRenderGroup: true });
  view.addChild(...children);
  const join = (part: Container) => {
    if (part instanceof Graphics) part.context.batchMode = 'batch';
    part.children.forEach(join);
  };
  join(view);
  return view;
}

const css = (color: number, alpha: number) =>
  `rgba(${color >> 16}, ${(color >> 8) & 255}, ${color & 255}, ${alpha})`;

const glows = new Map<number, FillGradient>();

/** Soft round light. */
export function drawGlow(g: Graphics, x: number, y: number, radius: number, color: number): void {
  let fill = glows.get(color);
  if (!fill) {
    fill = new FillGradient({
      type: 'radial',
      center: { x: 0.5, y: 0.5 },
      innerRadius: 0,
      outerCenter: { x: 0.5, y: 0.5 },
      outerRadius: 0.5,
      colorStops: [
        { offset: 0, color: css(color, 0.55) },
        { offset: 0.4, color: css(color, 0.2) },
        { offset: 1, color: css(color, 0) },
      ],
    });
    glows.set(color, fill);
  }
  g.circle(x, y, radius).fill(fill);
}

const strips = new Map<string, FillGradient>();

/** Soft light on both sides of a line that is upright or level. */
export function drawStrip(g: Graphics, x1: number, y1: number, x2: number, y2: number, radius: number, color: number): void {
  const level = y1 === y2;
  const key = `${level} ${color}`;
  let fill = strips.get(key);
  if (!fill) {
    const stops = [0, 0.06, 0.24, 0.62, 1, 0.62, 0.24, 0.06, 0];
    fill = new FillGradient({
      type: 'linear',
      start: { x: 0, y: 0 },
      end: level ? { x: 0, y: 1 } : { x: 1, y: 0 },
      colorStops: stops.map((alpha, i) => ({ offset: i / (stops.length - 1), color: css(color, 0.55 * alpha) })),
    });
    strips.set(key, fill);
  }
  if (level) g.rect(Math.min(x1, x2), y1 - radius, Math.abs(x2 - x1), 2 * radius);
  else g.rect(x1 - radius, Math.min(y1, y2), 2 * radius, Math.abs(y2 - y1));
  g.fill(fill);
}

/** Part of a circle by itself: `arc` alone would be joined to whatever was drawn before it. */
export const traceArc = (g: Graphics, x: number, y: number, r: number, from: number, to: number): Graphics =>
  g.moveTo(x + r * Math.cos(from), y + r * Math.sin(from)).arc(x, y, r, from, to);

/** The same colour nearer to white (`change` up to 1) or to black (down to -1). */
export function shade(color: number, change: number): number {
  const goal = change > 0 ? 255 : 0;
  const mix = (shift: number) => {
    const value = (color >> shift) & 255;
    return Math.round(value + (goal - value) * Math.abs(change)) << shift;
  };
  return mix(16) | mix(8) | mix(0);
}

/** Top-to-bottom gradient over the shape it fills or, with a `height`, from y = 0 to there whatever the shape. */
export const verticalFade = (top: number, topAlpha: number, bottom: number, bottomAlpha: number, height?: number): FillGradient =>
  new FillGradient({
    type: 'linear',
    textureSpace: height === undefined ? 'local' : 'global',
    start: { x: 0, y: 0 },
    end: { x: 0, y: height ?? 1 },
    colorStops: [
      { offset: 0, color: css(top, topAlpha) },
      { offset: 1, color: css(bottom, bottomAlpha) },
    ],
  });

/** Text that stays sharp however much the world is scaled up. */
export function createText(style: TextStyleOptions): Text {
  const text = new Text({ style: { fontFamily: 'Trebuchet MS, Verdana, DejaVu Sans, sans-serif', ...style } });
  text.onRender = (renderer) => {
    const resolution = renderer.resolution * text.worldTransform.a;
    if (text.resolution !== resolution) text.resolution = resolution;
  };
  return text;
}
