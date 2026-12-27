import { Container } from 'pixi.js';
import type { Score } from '../high-scores';
import { AMBER, CREAM, createText } from './paint';

const TOP = 290;
const STEP = 106;
/** Left edge of each column; that of the score is its right one. */
const COLUMNS = { place: 380, score: 700, reached: 780, from: 1090, date: 1380 };
const DIM = 0xb3b0c0;

const day = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

/** The high scores, or an invitation as long as there are none. */
export function createScoreTable(scores: readonly Score[]): Container {
  const view = new Container();
  const write = (text: string, x: number, y: number, fontSize: number, fill: number, anchor = 0) => {
    const line = createText({ fontSize, fill, fontWeight: 'bold' });
    line.text = text;
    line.anchor.set(anchor, 0.5);
    line.position.set(x, y);
    view.addChild(line);
  };
  if (scores.length === 0) write('None so far. The city is dark: light it up!', COLUMNS.place, TOP + STEP, 40, DIM);
  scores.forEach(({ score, reached, from, date }, i) => {
    const y = TOP + i * STEP;
    write(`${i + 1}`, COLUMNS.place, y, 44, i === 0 ? AMBER : DIM);
    write(String(score), COLUMNS.score, y, 52, i === 0 ? AMBER : CREAM, 1);
    write(reached === 'all' ? 'all houses' : `house ${reached}`, COLUMNS.reached, y, 36, CREAM);
    if (from !== null) write(`from house ${from}`, COLUMNS.from, y, 32, DIM);
    write(day.format(new Date(date)), COLUMNS.date, y, 32, DIM);
  });
  return view;
}
