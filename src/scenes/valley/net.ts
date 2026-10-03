/**
 * The valley's walk network: a few plazas (ellipses) joined by corridors
 * (polylines with a half-width). It replaces the flat walk band of the other
 * worlds so the paths can really loop: the traveller can walk out along one leg
 * of a loop and come back along another, with no teleport.
 *
 * Geometry comes from layout.json (points.net, written by tools/art/valley.py,
 * which paints the very same paths). Distances use a "ground" metric where a
 * vertical pixel counts double (the ground plane is seen at a shallow angle).
 *
 *   constrain(x, y)   nearest walkable point (used for movement and taps)
 *   route(from, to)   waypoints along the paths (taps, Show the way, the accessible route)
 *   tagsAt(x, y)      which part of the valley a point is on (loop detection)
 *   setGate('open')   the fourth path becomes walkable
 *   steer(...)        forgiving keyboard / stick steering where paths branch: a blocked
 *                     step follows the branch whose direction best matches the input
 */
export interface NetPt {
  x: number;
  y: number;
}
export interface PlazaDef {
  id: string;
  x: number;
  y: number;
  rx: number;
  ry: number;
  tags: string[];
  gate?: string | null;
}
export interface CorridorDef {
  id: string;
  hw: number;
  tags: string[];
  gate?: string | null;
  pts: NetPt[];
}
export interface NetDef {
  plazas: PlazaDef[];
  corridors: CorridorDef[];
}

/** vertical pixels count double on the ground plane */
const SY = 2;

interface Seg {
  kind: 'seg';
  a: NetPt;
  b: NetPt;
  /** radius in metric space */
  r: number;
  tags: string[];
  gate: string | null;
  /** graph node ids of a and b */
  na: number;
  nb: number;
  /** corridor id (steering hysteresis follows a whole corridor) */
  cid: string;
}
interface Ell {
  kind: 'ell';
  x: number;
  y: number;
  rx: number;
  ry: number;
  tags: string[];
  gate: string | null;
  /** graph node id of the centre */
  nc: number;
}
type Shape = Seg | Ell;

interface Node {
  x: number;
  y: number;
  gate: string | null;
  edges: { to: number; w: number; gate: string | null }[];
}

const metric = (ax: number, ay: number, bx: number, by: number) => Math.hypot(ax - bx, (ay - by) * SY);

export class WalkNet {
  readonly shapes: Shape[] = [];
  private nodes: Node[] = [];
  private gates = new Set<string>();

  constructor(def: NetDef) {
    const node = (x: number, y: number, gate: string | null) => {
      this.nodes.push({ x, y, gate, edges: [] });
      return this.nodes.length - 1;
    };
    const link = (a: number, b: number, gate: string | null) => {
      const A = this.nodes[a];
      const B = this.nodes[b];
      const w = metric(A.x, A.y, B.x, B.y);
      A.edges.push({ to: b, w, gate });
      B.edges.push({ to: a, w, gate });
    };
    const ells: Ell[] = [];
    for (const p of def.plazas) {
      const e: Ell = { kind: 'ell', x: p.x, y: p.y, rx: p.rx, ry: p.ry, tags: p.tags, gate: p.gate ?? null, nc: node(p.x, p.y, p.gate ?? null) };
      ells.push(e);
      this.shapes.push(e);
    }
    const ends: { n: number; hw: number; gate: string | null; cid: string }[] = [];
    for (const c of def.corridors) {
      const gate = c.gate ?? null;
      const ids = c.pts.map((p) => node(p.x, p.y, gate));
      for (let i = 0; i < c.pts.length - 1; i++) {
        this.shapes.push({ kind: 'seg', a: c.pts[i], b: c.pts[i + 1], r: c.hw * SY, tags: c.tags, gate, na: ids[i], nb: ids[i + 1], cid: c.id });
        link(ids[i], ids[i + 1], gate);
      }
      ends.push({ n: ids[0], hw: c.hw, gate, cid: c.id }, { n: ids[ids.length - 1], hw: c.hw, gate, cid: c.id });
    }
    // corridor ends join the plazas they reach into, and each other where they meet
    for (const e of ends) {
      const p = this.nodes[e.n];
      for (const el of ells) {
        const v = ((p.x - el.x) / el.rx) ** 2 + ((p.y - el.y) / (el.ry + e.hw)) ** 2;
        if (v <= 1.02) link(e.n, el.nc, e.gate ?? el.gate);
      }
      for (const o of ends) {
        if (o === e || o.cid === e.cid) continue;
        const q = this.nodes[o.n];
        if (metric(p.x, p.y, q.x, q.y) < 8) link(e.n, o.n, e.gate ?? o.gate);
      }
    }
  }

  setGate(name: string, open: boolean): void {
    if (open) this.gates.add(name);
    else this.gates.delete(name);
  }

  isOpen(gate: string | null): boolean {
    return !gate || this.gates.has(gate);
  }

  private active(s: Shape): boolean {
    return this.isOpen(s.gate);
  }

  /** Is (x, y) inside the shape? Returns the metric depth inside (>= 0) or -1. */
  private depthIn(s: Shape, x: number, y: number): number {
    if (s.kind === 'ell') {
      const v = ((x - s.x) / s.rx) ** 2 + ((y - s.y) / s.ry) ** 2;
      return v <= 1 ? (1 - Math.sqrt(v)) * Math.min(s.rx, s.ry * SY) : -1;
    }
    const c = this.closestOnSeg(s, x, y);
    const d = metric(x, y, c.x, c.y);
    return d <= s.r ? s.r - d : -1;
  }

  private closestOnSeg(s: Seg, x: number, y: number): NetPt {
    const ax = s.a.x;
    const ay = s.a.y * SY;
    const bx = s.b.x;
    const by = s.b.y * SY;
    const px = x;
    const py = y * SY;
    const dx = bx - ax;
    const dy = by - ay;
    const L = dx * dx + dy * dy || 1;
    const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / L));
    return { x: ax + dx * t, y: (ay + dy * t) / SY };
  }

  /** Nearest point on the boundary of one shape (for points outside it). */
  private projectOnto(s: Shape, x: number, y: number): NetPt {
    if (s.kind === 'ell') {
      const dx = x - s.x;
      const dy = y - s.y;
      const v = Math.sqrt((dx / s.rx) ** 2 + (dy / s.ry) ** 2) || 1;
      const k = 0.999 / v;
      return { x: s.x + dx * k, y: s.y + dy * k };
    }
    const c = this.closestOnSeg(s, x, y);
    const mx = x - c.x;
    const my = (y - c.y) * SY;
    const d = Math.hypot(mx, my);
    if (d < 1e-6) return c;
    const k = (s.r - 0.02) / d;
    return { x: c.x + mx * k, y: c.y + (my * k) / SY };
  }

  inside(x: number, y: number): boolean {
    for (const s of this.shapes) if (this.active(s) && this.depthIn(s, x, y) >= 0) return true;
    return false;
  }

  /** Nearest walkable point (the point itself when it is walkable). */
  constrain(x: number, y: number): NetPt {
    if (this.inside(x, y)) return { x, y };
    let best: NetPt = { x, y };
    let bestD = Infinity;
    for (const s of this.shapes) {
      if (!this.active(s)) continue;
      const q = this.projectOnto(s, x, y);
      const d = metric(x, y, q.x, q.y);
      if (d < bestD) {
        bestD = d;
        best = q;
      }
    }
    return best;
  }

  /**
   * Forgiving steering for direct input (keys / stick). The player at (px, py) wants
   * to step to (x, y). If the plain step is mostly blocked by the edge of the paths
   * (e.g. pressing Up at a junction where the branch climbs up and to the right),
   * the step follows the nearby corridor whose direction best matches the input
   * instead. `prev` (the corridor followed last frame) gets some hysteresis so the
   * choice does not flicker. Free movement (plazas, straight corridors) is untouched.
   */
  steer(px: number, py: number, x: number, y: number, prev: string | null): { x: number; y: number; cid: string | null } {
    const plain = this.constrain(x, y);
    const vx = x - px;
    const vy = (y - py) * SY;
    const len = Math.hypot(vx, vy);
    if (len < 1e-3) return { ...plain, cid: null };
    const ux = vx / len;
    const uy = vy / len;
    const made = ((plain.x - px) * ux + (plain.y - py) * SY * uy) / len;
    if (made > 0.6) return { ...plain, cid: prev && made > 0.9 ? prev : null };
    let best: { tx: number; ty: number; score: number; cid: string; c: NetPt } | null = null;
    for (const s of this.shapes) {
      if (s.kind !== 'seg' || !this.active(s)) continue;
      const c = this.closestOnSeg(s, px, py);
      if (metric(px, py, c.x, c.y) > s.r + 16) continue;
      const dx = s.b.x - s.a.x;
      const dy = (s.b.y - s.a.y) * SY;
      const l = Math.hypot(dx, dy) || 1;
      for (const sign of [1, -1]) {
        const tx = (sign * dx) / l;
        const ty = (sign * dy) / l;
        const dot = tx * ux + ty * uy;
        const same = s.cid === prev;
        if (dot < (same ? 0.1 : 0.3)) continue;
        const score = dot + (same ? 0.2 : 0);
        if (!best || score > best.score) best = { tx, ty, score, cid: s.cid, c };
      }
    }
    if (!best) return { ...plain, cid: null };
    const step = len * Math.min(1, 0.55 + 0.45 * (best.score - (best.cid === prev ? 0.2 : 0)));
    // follow the branch, easing onto its centre line (a corridor that starts just beside the
    // edge of a clearing is entered by simply pressing toward it)
    const gap = best.c.y - py;
    const pull = Math.sign(gap) * Math.min(Math.abs(gap), 0.6 * step);
    const q = this.constrain(px + best.tx * step, py + (best.ty * step) / SY + pull);
    return { ...q, cid: best.cid };
  }

  /** Metric distance from (x, y) to the walkable area (0 inside). */
  distanceOut(x: number, y: number): number {
    const q = this.constrain(x, y);
    return metric(x, y, q.x, q.y);
  }

  /** Tags of every active shape containing (x, y). */
  tagsAt(x: number, y: number): Set<string> {
    const out = new Set<string>();
    for (const s of this.shapes) if (this.active(s) && this.depthIn(s, x, y) >= 0) s.tags.forEach((t) => out.add(t));
    return out;
  }

  /** Vertical extent of the walkable area at x (for the base class' band helpers). */
  extentAt(x: number): [number, number] {
    let a = Infinity;
    let b = -Infinity;
    for (const s of this.shapes) {
      if (!this.active(s)) continue;
      if (s.kind === 'ell') {
        const u = (x - s.x) / s.rx;
        if (Math.abs(u) > 1) continue;
        const h = s.ry * Math.sqrt(1 - u * u);
        a = Math.min(a, s.y - h);
        b = Math.max(b, s.y + h);
      } else {
        const x0 = Math.min(s.a.x, s.b.x) - s.r;
        const x1 = Math.max(s.a.x, s.b.x) + s.r;
        if (x < x0 || x > x1) continue;
        const t = s.b.x === s.a.x ? 0.5 : Math.max(0, Math.min(1, (x - s.a.x) / (s.b.x - s.a.x)));
        const yy = s.a.y + (s.b.y - s.a.y) * t;
        a = Math.min(a, yy - s.r / SY);
        b = Math.max(b, yy + s.r / SY);
      }
    }
    if (a === Infinity) return [560, 620];
    return [a, b];
  }

  /** The walkable point nearest to x on the front-most path (taps on scenery, walk:<x>). */
  frontAt(x: number): NetPt {
    const [, b] = this.extentAt(x);
    return this.constrain(x, Number.isFinite(b) ? b - 14 : 606);
  }

  /** Graph attachments for an arbitrary walkable point: [nodeId, metric distance][] */
  private attach(p: NetPt): { n: number; w: number }[] {
    const out: { n: number; w: number }[] = [];
    for (const s of this.shapes) {
      if (!this.active(s) || this.depthIn(s, p.x, p.y) < 0) continue;
      if (s.kind === 'ell') out.push({ n: s.nc, w: metric(p.x, p.y, s.x, s.y) });
      else {
        out.push({ n: s.na, w: metric(p.x, p.y, s.a.x, s.a.y) });
        out.push({ n: s.nb, w: metric(p.x, p.y, s.b.x, s.b.y) });
      }
    }
    return out;
  }

  private sharesShape(a: NetPt, b: NetPt): boolean {
    for (const s of this.shapes) {
      if (!this.active(s)) continue;
      if (this.depthIn(s, a.x, a.y) >= 0 && this.depthIn(s, b.x, b.y) >= 0) return true;
    }
    return false;
  }

  /**
   * Waypoints from `from` to `to` along the paths (both are projected onto the
   * walkable area first). The last waypoint is the target.
   */
  route(from: NetPt, to: NetPt): NetPt[] {
    const a = this.constrain(from.x, from.y);
    const b = this.constrain(to.x, to.y);
    if (this.sharesShape(a, b)) return [b];
    const startLinks = this.attach(a);
    const endLinks = new Map<number, number>();
    for (const l of this.attach(b)) endLinks.set(l.n, Math.min(l.w, endLinks.get(l.n) ?? Infinity));
    if (!startLinks.length || !endLinks.size) return [b];
    const N = this.nodes.length;
    const dist = new Array<number>(N).fill(Infinity);
    const prev = new Array<number>(N).fill(-1);
    const done = new Array<boolean>(N).fill(false);
    for (const l of startLinks) if (l.w < dist[l.n]) dist[l.n] = l.w;
    let bestEnd = -1;
    let bestTotal = Infinity;
    for (;;) {
      let u = -1;
      let du = Infinity;
      for (let i = 0; i < N; i++) if (!done[i] && dist[i] < du) (du = dist[i]), (u = i);
      if (u < 0 || du >= bestTotal) break;
      done[u] = true;
      const tail = endLinks.get(u);
      if (tail !== undefined && du + tail < bestTotal) {
        bestTotal = du + tail;
        bestEnd = u;
      }
      for (const e of this.nodes[u].edges) {
        if (!this.isOpen(e.gate) || !this.isOpen(this.nodes[e.to].gate)) continue;
        const nd = du + e.w;
        if (nd < dist[e.to]) {
          dist[e.to] = nd;
          prev[e.to] = u;
        }
      }
    }
    if (bestEnd < 0) return [b];
    const chain: NetPt[] = [];
    for (let n = bestEnd; n >= 0; n = prev[n]) chain.push({ x: this.nodes[n].x, y: this.nodes[n].y });
    chain.reverse();
    // skip a first waypoint that lies behind us on the same shape as the second one
    while (chain.length > 1 && this.sharesShape(a, chain[1])) chain.shift();
    while (chain.length && this.sharesShape(chain[chain.length - 1], b) && chain.length > 1 && this.sharesShape(chain[chain.length - 2], b))
      chain.pop();
    chain.push(b);
    return chain;
  }
}

/** Perspective scale of a figure standing at feet y (mirrors tools/art/valley.py pk()). */
export function depthScale(y: number): number {
  return Math.max(0.7, Math.min(1.12, 1 + (y - 606) * 0.0026));
}

/** Points along a polyline, `step` px apart (for trails and route timing). */
export function polyLength(pts: NetPt[]): number {
  let L = 0;
  for (let i = 0; i < pts.length - 1; i++) L += Math.hypot(pts[i + 1].x - pts[i].x, pts[i + 1].y - pts[i].y);
  return L;
}
