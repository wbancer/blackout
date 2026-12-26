import type { Stage } from '../sim/game';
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
    enemies: [
      { kind: 'caterpillar', corridor: 0, x: 950 },
      { kind: 'caterpillar', corridor: 1, x: 1000 },
      { kind: 'caterpillar', corridor: 2, x: 1200 },
    ],
  },
  {
    number: 2,
    rows: 3,
    columns: 2,
    rooms: [
      {
        color: 0x7b4fb5,
        lamps: [680],
        appliances: [{ kind: 'tv', x: 540 }],
        furniture: [{ kind: 'sofa', x: 755 }],
      },
      {
        color: 0xb8902a,
        lamps: [1090, 1330],
        appliances: [{ kind: 'stereo', x: 1180 }],
        furniture: [{ kind: 'plant', x: 1390 }],
      },
      {
        color: 0x4f94b8,
        lamps: [700],
        appliances: [{ kind: 'fridge', x: 530 }],
        furniture: [{ kind: 'table', x: 740 }],
      },
      {
        color: 0x2f7a55,
        lamps: [1260],
        appliances: [{ kind: 'computer', x: 1380 }],
        furniture: [{ kind: 'bed', x: 1165 }],
      },
      {
        color: 0x95603d,
        lamps: [600, 790],
        appliances: [{ kind: 'washer', x: 530 }, { kind: 'washer', x: 660 }],
        furniture: [{ kind: 'plant', x: 840 }],
      },
      {
        color: 0xc04a80,
        lamps: [1220],
        appliances: [{ kind: 'coffee', x: 1100 }],
        furniture: [{ kind: 'sofa', x: 1320 }],
      },
    ],
    enemies: [
      { kind: 'caterpillar', corridor: 0, x: 1200 },
      { kind: 'caterpillar', corridor: 1, x: 750 },
      { kind: 'rat', corridor: 1, x: 1200 },
      { kind: 'rat', corridor: 2, x: 1090 },
      { kind: 'rat', corridor: 2, x: 1270 },
    ],
  },
  {
    number: 4,
    rows: 4,
    columns: 1,
    rooms: [
      {
        color: 0x3b6fb0,
        lamps: [620, 1060],
        appliances: [{ kind: 'fridge', x: 520 }, { kind: 'computer', x: 1330 }],
        furniture: [{ kind: 'bed', x: 800 }, { kind: 'plant', x: 1040 }],
      },
      {
        color: 0xb8563a,
        lamps: [760, 1200],
        appliances: [{ kind: 'washer', x: 560 }, { kind: 'tv', x: 980 }],
        furniture: [{ kind: 'plant', x: 720 }, { kind: 'sofa', x: 1260 }],
      },
      {
        color: 0xc98a24,
        lamps: [860, 1290],
        appliances: [{ kind: 'stereo', x: 640 }, { kind: 'coffee', x: 1390 }],
        furniture: [{ kind: 'table', x: 1000 }, { kind: 'plant', x: 1200 }],
      },
      {
        color: 0x8a4a9c,
        lamps: [500, 930, 1240],
        appliances: [{ kind: 'computer', x: 760 }, { kind: 'fridge', x: 1400 }],
        furniture: [{ kind: 'plant', x: 560 }, { kind: 'sofa', x: 1080 }],
      },
    ],
    enemies: [
      { kind: 'caterpillar', corridor: 0, x: 900 },
      { kind: 'rat', corridor: 1, x: 1000 },
      { kind: 'rat', corridor: 2, x: 700 },
      { kind: 'caterpillar', corridor: 2, x: 1100 },
      { kind: 'caterpillar', corridor: 3, x: 900 },
      { kind: 'bat' },
    ],
  },
  {
    number: 5,
    rows: 3,
    columns: 2,
    rooms: [
      {
        color: 0xc48a2c,
        lamps: [560, 780],
        appliances: [{ kind: 'fridge', x: 520 }],
        furniture: [{ kind: 'sofa', x: 730 }],
      },
      {
        color: 0x2f8f86,
        lamps: [1280],
        appliances: [{ kind: 'coffee', x: 1120 }],
        furniture: [{ kind: 'bed', x: 1310 }],
      },
      {
        color: 0xa8405a,
        lamps: [640],
        appliances: [{ kind: 'stereo', x: 590 }],
        furniture: [{ kind: 'plant', x: 760 }],
      },
      {
        color: 0x5468b8,
        lamps: [1200, 1420],
        appliances: [{ kind: 'tv', x: 1360 }],
        furniture: [{ kind: 'table', x: 1160 }],
      },
      {
        color: 0x8a5bb0,
        lamps: [510, 730],
        appliances: [{ kind: 'computer', x: 560 }, { kind: 'washer', x: 820 }],
        furniture: [{ kind: 'plant', x: 700 }],
      },
      {
        color: 0xa0622e,
        lamps: [1250],
        appliances: [{ kind: 'fridge', x: 1100 }],
        furniture: [{ kind: 'sofa', x: 1310 }],
      },
    ],
    enemies: [
      { kind: 'rat', corridor: 0, x: 700 },
      { kind: 'spider', corridor: 0, x: 1200 },
      { kind: 'spider', corridor: 1, x: 750 },
      { kind: 'rat', corridor: 1, x: 1150 },
      { kind: 'rat', corridor: 2, x: 700 },
      { kind: 'rat', corridor: 2, x: 1200 },
      { kind: 'bat' },
    ],
  },
  {
    number: 7,
    rows: 4,
    columns: 2,
    rooms: [
      {
        color: 0x4a5fae,
        lamps: [680],
        appliances: [{ kind: 'computer', x: 560 }],
        furniture: [{ kind: 'plant', x: 720 }],
      },
      {
        color: 0xb5486f,
        lamps: [1120, 1340],
        appliances: [{ kind: 'stereo', x: 1330 }],
        furniture: [{ kind: 'plant', x: 1120 }],
      },
      {
        color: 0xc9a227,
        lamps: [500, 740],
        appliances: [{ kind: 'coffee', x: 800 }],
        furniture: [{ kind: 'sofa', x: 590 }],
      },
      {
        color: 0xc06a24,
        lamps: [1220],
        appliances: [{ kind: 'washer', x: 1090 }, { kind: 'fridge', x: 1390 }],
        furniture: [{ kind: 'plant', x: 1240 }],
      },
      {
        color: 0x3e8a4e,
        lamps: [620],
        appliances: [{ kind: 'tv', x: 540 }],
        furniture: [{ kind: 'bed', x: 750 }],
      },
      {
        color: 0x2b84a6,
        lamps: [1180, 1320],
        appliances: [{ kind: 'coffee', x: 1400 }],
        furniture: [{ kind: 'sofa', x: 1190 }],
      },
      {
        color: 0x7a479f,
        lamps: [700, 840],
        appliances: [{ kind: 'washer', x: 510 }, { kind: 'stereo', x: 760 }],
        furniture: [{ kind: 'plant', x: 610 }],
      },
      {
        color: 0xa53d34,
        lamps: [1260],
        appliances: [{ kind: 'computer', x: 1110 }],
        furniture: [{ kind: 'table', x: 1320 }],
      },
    ],
    enemies: [
      { kind: 'caterpillar', corridor: 0, x: 700 },
      { kind: 'spider', corridor: 0, x: 1200 },
      { kind: 'rat', corridor: 1, x: 1150 },
      { kind: 'caterpillar', corridor: 1, x: 750 },
      { kind: 'spider', corridor: 2, x: 800 },
      { kind: 'rat', corridor: 2, x: 1200 },
      { kind: 'rat', corridor: 3, x: 750 },
      { kind: 'spider', corridor: 3, x: 1250 },
      { kind: 'bat' },
      { kind: 'spark' },
    ],
  },
  {
    number: 8,
    rows: 5,
    columns: 1,
    rooms: [
      {
        color: 0x5b7f2e,
        lamps: [560, 1000, 1360],
        appliances: [{ kind: 'washer', x: 540 }, { kind: 'stereo', x: 1180 }],
        furniture: [{ kind: 'sofa', x: 800 }, { kind: 'plant', x: 1360 }],
      },
      {
        color: 0xb04a6a,
        lamps: [700, 1270],
        appliances: [{ kind: 'computer', x: 640 }, { kind: 'tv', x: 1100 }],
        furniture: [{ kind: 'bed', x: 870 }, { kind: 'table', x: 1300 }],
      },
      {
        color: 0x2f7ca8,
        lamps: [880, 1290],
        appliances: [{ kind: 'fridge', x: 520 }, { kind: 'coffee', x: 760 }, { kind: 'washer', x: 1380 }],
        furniture: [{ kind: 'plant', x: 620 }, { kind: 'sofa', x: 1080 }],
      },
      {
        color: 0xc7952b,
        lamps: [600, 1160],
        appliances: [{ kind: 'stereo', x: 980 }, { kind: 'computer', x: 1350 }],
        furniture: [{ kind: 'table', x: 620 }, { kind: 'plant', x: 800 }, { kind: 'plant', x: 1180 }],
      },
      {
        color: 0x7d52a6,
        lamps: [500, 740, 1100],
        appliances: [{ kind: 'coffee', x: 640 }, { kind: 'fridge', x: 1410 }],
        furniture: [{ kind: 'sofa', x: 860 }, { kind: 'plant', x: 1040 }, { kind: 'table', x: 1220 }],
      },
    ],
    enemies: [
      { kind: 'caterpillar', corridor: 0, x: 900 },
      { kind: 'rat', corridor: 1, x: 800 },
      { kind: 'spider', corridor: 1, x: 1100 },
      { kind: 'rat', corridor: 2, x: 900 },
      { kind: 'caterpillar', corridor: 3, x: 1150 },
      { kind: 'spider', corridor: 4, x: 850 },
      { kind: 'rat', corridor: 4, x: 1200 },
      { kind: 'bat' },
      { kind: 'spark' },
    ],
  },
  {
    number: 10,
    rows: 4,
    columns: 2,
    rooms: [
      {
        color: 0x1f8a78,
        lamps: [690],
        appliances: [{ kind: 'tv', x: 760 }],
        furniture: [{ kind: 'table', x: 580 }],
      },
      {
        color: 0xb3522e,
        lamps: [1240],
        appliances: [{ kind: 'fridge', x: 1080 }, { kind: 'washer', x: 1400 }],
        furniture: [{ kind: 'plant', x: 1250 }],
      },
      {
        color: 0x6a58b5,
        lamps: [620],
        appliances: [{ kind: 'computer', x: 540 }, { kind: 'fridge', x: 840 }],
        furniture: [{ kind: 'plant', x: 690 }],
      },
      {
        color: 0xc49a2e,
        lamps: [1180, 1310],
        appliances: [{ kind: 'stereo', x: 1350 }],
        furniture: [{ kind: 'table', x: 1138 }],
      },
      {
        color: 0xa83f63,
        lamps: [650, 760],
        appliances: [{ kind: 'coffee', x: 530 }],
        furniture: [{ kind: 'bed', x: 740 }],
      },
      {
        color: 0x3f86b0,
        lamps: [1200],
        appliances: [{ kind: 'washer', x: 1080 }, { kind: 'computer', x: 1370 }],
        furniture: [{ kind: 'plant', x: 1210 }],
      },
      {
        color: 0x4c8f3f,
        lamps: [620, 850],
        appliances: [{ kind: 'stereo', x: 570 }, { kind: 'washer', x: 830 }],
        furniture: [{ kind: 'plant', x: 730 }],
      },
      {
        color: 0x8d4fa0,
        lamps: [1150, 1290],
        appliances: [{ kind: 'coffee', x: 1400 }],
        furniture: [{ kind: 'bed', x: 1190 }],
      },
    ],
    enemies: [
      { kind: 'rat', corridor: 0, x: 700 },
      { kind: 'rat', corridor: 0, x: 1200 },
      { kind: 'spider', corridor: 1, x: 800 },
      { kind: 'rat', corridor: 1, x: 1200 },
      { kind: 'rat', corridor: 2, x: 700 },
      { kind: 'spider', corridor: 2, x: 1200 },
      { kind: 'caterpillar', corridor: 3, x: 750 },
      { kind: 'spider', corridor: 3, x: 1200 },
      { kind: 'bat' },
      { kind: 'spark' },
    ],
  },
  {
    number: 12,
    rows: 5,
    columns: 2,
    rooms: [
      {
        color: 0xb23a48,
        lamps: [580, 760],
        appliances: [{ kind: 'coffee', x: 540 }],
        furniture: [{ kind: 'table', x: 740 }],
      },
      {
        color: 0x2c7f9e,
        lamps: [1100, 1260],
        appliances: [{ kind: 'computer', x: 1120 }, { kind: 'washer', x: 1400 }],
        furniture: [{ kind: 'plant', x: 1230 }, { kind: 'plant', x: 1310 }],
      },
      {
        color: 0xcf8a1f,
        lamps: [640, 740],
        appliances: [{ kind: 'washer', x: 540 }, { kind: 'fridge', x: 840 }],
        furniture: [{ kind: 'plant', x: 690 }],
      },
      {
        color: 0x5a4fa3,
        lamps: [1220, 1310],
        appliances: [{ kind: 'tv', x: 1090 }],
        furniture: [{ kind: 'bed', x: 1310 }],
      },
      {
        color: 0x3d8b57,
        lamps: [700],
        appliances: [{ kind: 'stereo', x: 625 }],
        furniture: [{ kind: 'plant', x: 490 }, { kind: 'plant', x: 800 }],
      },
      {
        color: 0xa14f8c,
        lamps: [1180, 1330],
        appliances: [{ kind: 'coffee', x: 1090 }, { kind: 'fridge', x: 1410 }],
        furniture: [{ kind: 'plant', x: 1250 }],
      },
      {
        color: 0x9c6b34,
        lamps: [500, 740],
        appliances: [{ kind: 'computer', x: 810 }],
        furniture: [{ kind: 'sofa', x: 590 }],
      },
      {
        color: 0x3a62b0,
        lamps: [1260],
        appliances: [{ kind: 'washer', x: 1080 }, { kind: 'washer', x: 1190 }, { kind: 'stereo', x: 1350 }],
        furniture: [],
      },
      {
        color: 0x7c8a2b,
        lamps: [540, 690],
        appliances: [{ kind: 'fridge', x: 510 }, { kind: 'coffee', x: 640 }],
        furniture: [{ kind: 'plant', x: 800 }],
      },
      {
        color: 0xc2553f,
        lamps: [1260, 1430],
        appliances: [{ kind: 'computer', x: 1360 }],
        furniture: [{ kind: 'table', x: 1150 }],
      },
    ],
    enemies: [
      { kind: 'caterpillar', corridor: 0, x: 1200 },
      { kind: 'spider', corridor: 0, x: 750 },
      { kind: 'rat', corridor: 1, x: 700 },
      { kind: 'spider', corridor: 1, x: 1200 },
      { kind: 'rat', corridor: 2, x: 750 },
      { kind: 'spider', corridor: 2, x: 1200 },
      { kind: 'caterpillar', corridor: 3, x: 700 },
      { kind: 'rat', corridor: 3, x: 1200 },
      { kind: 'spider', corridor: 4, x: 750 },
      { kind: 'rat', corridor: 4, x: 1200 },
      { kind: 'bat' },
      { kind: 'spark' },
      { kind: 'spark', from: 'left' },
    ],
  },
];

/**
 * Where the address asks to start: at the house with a building number (`?house=2`), or in the sewer that
 * leaves it (`?sewer=2`). Anything else means the first house.
 */
export function startFrom(search: string): [index: number, kind: Stage['kind']] {
  const params = new URLSearchParams(search);
  const indexOf = (key: string) => HOUSES.findIndex((h) => h.number === Number(params.get(key)));
  const sewer = indexOf('sewer');
  if (sewer >= 0 && sewer < HOUSES.length - 1) return [sewer, 'sewer'];
  return [Math.max(0, indexOf('house')), 'house'];
}
