// Plan coordinates are shared by gameplay, navigation, radar and instanced scenery.
export const extent = 42;
export const reactorRadius = 1.65;
const blocks = (kind, rows) => rows.map(([x, z, w, d, h]) => ({ kind, x, z, w, d, h }));
export const obstacles = [
  ...blocks('block', [
    [-15, -12, 8, 6, 6],
    [14, -12, 7, 9, 8],
    [-18, 11, 6, 9, 10],
    [15, 12, 8, 7, 6],
  ]),
  ...blocks('factory', [
    [-29, -16, 11, 12, 9],
    [-12, -31, 13, 8, 7],
    [28, -27, 12, 10, 8],
  ]),
  ...blocks('depot', [
    [29, 15, 10, 12, 6],
    [-15, 31, 12, 7, 5],
  ]),
  ...blocks('ruin', [
    [-31, 27, 9, 9, 6],
    [14, 31, 9, 8, 5],
    [31, -10, 7, 7, 5],
  ]),
  ...blocks('container', [
    [-10, 20, 5, 2.8],
    [10, -22, 5, 2.8],
    [-23, -2, 3, 6],
    [23, 3, 3, 6],
    [25, 27, 6, 2.8],
    [31, 32, 6, 2.8],
    [20, 23, 3, 6],
    [-31, 13, 3, 7],
    [-27, 17, 3, 7],
    [10, -31, 6, 3],
    [15, -35, 6, 3],
    [-32, -31, 6, 3],
  ]),
  ...blocks('crate', [
    [-9, 5, 2.1, 2.1],
    [8, -6, 2.1, 2.1],
    [32, 26, 2, 2],
    [-25, -27, 2, 2],
  ]),
  ...blocks(
    'tree',
    [
      [-35, 6],
      [-24, 32],
      [-22, 23],
      [7, 34],
      [34, -18],
      [-34, -26],
      [35, 8],
    ].map(([x, z]) => [x, z, 0.48, 0.48]),
  ),
  ...blocks(
    'lamp',
    [-32, -19, -10, 10, 21, 31]
      .flatMap((z) => [-6.6, 6.6].map((x) => [x, z, 0.22, 0.22]))
      .filter(([x, z]) => !((x < 0 && z === -32) || (x > 0 && z === 31))),
  ),
];
export const gates = [];
for (const sign of [-1, 1])
  for (const lane of [-18, 0, 18]) {
    gates.push({ x: sign * extent, z: lane }, { x: lane, z: sign * extent });
  }
export const entries = gates.flatMap((gate) =>
  [-2, 0, 2].map((offset) => ({
    gate,
    x: Math.abs(gate.x) === extent ? Math.sign(gate.x) * (extent - 2) : gate.x + offset,
    z: Math.abs(gate.z) === extent ? Math.sign(gate.z) * (extent - 2) : gate.z + offset,
  })),
);
export const sites = [
  { x: -29, z: -25, name: 'Литейный цех' },
  { x: 23, z: -17, name: 'Насосная' },
  { x: 26, z: 32, name: 'Грузовой двор' },
  { x: -30, z: 35, name: 'Старый квартал' },
];
