/**
 * Valley layout points. layout.json (written by tools/art/valley.py) is the
 * source of truth; these defaults mirror it so the chapter still works with
 * `?art=0` (no layout file) or a partial file.
 */
import type { NetDef, NetPt } from './net';

export interface ValleyPoints {
  net: NetDef;
  /** base centre of the split stone */
  stone: NetPt;
  /** where the traveller sits beside the quiet figure */
  seat: NetPt;
  /** the quiet figure */
  quiet: NetPt;
  bridge: { x0: number; x1: number; y: number };
  /** base centres of the occluding tree sprites */
  grove: NetPt;
  pine: NetPt;
  flower: NetPt;
}

const P = (pts: [number, number][]): NetPt[] => pts.map(([x, y]) => ({ x, y }));

export const DEFAULT_POINTS: ValleyPoints = {
  net: {
    plazas: [
      { id: 'hub', x: 1322, y: 590, rx: 192, ry: 36, tags: ['hub'] },
      { id: 'eturn', x: 2008, y: 538, rx: 80, ry: 31, tags: ['e-turn'] },
      { id: 'junction', x: 650, y: 601, rx: 58, ry: 21, tags: [] },
    ],
    corridors: [
      { id: 'entry', hw: 17, tags: [], pts: P([[28, 606], [220, 606], [420, 604], [650, 602]]) },
      { id: 'wfront', hw: 17, tags: ['w-front'], pts: P([[650, 602], [820, 604], [990, 604], [1150, 598]]) },
      { id: 'wbend', hw: 14, tags: ['w-turn'], pts: P([[650, 600], [722, 581], [812, 562], [912, 548], [1020, 540]]) },
      { id: 'wback', hw: 14, tags: ['w-back'], pts: P([[1020, 540], [1108, 541], [1196, 557]]) },
      { id: 'eout', hw: 15, tags: ['e-out'], pts: P([[1496, 581], [1620, 575], [1760, 569], [1880, 562], [1960, 552]]) },
      { id: 'eback', hw: 13, tags: ['e-back'], pts: P([[1978, 511], [1870, 500], [1730, 496], [1590, 504], [1490, 524], [1440, 553], [1424, 567]]) },
      {
        id: 'true',
        hw: 16,
        tags: ['true'],
        gate: 'open',
        pts: P([
          [1474, 609],
          [1542, 629],
          [1628, 646],
          [1780, 653],
          [1960, 653],
          [2075, 652],
          [2225, 651],
          [2380, 645],
          [2560, 633],
          [2760, 617],
          [2960, 605],
          [3150, 599],
          [3290, 597],
        ]),
      },
    ],
  },
  stone: { x: 1290, y: 554 },
  seat: { x: 1366, y: 606 },
  quiet: { x: 1410, y: 601 },
  bridge: { x0: 2075, x1: 2225, y: 652 },
  grove: { x: 1790, y: 543 },
  pine: { x: 790, y: 584 },
  flower: { x: 1291, y: 415 },
};

export function valleyPoints(raw: Record<string, unknown> | undefined): ValleyPoints {
  const p = (raw ?? {}) as Partial<ValleyPoints>;
  return { ...DEFAULT_POINTS, ...p, net: p.net?.corridors?.length ? p.net : DEFAULT_POINTS.net };
}

/** A corridor's points by id. */
export function corridorPts(P: ValleyPoints, id: string): NetPt[] {
  return P.net.corridors.find((c) => c.id === id)?.pts ?? [];
}
