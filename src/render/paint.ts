import { FillGradient, Text, type Graphics, type TextStyleOptions } from 'pixi.js';

export const AMBER = 0xffb52e;
export const CABLE = 0x9c3a88;
export const CABLE_LIVE = 0xff62e2;
export const LIVE_GREEN = 0x6be08a;
export const CREAM = 0xf6ead2;
export const ALARM = 0xff5a3c;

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

/** Top-to-bottom gradient over the shape it fills. */
export const verticalFade = (top: number, topAlpha: number, bottom: number, bottomAlpha: number): FillGradient =>
  new FillGradient({
    type: 'linear',
    start: { x: 0, y: 0 },
    end: { x: 0, y: 1 },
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
