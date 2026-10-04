/**
 * Procedural placeholder art, used whenever the generated SVGs are missing.
 * Aims for the reference's feel: lavender sky, rock spires, bonsai pines,
 * pink blossoms, soft haze. All drawing is in design px.
 */
import type { Painter } from '../core/SvgLayerLoader';
import type { ForestPoints, LakePoints, ClearingPoints, WorldLayout } from '../data/worlds';
import { blossomTree, cloud, flowers, grass, hills, inRange, mix, pine, radial, rgba, rng, rock, scatter, spire, vgrad, type Ctx } from './paint';

const PINKS = ['#f2a7d8', '#e98fcb', '#f7c3e4', '#d97cc0', '#fbd6ec'];
const WARM_PINKS = ['#f7b9c9', '#f3a5bd', '#fbd3dc', '#f6c6a8'];

function forest(key: string, L: WorldLayout): Painter | null {
  const W = (s: number) => Math.ceil(1280 + (L.width - 1280) * s);
  const P = L.points as unknown as ForestPoints;
  switch (key) {
    case 'sky':
      return (ctx, x0, x1) => {
        vgrad(ctx, x0, x1, 0, 720, [
          [0, '#7d93dc'],
          [0.38, '#b9a8ec'],
          [0.66, '#eac2ea'],
          [1, '#fbe3ee'],
        ]);
        radial(ctx, 1080, 90, 380, [
          [0, 'rgba(255,250,235,0.95)'],
          [0.18, 'rgba(255,240,220,0.6)'],
          [1, 'rgba(255,230,240,0)'],
        ]);
        cloud(ctx, 420, 200, 520, '#ffffff', 0.35, 3);
        cloud(ctx, 760, 300, 420, '#fff4fb', 0.3, 5);
        cloud(ctx, 180, 110, 300, '#ffffff', 0.22, 7);
      };
    case 'far':
      return (ctx, x0, x1) => {
        const w = W(0.12);
        hills(ctx, x0, x1, 470, 40, 180, '#cbb6e8', 11);
        const r = rng(21);
        for (const x of scatter(w, 230, 22)) {
          const h = 180 + r() * 170;
          const sw = 90 + r() * 60;
          if (inRange(x, x0, x1, 120)) spire(ctx, x, 520, sw, h, '#bba7e0', '#d2c2ef');
        }
        vgrad(ctx, x0, x1, 360, 560, [
          [0, 'rgba(240,215,240,0)'],
          [1, 'rgba(245,222,240,0.85)'],
        ]);
      };
    case 'mid':
      return (ctx, x0, x1) => {
        const w = W(0.35);
        hills(ctx, x0, x1, 500, 30, 140, '#a79bd6', 31);
        const r = rng(33);
        for (const x of scatter(w, 160, 34)) {
          if (!inRange(x, x0, x1, 140)) continue;
          if (r() < 0.55) pine(ctx, x, 505, 120 + r() * 80, '#6d5f98', '#8f8cc8', '#a9a6dc', Math.floor(x));
          else blossomTree(ctx, x, 505, 110 + r() * 60, '#6d5f98', ['#cfa3e2', '#d9b2ea', '#c496dc'], Math.floor(x));
        }
        vgrad(ctx, x0, x1, 420, 560, [
          [0, 'rgba(230,205,240,0)'],
          [1, 'rgba(236,212,240,0.55)'],
        ]);
      };
    case 'near':
      return (ctx, x0, x1) => {
        const w = W(0.7);
        hills(ctx, x0, x1, 540, 18, 120, '#6f9f97', 41);
        const r = rng(43);
        for (const x of scatter(w, 210, 44)) {
          if (!inRange(x, x0, x1, 200)) continue;
          if (r() < 0.5) pine(ctx, x, 548, 190 + r() * 110, '#4f4270', '#3f7f78', '#5b9d8c', Math.floor(x) + 1);
          else blossomTree(ctx, x, 548, 170 + r() * 90, '#5a4677', PINKS, Math.floor(x) + 2);
        }
        for (const x of scatter(w, 330, 45)) if (inRange(x, x0, x1, 80)) rock(ctx, x, 552, 60 + r() * 50, 40 + r() * 30, '#8394bd', '#b4c0dd');
      };
    case 'ground':
      return (ctx, x0, x1) => {
        const w = L.width;
        // turf
        hills(ctx, x0, x1, 530, 8, 90, '#78b48a', 51);
        vgrad(ctx, x0, x1, 520, 720, [
          [0, 'rgba(120,180,138,0)'],
          [0.3, 'rgba(92,158,122,0.6)'],
          [1, 'rgba(44,98,88,1)'],
        ]);
        // path ribbon through the walk band
        ctx.fillStyle = rgba('#ead7b8', 0.85);
        ctx.beginPath();
        ctx.moveTo(x0 - 20, 566);
        for (let x = x0 - 20; x <= x1 + 20; x += 16) ctx.lineTo(x, 566 + Math.sin(x / 260) * 8);
        for (let x = x1 + 20; x >= x0 - 20; x -= 16) ctx.lineTo(x, 614 + Math.sin(x / 200 + 1) * 8);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = rgba('#fff3dc', 0.35);
        ctx.fillRect(x0, 578, x1 - x0, 4);
        grass(ctx, x0, x1, 548, 16, '#4f9a78', 0.5, 14, 52);
        grass(ctx, x0, x1, 650, 50, '#3b7d68', 0.6, 20, 53);
        flowers(ctx, x0, x1, 536, 560, ['#ffffff', '#f6c2e6', '#f2a7d8'], Math.floor((x1 - x0) / 12), 2.2, 54 + x0);
        flowers(ctx, x0, x1, 630, 700, ['#f2a7d8', '#e080c4', '#ffffff'], Math.floor((x1 - x0) / 16), 3, 55 + x0);
        const r = rng(56);
        for (const x of scatter(w, 420, 57, 200)) if (inRange(x, x0, x1, 80)) rock(ctx, x, 548 + r() * 6, 50 + r() * 40, 30 + r() * 20, '#8b9bc4', '#c3cde6');
        // trailhead marker stones near spawn
        if (inRange(90, x0, x1, 100)) rock(ctx, 90, 560, 40, 70, '#9aa7c9', '#cfd8ee');
        // a plain rock by the chime
        const cx = P.chime.x;
        if (inRange(cx, x0, x1, 200)) rock(ctx, cx + 60, 556, 70, 44, '#8b9bc4', '#c3cde6');
      };
    case 'fore':
      return (ctx, x0, x1) => {
        const w = W(1.25);
        const r = rng(61);
        for (const x of scatter(w, 520, 62)) {
          if (!inRange(x, x0, x1, 220)) continue;
          // dark foliage clump bottom
          ctx.fillStyle = rgba('#24413f', 0.92);
          for (let k = 0; k < 6; k++) {
            ctx.beginPath();
            ctx.ellipse(x + (r() - 0.5) * 160, 720 - r() * 30, 60 + r() * 50, 40 + r() * 30, 0, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.fillStyle = rgba('#3b6a5c', 0.9);
          for (let k = 0; k < 4; k++) {
            ctx.beginPath();
            ctx.ellipse(x + (r() - 0.5) * 120, 700 - r() * 30, 40 + r() * 30, 22, 0, 0, Math.PI * 2);
            ctx.fill();
          }
          flowers(ctx, x - 90, x + 90, 680, 715, ['#f2a7d8', '#ffffff'], 10, 3.5, Math.floor(x));
        }
        // hanging blossom branch at top, occasionally
        for (const x of scatter(w, 900, 63)) {
          if (!inRange(x, x0, x1, 300)) continue;
          ctx.strokeStyle = rgba('#3b2d52', 0.95);
          ctx.lineWidth = 9;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(x - 260, -10);
          ctx.quadraticCurveTo(x - 60, 40, x + 160, 70);
          ctx.stroke();
          for (let k = 0; k < 18; k++) {
            ctx.fillStyle = PINKS[k % PINKS.length];
            ctx.beginPath();
            ctx.arc(x - 200 + r() * 380, 20 + r() * 70, 14 + r() * 18, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      };
  }
  return null;
}

function lake(key: string, L: WorldLayout): Painter | null {
  const W = (s: number) => Math.ceil(1280 + (L.width - 1280) * s);
  const P = L.points as unknown as LakePoints;
  const top = P.waterTop;
  const lastStone = P.stones[P.stones.length - 1];
  const farBank = (lastStone?.x ?? P.shore.x1 + 800) + 90;
  switch (key) {
    case 'sky':
      return (ctx, x0, x1) => {
        vgrad(ctx, x0, x1, 0, 720, [
          [0, '#9c8fd0'],
          [0.3, '#e7a9b8'],
          [0.55, '#f8c9a4'],
          [0.68, '#fde4bf'],
          [1, '#fde4bf'],
        ]);
        radial(ctx, 700, top - 30, 420, [
          [0, 'rgba(255,248,220,1)'],
          [0.12, 'rgba(255,236,190,0.8)'],
          [1, 'rgba(255,210,170,0)'],
        ]);
        cloud(ctx, 300, 170, 460, '#fff1e6', 0.3, 71);
        cloud(ctx, 1000, 240, 380, '#ffe6da', 0.28, 72);
      };
    case 'far':
      return (ctx, x0, x1) => {
        const w = W(0.12);
        hills(ctx, x0, x1, top - 50, 60, 200, '#c9a3c4', 81, top + 4);
        const r = rng(82);
        for (const x of scatter(w, 300, 83)) if (inRange(x, x0, x1, 120)) spire(ctx, x, top + 2, 110 + r() * 60, 150 + r() * 120, '#b893bb', '#d9b5cc');
        vgrad(ctx, x0, x1, top - 120, top + 4, [
          [0, 'rgba(252,220,200,0)'],
          [1, 'rgba(252,222,200,0.8)'],
        ]);
      };
    case 'mid':
      return (ctx, x0, x1) => {
        const w = W(0.35);
        hills(ctx, x0, x1, top - 14, 22, 150, '#9c83ad', 91, top + 4);
        const r = rng(92);
        for (const x of scatter(w, 190, 93)) {
          if (!inRange(x, x0, x1, 140)) continue;
          pine(ctx, x, top - 4, 90 + r() * 70, '#6e5680', '#8c77a6', '#a792bb', Math.floor(x));
        }
        vgrad(ctx, x0, x1, top - 60, top + 4, [
          [0, 'rgba(250,215,200,0)'],
          [1, 'rgba(250,215,200,0.5)'],
        ]);
      };
    case 'near':
      return (ctx, x0, x1) => {
        // a few tall trees at the very edges of the lake view, reeds
        const w = W(0.7);
        const r = rng(101);
        for (const x of scatter(w, 520, 102)) {
          if (!inRange(x, x0, x1, 200)) continue;
          if (r() < 0.5) pine(ctx, x, top + 30, 230 + r() * 80, '#4d3d62', '#5b7f74', '#7aa08e', Math.floor(x));
          else blossomTree(ctx, x, top + 30, 200 + r() * 60, '#57425f', WARM_PINKS, Math.floor(x) + 3);
        }
      };
    case 'water':
      return (ctx, x0, x1) => {
        vgrad(ctx, x0, x1, top, 720, [
          [0, '#f3d6bf'],
          [0.12, '#b9c7d8'],
          [0.5, '#7fa6c4'],
          [1, '#4f7598'],
        ]);
        ctx.fillStyle = 'rgba(255,245,225,0.5)';
        ctx.fillRect(x0, top, x1 - x0, 2);
        const r = rng(111 + x0);
        ctx.strokeStyle = 'rgba(255,248,235,0.25)';
        ctx.lineWidth = 1.2;
        for (let i = 0; i < (x1 - x0) / 14; i++) {
          const x = x0 + r() * (x1 - x0);
          const y = top + 10 + r() * (720 - top - 10);
          const len = 10 + ((y - top) / (720 - top)) * 40;
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x + len, y);
          ctx.stroke();
        }
      };
    case 'ground':
      return (ctx, x0, x1) => {
        const shoreEnd = P.shore.x1 + 30;
        const drawLand = (a: number, b: number, seed: number) => {
          if (b < x0 - 40 || a > x1 + 40) return;
          const lx0 = Math.max(a, x0 - 40);
          const lx1 = Math.min(b, x1 + 40);
          ctx.save();
          ctx.beginPath();
          ctx.rect(lx0, 0, lx1 - lx0, 720);
          ctx.clip();
          hills(ctx, lx0, lx1, top + 44, 8, 100, '#8fb383', seed);
          vgrad(ctx, lx0, lx1, top + 30, 720, [
            [0, 'rgba(143,179,131,0)'],
            [0.25, 'rgba(118,160,112,0.8)'],
            [1, 'rgba(62,106,84,1)'],
          ]);
          ctx.fillStyle = rgba('#efd9b4', 0.85);
          ctx.fillRect(lx0, 568, lx1 - lx0, 44);
          grass(ctx, lx0, lx1, top + 56, 20, '#648f64', 0.4, 14, seed + 1);
          grass(ctx, lx0, lx1, 660, 60, '#4d7a5c', 0.5, 20, seed + 2);
          flowers(ctx, lx0, lx1, top + 50, top + 80, ['#fbd6c8', '#ffffff', '#f6c6a8'], Math.floor((lx1 - lx0) / 14), 2, seed + 3);
          ctx.restore();
        };
        // near shore land, with a curved beach edge that slopes into the water
        drawLand(0, P.shore.x0 + 120, 121);
        if (inRange(P.shore.x0, x0, x1, 600)) {
          ctx.fillStyle = rgba('#e9d2ae', 0.95);
          ctx.beginPath();
          ctx.moveTo(P.shore.x0 - 10, top + 40);
          ctx.bezierCurveTo(P.shore.x0 + 180, top + 46, shoreEnd - 60, 560, shoreEnd, 720);
          ctx.lineTo(P.shore.x0 - 60, 720);
          ctx.quadraticCurveTo(P.shore.x0 + 40, 600, P.shore.x0 - 10, top + 40);
          ctx.closePath();
          ctx.fill();
          // wet sand band
          ctx.fillStyle = rgba('#c9b48f', 0.6);
          ctx.beginPath();
          ctx.moveTo(P.shore.x0 + 120, top + 50);
          ctx.bezierCurveTo(P.shore.x0 + 250, top + 56, shoreEnd - 40, 560, shoreEnd - 10, 720);
          ctx.lineTo(shoreEnd + 10, 720);
          ctx.bezierCurveTo(shoreEnd - 30, 560, P.shore.x0 + 260, top + 50, P.shore.x0 + 150, top + 48);
          ctx.closePath();
          ctx.fill();
        }
        // far bank
        drawLand(farBank, L.width + 40, 131);
        if (inRange(farBank, x0, x1, 200)) {
          ctx.fillStyle = rgba('#e9d2ae', 0.95);
          ctx.beginPath();
          ctx.moveTo(farBank + 40, top + 40);
          ctx.bezierCurveTo(farBank - 30, 560, farBank - 60, 640, farBank - 80, 720);
          ctx.lineTo(farBank + 40, 720);
          ctx.closePath();
          ctx.fill();
        }
        const r = rng(141);
        for (const x of scatter(L.width, 380, 142, 120)) {
          if (x > P.shore.x0 - 100 && x < farBank + 120) continue;
          if (inRange(x, x0, x1, 60)) rock(ctx, x, top + 60 + r() * 8, 50 + r() * 30, 30 + r() * 16, '#9d98b9', '#d4d0e6');
        }
      };
    case 'fore':
      return (ctx, x0, x1) => {
        const w = W(1.25);
        const r = rng(151);
        for (const x of scatter(w, 600, 152)) {
          if (!inRange(x, x0, x1, 200)) continue;
          // reeds
          ctx.strokeStyle = rgba('#3d4a3c', 0.9);
          ctx.lineWidth = 3;
          ctx.lineCap = 'round';
          for (let k = 0; k < 14; k++) {
            const bx = x + (r() - 0.5) * 140;
            const h = 90 + r() * 120;
            ctx.beginPath();
            ctx.moveTo(bx, 730);
            ctx.quadraticCurveTo(bx + (r() - 0.5) * 30, 730 - h * 0.6, bx + (r() - 0.5) * 50, 730 - h);
            ctx.stroke();
          }
          ctx.fillStyle = rgba('#5a4636', 0.9);
          for (let k = 0; k < 4; k++) {
            ctx.beginPath();
            ctx.ellipse(x + (r() - 0.5) * 100, 600 + r() * 50, 4, 16, 0, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      };
  }
  return null;
}

function clearing(key: string, L: WorldLayout): Painter | null {
  const W = (s: number) => Math.ceil(1280 + (L.width - 1280) * s);
  const P = L.points as unknown as ClearingPoints;
  switch (key) {
    case 'sky':
      return (ctx, x0, x1) => {
        vgrad(ctx, x0, x1, 0, 720, [
          [0, '#aab8ea'],
          [0.4, '#dcd0f2'],
          [0.7, '#fbeede'],
          [1, '#fff6e8'],
        ]);
        radial(ctx, 640, 380, 560, [
          [0, 'rgba(255,252,240,0.9)'],
          [0.3, 'rgba(255,246,230,0.45)'],
          [1, 'rgba(255,240,230,0)'],
        ]);
        cloud(ctx, 260, 160, 380, '#ffffff', 0.25, 161);
        cloud(ctx, 1020, 120, 300, '#ffffff', 0.2, 162);
      };
    case 'far':
      return (ctx, x0, x1) => {
        hills(ctx, x0, x1, 470, 36, 260, '#cfc3e6', 171);
        vgrad(ctx, x0, x1, 400, 540, [
          [0, 'rgba(250,240,240,0)'],
          [1, 'rgba(252,244,238,0.7)'],
        ]);
      };
    case 'mid':
      return (ctx, x0, x1) => {
        const w = W(0.35);
        hills(ctx, x0, x1, 500, 22, 200, '#b7cfb4', 181);
        const r = rng(182);
        for (const x of scatter(w, 420, 183)) if (inRange(x, x0, x1, 120)) pine(ctx, x, 505, 80 + r() * 40, '#8a7ea6', '#a7bfae', '#c2d6c4', Math.floor(x));
      };
    case 'near':
      return (ctx, x0, x1) => {
        hills(ctx, x0, x1, 540, 12, 180, '#a3cc9a', 191);
      };
    case 'ground':
      return (ctx, x0, x1) => {
        hills(ctx, x0, x1, 532, 6, 150, '#b2d8a0', 201);
        vgrad(ctx, x0, x1, 520, 720, [
          [0, 'rgba(178,216,160,0)'],
          [0.3, 'rgba(150,200,140,0.7)'],
          [1, 'rgba(96,150,110,1)'],
        ]);
        grass(ctx, x0, x1, 552, 16, '#7eb47d', 0.45, 12, 202);
        grass(ctx, x0, x1, 660, 60, '#6aa06e', 0.45, 18, 203);
        flowers(ctx, x0, x1, 540, 710, ['#ffffff', '#fff2c8', '#f9d3e6'], Math.floor((x1 - x0) / 9), 2.4, 204 + x0);
        // the lone tree, big and luminous
        const t = P.tree;
        if (inRange(t.x, x0, x1, 420)) {
          radial(ctx, t.x, t.y - 180, 360, [
            [0, 'rgba(255,248,228,0.55)'],
            [1, 'rgba(255,248,228,0)'],
          ]);
          blossomTree(ctx, t.x, t.y, 330, '#6a5474', ['#fbe3ee', '#f7cfe3', '#ffffff', '#f4bcd9'], 205, 1.35);
        }
      };
    case 'fore':
      return (ctx, x0, x1) => {
        const w = W(1.25);
        const r = rng(211);
        for (const x of scatter(w, 800, 212)) {
          if (!inRange(x, x0, x1, 160)) continue;
          ctx.fillStyle = rgba('#5d8a66', 0.75);
          for (let k = 0; k < 4; k++) {
            ctx.beginPath();
            ctx.ellipse(x + (r() - 0.5) * 120, 716, 50 + r() * 40, 26, 0, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      };
  }
  return null;
}

export function worldPainter(layout: WorldLayout, layerKey: string): Painter | null {
  switch (layout.world) {
    case 'forest':
      return forest(layerKey, layout);
    case 'lake':
      return lake(layerKey, layout);
    case 'clearing':
      return clearing(layerKey, layout);
    default:
      return null;
  }
}

// ---------------------------------------------------------------- characters

/** Traveller frame painter, 64x96 frame, feet at (32, 92), facing right. */
export function travellerPainter(pose: 'idle' | 'walk-1' | 'walk-2' | 'walk-3' | 'walk-4' | 'sit' | 'glow'): Painter {
  return (ctx: Ctx) => {
    if (pose === 'glow') {
      radial(ctx, 32, 58, 30, [
        [0, 'rgba(255,246,214,1)'],
        [0.35, 'rgba(255,226,170,0.65)'],
        [1, 'rgba(255,210,160,0)'],
      ]);
      return;
    }
    const sit = pose === 'sit';
    const legPhase = { idle: 0, 'walk-1': 1, 'walk-2': 0, 'walk-3': -1, 'walk-4': 0, sit: 0 }[pose];
    const lift = pose === 'walk-2' || pose === 'walk-4' ? 2 : 0;
    const baseY = 92;
    const bodyTop = sit ? 50 : 36 - lift;
    // legs
    ctx.strokeStyle = '#3d3552';
    ctx.lineCap = 'round';
    ctx.lineWidth = 5;
    if (sit) {
      ctx.beginPath();
      ctx.moveTo(30, 84);
      ctx.lineTo(44, 86);
      ctx.lineTo(50, 92);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.moveTo(29, 74 - lift);
      ctx.lineTo(29 + legPhase * 7, baseY - (legPhase < 0 ? 2 : 0));
      ctx.moveTo(35, 74 - lift);
      ctx.lineTo(35 - legPhase * 7, baseY - (legPhase > 0 ? 2 : 0));
      ctx.stroke();
    }
    // cloak
    const cloakBottom = sit ? 90 : 78 - lift;
    const g = ctx.createLinearGradient(16, bodyTop, 48, cloakBottom);
    g.addColorStop(0, '#d9794e'); // v2: terracotta cloak
    g.addColorStop(1, '#7e3a2a');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(32, bodyTop);
    ctx.bezierCurveTo(44, bodyTop + 4, 47, cloakBottom - 16, 48 + (sit ? 6 : 0), cloakBottom);
    ctx.quadraticCurveTo(32, cloakBottom + 4, 16, cloakBottom);
    ctx.bezierCurveTo(17, cloakBottom - 16, 20, bodyTop + 4, 32, bodyTop);
    ctx.fill();
    // satchel
    ctx.strokeStyle = '#a57b52';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(38, bodyTop + 3);
    ctx.lineTo(22, bodyTop + 26);
    ctx.stroke();
    ctx.fillStyle = '#b8895b';
    ctx.beginPath();
    ctx.roundRect(15, bodyTop + 24, 11, 10, 3);
    ctx.fill();
    // chest motif
    radial(ctx, 36, bodyTop + 16, 5, [
      [0, 'rgba(255,240,190,1)'],
      [1, 'rgba(255,230,170,0)'],
    ]);
    // head
    ctx.fillStyle = '#f0d2b8';
    ctx.beginPath();
    ctx.arc(34, bodyTop - 6, 7, 0, Math.PI * 2);
    ctx.fill();
    // straw hat
    ctx.fillStyle = '#efdcae';
    ctx.beginPath();
    ctx.moveTo(14, bodyTop - 6);
    ctx.quadraticCurveTo(33, bodyTop - 26, 52, bodyTop - 6);
    ctx.quadraticCurveTo(33, bodyTop - 9, 14, bodyTop - 6);
    ctx.fill();
    ctx.strokeStyle = 'rgba(160,130,90,0.6)';
    ctx.lineWidth = 1;
    ctx.stroke();
  };
}

export function npcPainter(): Painter {
  return (ctx: Ctx) => {
    // old traveller, slightly stooped, with a staff; facing left toward the player
    ctx.strokeStyle = '#6f5a44';
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(16, 20);
    ctx.lineTo(12, 92);
    ctx.stroke();
    const g = ctx.createLinearGradient(16, 34, 48, 90);
    g.addColorStop(0, '#9aa3bf');
    g.addColorStop(1, '#5f6788');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(30, 36);
    ctx.bezierCurveTo(44, 38, 48, 70, 48, 90);
    ctx.quadraticCurveTo(32, 94, 18, 90);
    ctx.bezierCurveTo(18, 70, 20, 42, 30, 36);
    ctx.fill();
    ctx.fillStyle = '#e8cdb5';
    ctx.beginPath();
    ctx.arc(26, 30, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f4f1ea';
    ctx.beginPath();
    ctx.ellipse(24, 36, 5, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#d9c9a0';
    ctx.beginPath();
    ctx.moveTo(8, 28);
    ctx.quadraticCurveTo(27, 8, 46, 28);
    ctx.quadraticCurveTo(27, 24, 8, 28);
    ctx.fill();
    ctx.strokeStyle = '#3d3552';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(15, 30);
    ctx.lineTo(15, 60);
    ctx.stroke();
  };
}

/** The older traveller seated cross-legged, gazing up (v2.2: the Silent Sky's cliff); faces right. */
export function npcSitPainter(): Painter {
  return (ctx: Ctx) => {
    // staff laid on the ground behind him
    ctx.strokeStyle = '#6e5238';
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(6, 91);
    ctx.lineTo(58, 88);
    ctx.stroke();
    // robe spread on the ground (crossed legs)
    ctx.fillStyle = '#4a5246';
    ctx.beginPath();
    ctx.ellipse(33, 87, 19, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    // seated body
    const g = ctx.createLinearGradient(20, 56, 46, 88);
    g.addColorStop(0, '#a3ad92');
    g.addColorStop(1, '#6f7a66');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(28, 56);
    ctx.bezierCurveTo(40, 56, 44, 74, 46, 86);
    ctx.quadraticCurveTo(32, 90, 19, 86);
    ctx.bezierCurveTo(19, 72, 21, 58, 28, 56);
    ctx.fill();
    // face tilted up, white beard
    ctx.fillStyle = '#e9c4a4';
    ctx.beginPath();
    ctx.arc(36, 49, 4.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f3eee6';
    ctx.beginPath();
    ctx.ellipse(37, 56, 4, 5.5, -0.3, 0, Math.PI * 2);
    ctx.fill();
    // straw hat tipped back
    ctx.fillStyle = '#dcc38c';
    ctx.beginPath();
    ctx.moveTo(18, 46);
    ctx.quadraticCurveTo(26, 34, 30, 30);
    ctx.quadraticCurveTo(38, 38, 44, 44);
    ctx.quadraticCurveTo(30, 48, 18, 46);
    ctx.fill();
  };
}

// ---------------------------------------------------------------- common props / particles

export const commonPainters: Record<string, { w: number; h: number; paint: Painter }> = {
  petal: {
    w: 16,
    h: 12,
    paint: (ctx) => {
      ctx.fillStyle = '#f6b8dd';
      ctx.beginPath();
      ctx.moveTo(1, 6);
      ctx.quadraticCurveTo(6, -1, 15, 5);
      ctx.quadraticCurveTo(8, 13, 1, 6);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,235,245,0.8)';
      ctx.beginPath();
      ctx.ellipse(7, 5, 4, 1.6, -0.2, 0, Math.PI * 2);
      ctx.fill();
    },
  },
  orb: {
    w: 64,
    h: 64,
    paint: (ctx) =>
      radial(ctx, 32, 32, 32, [
        [0, 'rgba(255,255,255,1)'],
        [0.15, 'rgba(255,255,255,0.9)'],
        [0.4, 'rgba(255,255,255,0.35)'],
        [1, 'rgba(255,255,255,0)'],
      ]),
  },
  firefly: {
    w: 16,
    h: 16,
    paint: (ctx) =>
      radial(ctx, 8, 8, 8, [
        [0, 'rgba(255,255,230,1)'],
        [0.3, 'rgba(240,255,170,0.8)'],
        [1, 'rgba(200,255,140,0)'],
      ]),
  },
  star: {
    w: 16,
    h: 16,
    paint: (ctx) => {
      radial(ctx, 8, 8, 8, [
        [0, 'rgba(255,255,255,0.9)'],
        [0.25, 'rgba(255,250,235,0.35)'],
        [1, 'rgba(255,250,235,0)'],
      ]);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(8, 0);
      ctx.quadraticCurveTo(9, 7, 16, 8);
      ctx.quadraticCurveTo(9, 9, 8, 16);
      ctx.quadraticCurveTo(7, 9, 0, 8);
      ctx.quadraticCurveTo(7, 7, 8, 0);
      ctx.fill();
    },
  },
  mist: {
    w: 512,
    h: 160,
    paint: (ctx) => {
      ctx.save();
      ctx.scale(1, 160 / 512);
      radial(ctx, 256, 256, 256, [
        [0, 'rgba(255,255,255,0.75)'],
        [0.5, 'rgba(255,255,255,0.35)'],
        [1, 'rgba(255,255,255,0)'],
      ]);
      ctx.restore();
    },
  },
  ripple: {
    w: 96,
    h: 28,
    paint: (ctx) => {
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(48, 14, 44, 11, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.ellipse(48, 14, 34, 8, 0, 0, Math.PI * 2);
      ctx.stroke();
    },
  },
  sunrays: {
    w: 1280,
    h: 720,
    paint: (ctx) => {
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 7; i++) {
        const x = 700 + i * 110;
        const g = ctx.createLinearGradient(x, 0, x - 380, 720);
        g.addColorStop(0, 'rgba(255,244,220,0.22)');
        g.addColorStop(1, 'rgba(255,244,220,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(x, -10);
        ctx.lineTo(x + 40 + (i % 3) * 20, -10);
        ctx.lineTo(x - 330, 730);
        ctx.lineTo(x - 470 - (i % 2) * 40, 730);
        ctx.closePath();
        ctx.fill();
      }
    },
  },
  chime: {
    w: 48,
    h: 96,
    paint: (ctx) => {
      ctx.strokeStyle = '#6b5a45';
      ctx.lineCap = 'round';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(4, 8);
      ctx.lineTo(45, 8);
      ctx.moveTo(45, 5);
      ctx.lineTo(45, 96);
      ctx.stroke();
      ctx.lineWidth = 1;
      ctx.strokeStyle = '#8d7b64';
      ctx.beginPath();
      ctx.moveTo(24, 0);
      ctx.lineTo(24, 8);
      ctx.stroke();
      const rods = [12, 20, 28, 36];
      rods.forEach((x, i) => {
        ctx.strokeStyle = 'rgba(120,110,100,0.8)';
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.moveTo(x, 8);
        ctx.lineTo(x, 18);
        ctx.stroke();
        const g = ctx.createLinearGradient(x - 2, 0, x + 2, 0);
        g.addColorStop(0, '#f6e7c0');
        g.addColorStop(1, '#c9a86a');
        ctx.fillStyle = g;
        ctx.fillRect(x - 2, 18, 4, 30 + i * 8 - (i === 3 ? 14 : 0));
      });
      ctx.fillStyle = '#e8d3a0';
      ctx.beginPath();
      ctx.arc(24, 66, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(120,110,100,0.8)';
      ctx.beginPath();
      ctx.moveTo(24, 8);
      ctx.lineTo(24, 90);
      ctx.stroke();
      ctx.fillStyle = '#f4c9df';
      ctx.beginPath();
      ctx.ellipse(24, 90, 5, 6, 0, 0, Math.PI * 2);
      ctx.fill();
    },
  },
  stone: {
    w: 96,
    h: 40,
    paint: (ctx) => {
      const g = ctx.createLinearGradient(0, 4, 0, 38);
      g.addColorStop(0, '#c3c8dc');
      g.addColorStop(1, '#6f7797');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(48, 22, 44, 15, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.beginPath();
      ctx.ellipse(40, 16, 24, 6, -0.05, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(120,170,120,0.55)';
      ctx.beginPath();
      ctx.ellipse(66, 14, 10, 4, 0.2, 0, Math.PI * 2);
      ctx.fill();
    },
  },
  npc: { w: 64, h: 96, paint: npcPainter() },
  'npc-sit': { w: 64, h: 96, paint: npcSitPainter() },
};

/** Procedural textures that are always generated (never part of the art contract). */
export const engineTextures: Record<string, { w: number; h: number; paint: Painter }> = {
  shadow: {
    w: 64,
    h: 20,
    paint: (ctx) => {
      ctx.save();
      ctx.scale(1, 20 / 64);
      radial(ctx, 32, 32, 32, [
        [0, 'rgba(40,30,70,0.45)'],
        [1, 'rgba(40,30,70,0)'],
      ]);
      ctx.restore();
    },
  },
  ring: {
    w: 256,
    h: 256,
    paint: (ctx) => {
      const g = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
      g.addColorStop(0, 'rgba(255,250,230,0)');
      g.addColorStop(0.78, 'rgba(255,250,230,0)');
      g.addColorStop(0.9, 'rgba(255,250,230,0.9)');
      g.addColorStop(1, 'rgba(255,250,230,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 256, 256);
    },
  },
  vignette: {
    w: 320,
    h: 180,
    paint: (ctx) => {
      ctx.save();
      ctx.scale(1, 180 / 320);
      const g = ctx.createRadialGradient(160, 160, 60, 160, 160, 230);
      g.addColorStop(0, 'rgba(0,0,0,0)');
      g.addColorStop(1, 'rgba(0,0,0,1)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 320, 320);
      ctx.restore();
    },
  },
  /** v2.1 default light: clear over the upper sky, a soft lift over the horizon and the land */
  airglow: {
    w: 16,
    h: 180,
    paint: (ctx) => {
      const g = ctx.createLinearGradient(0, 0, 0, 180);
      g.addColorStop(0, 'rgba(255,255,255,0)');
      g.addColorStop(0.36, 'rgba(255,255,255,0)');
      g.addColorStop(0.6, 'rgba(255,255,255,0.8)');
      g.addColorStop(0.7, 'rgba(255,255,255,1)');
      g.addColorStop(0.86, 'rgba(255,255,255,0.55)');
      g.addColorStop(1, 'rgba(255,255,255,0.35)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 16, 180);
    },
  },
  wash: {
    w: 16,
    h: 180,
    paint: (ctx) => {
      const g = ctx.createLinearGradient(0, 0, 0, 180);
      g.addColorStop(0, 'rgba(255,255,255,0.9)');
      g.addColorStop(0.55, 'rgba(255,255,255,0.15)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 16, 180);
    },
  },
  glowdisc: {
    w: 128,
    h: 128,
    paint: (ctx) =>
      radial(ctx, 64, 64, 64, [
        [0, 'rgba(255,244,210,0.9)'],
        [0.5, 'rgba(255,230,190,0.3)'],
        [1, 'rgba(255,220,180,0)'],
      ]),
  },
  /** a soft white disc with a gaussian falloff (no visible edge or knee): tint it (the forest's
   *  golden sphere of light, the older traveller's pool of light on the ground) */
  softdisc: {
    w: 128,
    h: 128,
    paint: (ctx) => {
      const stops: [number, string][] = [];
      for (let i = 0; i <= 12; i++) {
        const t = i / 12;
        const a = Math.exp(-4.2 * t * t) * (1 - t * t * t * t);
        stops.push([t, `rgba(255,255,255,${a.toFixed(3)})`]);
      }
      radial(ctx, 64, 64, 64, stops);
    },
  },
};

export { mix };
