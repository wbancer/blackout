import { buildSewer, STREET, type SewerLayout } from '../src/sim/sewer/layout';

/**
 * A small sewer of 10 columns with three houses: 1 above column 1 (the start), 2 above 5 and 3 above 8 (the goal).
 * Ladders: column 2 from tier 0 to 1, column 4 from 0 to 2. Walls: tier 0 before columns 3 and 7, tier 1 before 6.
 */
export const smallSewer = (): SewerLayout =>
  buildSewer({
    columns: 10,
    houses: [{ number: 1, column: 1 }, { number: 2, column: 5 }, { number: 3, column: 8 }],
    walls: [[3, 7], [6], [], []],
    shafts: [
      ...[1, 5, 8].map((column) => ({ column, top: STREET, bottom: 0 })),
      { column: 2, top: 0, bottom: 1 },
      { column: 4, top: 0, bottom: 2 },
    ],
  });
