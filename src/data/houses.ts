import type { HouseDef } from '../sim/house/def';

export const HOUSES: HouseDef[] = [
  {
    number: 1,
    rows: 3,
    columns: 1,
    rooms: [
      {
        color: 0xb5352f,
        lamps: [700, 1200],
        appliances: [{ kind: 'tv', x: 600 }, { kind: 'stereo', x: 1320 }],
        furniture: [{ kind: 'sofa', x: 940 }, { kind: 'plant', x: 1140 }],
      },
      {
        color: 0xc97a16,
        lamps: [740, 1180],
        appliances: [{ kind: 'coffee', x: 540 }, { kind: 'fridge', x: 1390 }],
        furniture: [{ kind: 'table', x: 960 }],
      },
      {
        color: 0x1f7f86,
        lamps: [960],
        appliances: [{ kind: 'computer', x: 860 }, { kind: 'washer', x: 1280 }],
        furniture: [{ kind: 'bed', x: 600 }, { kind: 'plant', x: 1040 }],
      },
    ],
  },
];
