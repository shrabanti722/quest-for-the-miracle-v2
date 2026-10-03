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
  /** the stepping stones across the stream (the fourth path crosses at y) */
  crossing: { x0: number; x1: number; y: number };
  /** the natural rock ledges where the fourth path goes down from the stone */
  ledges: { x0: number; x1: number };
  /** base centres of the occluding tree sprites */
  grove: NetPt;
  pine: NetPt;
  flower: NetPt;
}

const P = (pts: [number, number][]): NetPt[] => pts.map(([x, y]) => ({ x, y }));

export const DEFAULT_POINTS: ValleyPoints = {
  net: {
    plazas: [
      { id: 'hub', x: 1142, y: 590, rx: 192, ry: 36, tags: ['hub'] },
      { id: 'eturn', x: 1828, y: 538, rx: 80, ry: 31, tags: ['e-turn'] },
      { id: 'junction', x: 470, y: 601, rx: 58, ry: 21, tags: [] },
    ],
    corridors: [
      { id: 'entry', hw: 17, tags: [], pts: P([[28, 606], [200, 606], [340, 604], [470, 602]]) },
      { id: 'wfront', hw: 17, tags: ['w-front'], pts: P([[470, 602], [640, 604], [810, 604], [970, 598]]) },
      { id: 'wbend', hw: 14, tags: ['w-turn'], pts: P([[470, 600], [542, 581], [632, 562], [732, 548], [840, 540]]) },
      { id: 'wback', hw: 14, tags: ['w-back'], pts: P([[840, 540], [928, 541], [1016, 557]]) },
      { id: 'eout', hw: 15, tags: ['e-out'], pts: P([[1316, 581], [1440, 575], [1580, 569], [1700, 562], [1780, 552]]) },
      { id: 'eback', hw: 13, tags: ['e-back'], pts: P([[1798, 511], [1690, 500], [1550, 496], [1410, 504], [1310, 524], [1260, 553], [1244, 567]]) },
      {
        id: 'true',
        hw: 16,
        tags: ['true'],
        gate: 'open',
        pts: P([
          [1294, 609],
          [1362, 629],
          [1448, 646],
          [1600, 653],
          [1760, 654],
          [1900, 652],
          [1978, 651],
          [2056, 650],
          [2160, 643],
          [2280, 630],
          [2400, 618],
          [2490, 612],
        ]),
      },
    ],
  },
  stone: { x: 1110, y: 554 },
  seat: { x: 1186, y: 606 },
  quiet: { x: 1230, y: 601 },
  crossing: { x0: 1922, x1: 2034, y: 651 },
  ledges: { x0: 1268, x1: 1464 },
  grove: { x: 1610, y: 543 },
  pine: { x: 610, y: 584 },
  flower: { x: 1113, y: 415 },
};

export function valleyPoints(raw: Record<string, unknown> | undefined): ValleyPoints {
  const p = (raw ?? {}) as Partial<ValleyPoints>;
  return { ...DEFAULT_POINTS, ...p, net: p.net?.corridors?.length ? p.net : DEFAULT_POINTS.net };
}

/** A corridor's points by id. */
export function corridorPts(P: ValleyPoints, id: string): NetPt[] {
  return P.net.corridors.find((c) => c.id === id)?.pts ?? [];
}
