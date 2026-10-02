/**
 * Lightweight custom particle system ("motes"): petals, fireflies, mist,
 * stars, light orbs. Custom (not Phaser emitters) because every mote must be
 * able to slow with stillness and, in the finale, drift *inward* to the player.
 * Density scales with the device tier; reduced motion cuts counts and speed.
 */
import Phaser from 'phaser';

export type MoteKind = 'petal' | 'firefly' | 'mist' | 'star' | 'orb';

export interface Mote {
  img: Phaser.GameObjects.Image;
  kind: MoteKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  phase: number;
  spin: number;
  baseAlpha: number;
  alpha: number;
  scale: number;
  /** wander anchor (fireflies, mist) */
  ax: number;
  ay: number;
  life: number;
  /** petals recycle around the view; others persist or expire */
  ambient: boolean;
  /** 0..1 fade-in progress */
  born: number;
  /** remove when faded out */
  dying: boolean;
  /** scare radius for false glimmers */
  shy: boolean;
  /** extra user data */
  tag?: string;
  /** optional path for orbs */
  path?: { x: number; y: number }[];
  pathT?: number;
  pathSpeed?: number;
  /** does convergence affect this mote */
  converges: boolean;
}

const TEX: Record<MoteKind, string> = {
  petal: 'common:petal',
  firefly: 'common:firefly',
  mist: 'common:mist',
  star: 'common:star',
  orb: 'common:orb',
};

const PETAL_TINTS = [0xffffff, 0xffe6f2, 0xffd6ea, 0xfff0f6];

export class Particles {
  motes: Mote[] = [];
  /** world time scale from stillness: 1 = normal, lower = slowed */
  timeScale = 1;
  /** 0..1: how strongly motes drift toward `target` */
  converge = 0;
  target = { x: 0, y: 0 };
  wind = 26;
  density: number;
  reduced: boolean;
  private scene: Phaser.Scene;
  private Q: number;
  private petalTarget = 0;
  private petalBase = 0;
  private time = 0;

  constructor(scene: Phaser.Scene, Q: number, density: number, reduced: boolean) {
    this.scene = scene;
    this.Q = Q;
    this.density = density;
    this.reduced = reduced;
  }

  private mk(kind: MoteKind, x: number, y: number, scale: number, alpha: number, depth: number, additive: boolean): Mote {
    const img = this.scene.add.image(x, y, TEX[kind]).setDepth(depth).setScale(scale / this.Q).setAlpha(0);
    if (additive) img.setBlendMode(Phaser.BlendModes.ADD);
    const m: Mote = {
      img,
      kind,
      x,
      y,
      vx: 0,
      vy: 0,
      phase: Math.random() * Math.PI * 2,
      spin: (Math.random() - 0.5) * 2,
      baseAlpha: alpha,
      alpha,
      scale,
      ax: x,
      ay: y,
      life: Infinity,
      ambient: false,
      born: 0,
      dying: false,
      shy: false,
      converges: true,
    };
    this.motes.push(m);
    return m;
  }

  private count(n: number): number {
    if (n <= 0) return 0;
    return Math.max(1, Math.round(n * this.density * (this.reduced ? 0.3 : 1)));
  }

  /** Keep ~n petals drifting through the view. */
  setPetals(n: number): void {
    this.petalBase = n;
    this.petalTarget = this.count(n);
  }

  /** Re-apply density after the reduced-motion setting changes. */
  setReduced(r: boolean): void {
    this.reduced = r;
    this.petalTarget = this.count(this.petalBase);
    let extra = this.motes.filter((m) => m.kind === 'petal' && m.ambient && !m.dying).length - this.petalTarget;
    for (const m of this.motes) {
      if (extra <= 0) break;
      if (m.kind === 'petal' && m.ambient && !m.dying) {
        m.dying = true;
        extra--;
      }
    }
  }

  private spawnPetal(view: { x: number; y: number; w: number; h: number }, anywhere: boolean): void {
    const front = Math.random() < 0.25;
    const x = anywhere ? view.x + Math.random() * view.w : view.x - 30 + Math.random() * (view.w * 0.6);
    const y = anywhere ? view.y + Math.random() * view.h : view.y - 20 - Math.random() * 60;
    const m = this.mk('petal', x, y, front ? 1.3 + Math.random() * 0.5 : 0.6 + Math.random() * 0.5, front ? 0.95 : 0.85, front ? 90 : 45, false);
    m.img.setTint(PETAL_TINTS[Math.floor(Math.random() * PETAL_TINTS.length)]);
    m.ambient = true;
    m.vx = this.wind * (0.6 + Math.random() * 0.8);
    m.vy = 16 + Math.random() * 18;
  }

  fireflies(x: number, y: number, n: number, spread = 60, shy = false, depth = 52): Mote[] {
    const out: Mote[] = [];
    for (let i = 0; i < this.count(n); i++) {
      const m = this.mk('firefly', x + (Math.random() - 0.5) * spread, y + (Math.random() - 0.5) * spread * 0.6, 0.7 + Math.random() * 0.6, 0.9, depth, true);
      m.img.setTint(0xf4ffc8);
      m.ax = m.x;
      m.ay = m.y;
      m.shy = shy;
      out.push(m);
    }
    return out;
  }

  mist(x: number, y: number, n: number, spreadX: number, scale = 1, alpha = 0.5, depth = 56): Mote[] {
    const out: Mote[] = [];
    const count = Math.max(1, Math.round(n * (this.reduced ? 0.6 : 1)));
    for (let i = 0; i < count; i++) {
      const m = this.mk('mist', x + (Math.random() - 0.5) * spreadX, y + (Math.random() - 0.5) * 40, scale * (0.8 + Math.random() * 0.6), alpha, depth, false);
      m.ax = m.x;
      m.ay = m.y;
      m.img.setTint(0xfff8ff);
      out.push(m);
    }
    return out;
  }

  star(x: number, y: number, scale = 1, depth = 15): Mote {
    const m = this.mk('star', x, y, scale, 0.95, depth, true);
    m.ax = x;
    m.ay = y;
    return m;
  }

  orb(x: number, y: number, scale = 0.5, tint = 0xfff4dc, depth = 58): Mote {
    const m = this.mk('orb', x, y, scale, 0.85, depth, true);
    m.img.setTint(tint);
    m.ax = x;
    m.ay = y;
    return m;
  }

  /** An orb that floats along a path of points, then fades. */
  trace(points: { x: number; y: number }[], speed = 120, scale = 0.35): Mote {
    const m = this.orb(points[0].x, points[0].y, scale);
    m.path = points;
    m.pathT = 0;
    m.pathSpeed = speed;
    m.converges = false;
    return m;
  }

  kill(m: Mote): void {
    m.dying = true;
  }

  update(dt: number, view: { x: number; y: number; w: number; h: number }, player: { x: number; y: number }): void {
    this.time += dt;
    const ts = this.timeScale * (this.reduced ? 0.6 : 1);
    const sdt = dt * ts;
    // keep petal population
    let petals = 0;
    for (const m of this.motes) if (m.kind === 'petal' && m.ambient && !m.dying) petals++;
    const firstFill = petals === 0 && this.petalTarget > 0;
    for (let i = petals; i < this.petalTarget; i++) {
      this.spawnPetal(view, firstFill);
      if (!firstFill && i > petals + 1) break; // trickle in
    }
    const conv = this.converge;
    for (let i = this.motes.length - 1; i >= 0; i--) {
      const m = this.motes[i];
      m.born = Math.min(1, m.born + dt / (m.kind === 'mist' ? 3 : 1.2));
      m.phase += sdt;
      switch (m.kind) {
        case 'petal': {
          const sway = Math.sin(m.phase * 1.6 + m.spin * 3) * 22;
          m.vx += (this.wind * (0.6 + 0.4 * Math.sin(this.time * 0.3 + m.spin)) - m.vx) * Math.min(1, dt * 0.8);
          m.x += (m.vx + sway) * sdt;
          m.y += m.vy * sdt;
          m.img.rotation += m.spin * sdt * 1.5;
          m.img.scaleY = (m.scale / this.Q) * (0.55 + 0.45 * Math.abs(Math.sin(m.phase * 2 + m.spin)));
          if (m.ambient && !m.dying && (m.y > view.y + view.h + 30 || m.x > view.x + view.w + 60 || m.x < view.x - 200)) {
            this.recycle(m, view);
          }
          break;
        }
        case 'firefly': {
          if (m.shy) {
            const d = Math.hypot(player.x - m.x, (player.y - m.y) * 2);
            if (d < 110) {
              // false glimmer: drifts away as you approach, curiosity without reward
              m.ax += ((m.x - player.x) / Math.max(1, d)) * 70 * dt;
              m.ay -= 26 * dt;
              m.baseAlpha = Math.max(0, m.baseAlpha - dt * 0.25);
            }
          }
          const tx = m.ax + Math.sin(m.phase * 0.9 + m.spin * 5) * 22;
          const ty = m.ay + Math.sin(m.phase * 1.3 + m.spin * 2) * 12;
          m.x += (tx - m.x) * Math.min(1, dt * 1.5);
          m.y += (ty - m.y) * Math.min(1, dt * 1.5);
          m.alpha = m.baseAlpha * (0.45 + 0.55 * Math.max(0, Math.sin(m.phase * 2.2 + m.spin * 4)));
          break;
        }
        case 'mist': {
          m.x = m.ax + Math.sin(m.phase * 0.12 + m.spin * 3) * 30;
          m.y = m.ay + Math.sin(m.phase * 0.09 + m.spin) * 6;
          break;
        }
        case 'star': {
          m.alpha = m.baseAlpha * (0.75 + 0.25 * Math.sin(m.phase * 1.7 + m.spin * 6));
          m.x += (m.ax - m.x) * Math.min(1, dt * 2);
          m.y += (m.ay - m.y) * Math.min(1, dt * 2);
          break;
        }
        case 'orb': {
          if (m.path && m.pathT !== undefined) {
            m.pathT += ((m.pathSpeed ?? 100) * dt) / 100;
            const seg = Math.floor(m.pathT);
            if (seg >= m.path.length - 1) {
              m.dying = true;
            } else {
              const a = m.path[seg];
              const b = m.path[seg + 1];
              const f = m.pathT - seg;
              const e = f * f * (3 - 2 * f);
              m.x = a.x + (b.x - a.x) * e;
              m.y = a.y + (b.y - a.y) * e + Math.sin(m.phase * 2) * 4;
            }
          } else {
            m.x = m.ax + Math.sin(m.phase * 0.6 + m.spin * 4) * 8;
            m.y = m.ay + Math.sin(m.phase * 0.8 + m.spin) * 6;
          }
          m.alpha = m.baseAlpha * (0.8 + 0.2 * Math.sin(m.phase * 1.5));
          break;
        }
      }
      // finale convergence: everything drifts inward toward the player
      if (conv > 0 && m.converges) {
        const dx = this.target.x - m.x;
        const dy = this.target.y - 22 - m.y;
        const d = Math.hypot(dx, dy);
        const pull = conv * Math.min(1, dt * (0.25 + conv * 0.6));
        m.x += dx * pull;
        m.y += dy * pull;
        m.ax += dx * pull;
        m.ay += dy * pull;
        if (d < 14 && conv > 0.6) {
          // absorbed into the traveller's light
          if (m.ambient) this.recycle(m, view, true);
          else m.dying = true;
        }
      }
      m.life -= dt;
      if (m.life <= 0) m.dying = true;
      const fade = m.dying ? Math.max(0, m.img.alpha - dt * 0.8) : m.alpha * m.born;
      m.img.setPosition(m.x, m.y).setAlpha(fade);
      if (m.dying && m.img.alpha <= 0.01) {
        m.img.destroy();
        this.motes.splice(i, 1);
      }
    }
  }

  private recycle(m: Mote, view: { x: number; y: number; w: number; h: number }, edge = false): void {
    if (edge) {
      // re-enter from the edges of the view (feeds the inward drift)
      const side = Math.random();
      if (side < 0.5) {
        m.x = view.x + Math.random() * view.w;
        m.y = view.y - 20;
      } else {
        m.x = side < 0.75 ? view.x - 20 : view.x + view.w + 20;
        m.y = view.y + Math.random() * view.h * 0.8;
      }
    } else {
      m.x = view.x - 40 + Math.random() * view.w * 0.7;
      m.y = view.y - 20 - Math.random() * 40;
    }
    m.born = 0;
    m.img.setAlpha(0);
  }

  /** Fade all motes of a kind out (or with a tag). */
  fadeOut(filter: (m: Mote) => boolean): void {
    this.motes.forEach((m) => filter(m) && (m.dying = true));
  }

  destroy(): void {
    this.motes.forEach((m) => m.img.destroy());
    this.motes = [];
  }
}
