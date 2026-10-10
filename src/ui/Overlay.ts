/**
 * DOM overlay above the canvas (v2 HUD, styled after the concept boards): start
 * screen, veil, chapter title card, clue / NPC line / hint (ivory serif with an
 * ornament rule), Show the way, verb prompt, captions, round pause button, pause
 * menu (+ restart confirm), Resume screen, ending choice pills, accessible action
 * route, screen-reader descriptions, debug.
 *
 * Shared API for world scenes (via `services.overlay`):
 *   clue(text, holdMs?)            centred line with the ornament (queued; clueClear() drops it)
 *   clue(text, { hold: true })     a held line low in the frame (`high: true`: in the upper sky): stays until clueHide() or the
 *                                  player dismisses it (tap / its × button); clueHeld tells
 *   skip(label, onClick) / hideSkip()  a quiet "Skip …" pill bottom right (e.g. Skip reveal);
 *                                  it hides itself when clicked and whenever a choice() opens
 *   reveal(lines, opts?)           v2.2 revelation words (one entry per beat): each beat fades in slowly
 *                                  (~2.5 s: opacity, blur 6 px → 0, a small rise, letter-spacing easing in),
 *                                  ~1.5 s between beats, a long hold, a slow fade-out; pause-aware;
 *                                  `until` keeps them up after the hold (e.g. until the traveller moves).
 *                                  Resolves when they are gone. revealClear(now?) drops them.
 *                                  (Used by core/Revelation.ts; scenes call revelation.run({ words }).)
 *   hush(on) / setQuiet(t)         the Revelation's hush (prompts, hints, Show the way, captions, NPC line,
 *                                  clue and title fade; captions go to screen readers only) / the
 *                                  anticipation while the traveller is still (0..1: the HUD text recedes)
 *   npcLine(text, holdMs?) / placeLine(x, y)   a short line above a speaker; a new line cross-fades
 *   hint(text | null)              bottom line (cross-fades); showWay(onClick | null) adds the "Show the way" pill
 *   caption(text, ms?)             a caption with gameplay meaning only (respects the Captions setting;
 *                                  screen readers only while hushed). No decorative captions (v2.2).
 *   announce(text)                 screen readers only (aria-live), nothing on screen
 *   choice(prompt, options)        ending-style pill buttons → returns a close() function
 *   describe(text)                 screen-reader description (aria-live, not shown)
 *   setHudVisible(v)               fade hints / prompts / captions / title (pause stays)
 *   finalLineShow(text) / finalLineHide()
 *   placeholder(text, button)      full-screen veil with one line and one button (resolves on click)
 */
import { settings } from '../core/Settings';
import { viewport } from '../core/Viewport';
import { LINES } from '../data/lines';

const wait = (ms: number) => new Promise<void>((r) => window.setTimeout(r, ms));
/** the NPC line's fade-out (overlay.css #line, ms) */
const LINE_OUT_MS = 1000;

function el<K extends keyof HTMLElementTagNameMap>(tag: K, attrs: Record<string, string> = {}, parent?: HTMLElement): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'text') e.textContent = v;
    else if (k === 'html') e.innerHTML = v;
    else e.setAttribute(k, v);
  }
  parent?.appendChild(e);
  return e;
}

/** Thin rule with a small outlined diamond (the boards' ornament). */
const ORNAMENT =
  '<svg class="orn" viewBox="0 0 160 10" aria-hidden="true"><path d="M2 5H73M87 5H158" stroke="currentColor" stroke-width="0.9"/><path d="M80 1.2L83.8 5L80 8.8L76.2 5Z" fill="none" stroke="currentColor" stroke-width="1"/></svg>';

/** Twinkling stars on the start screen: [left %, top %, size px, delay s]. */
const START_TWINKLES: [number, number, number, number][] = [
  [12, 9, 3, 0],
  [27, 31, 2.4, 2.2],
  [41, 7, 2.6, 4.1],
  [58, 16, 2.2, 1.3],
  [69, 4, 3, 3.3],
  [83, 22, 2.6, 0.7],
  [92, 9, 2.2, 5.2],
  [7, 38, 2.2, 2.8],
];

/** Small line icons for the pill buttons (stroke = currentColor). */
export const ICONS = {
  pause: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9.5 7V17M14.5 7V17" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>',
  lotus:
    '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round"><circle cx="12" cy="12" r="10.4" stroke-width="0.9"/><path d="M12 6.6C13.8 8.4 13.8 12.6 12 15.6C10.2 12.6 10.2 8.4 12 6.6Z"/><path d="M12 15.6C9.6 15.4 7.4 13.4 7 10.6C9.2 10.8 11 12.6 12 15.6Z"/><path d="M12 15.6C14.4 15.4 16.6 13.4 17 10.6C14.8 10.8 13 12.6 12 15.6Z"/><path d="M7.4 16.6H16.6"/></svg>',
  leaf: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 19C5 10 10.5 5 19 5C19 13.5 14 19 5 19Z"/><path d="M5 19L14 10M10 14.2H13.6M9.6 14.4V10.8"/></svg>',
  retry: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"><path d="M18.4 9A7 7 0 1 0 19 13.6"/><path d="M19 4.6V9.2H14.4"/></svg>',
  way: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3.4L13.6 10.4L20.6 12L13.6 13.6L12 20.6L10.4 13.6L3.4 12L10.4 10.4Z"/></svg>',
  back: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"><path d="M10 6L4 12L10 18M4 12H20"/></svg>',
};
export type IconName = keyof typeof ICONS;

export interface ChoiceOption {
  label: string;
  icon?: IconName;
  onClick: () => void;
}

export interface A11yAction {
  label: string;
  run: () => void | Promise<unknown>;
  /** shown only while this returns true (re-checked about twice a second) */
  when?: () => boolean;
}

/** Options for `overlay.reveal()` (the revelation words). Times in ms. */
export interface RevealOpts {
  /** each beat's fade-in (default 1500) */
  fadeIn?: number;
  /** from one beat being fully in to the next one starting (default 700) */
  gap?: number;
  /** how long the words stay after the last beat is fully in (default 3500) */
  hold?: number;
  /** the fade-out (default 1500) */
  fadeOut?: number;
  /** called once when the last beat is fully in (the words can now be read; control may return) */
  onShown?: () => void;
  /** after the hold, keep the words until this returns true (polled), e.g. "the traveller moved" */
  until?: () => boolean;
  /** called once when the words begin to fade out */
  onFade?: () => void;
  /** 'high' (the upper sky, default: keeps the picture free) or 'centre' */
  at?: 'high' | 'centre';
}

/** Callbacks wired by main.ts. */
export interface OverlayHooks {
  pauseChanged(paused: boolean): void;
  help(): void;
  restartChapter(): void;
  exit(): void;
  resumeFromBackground(): void;
}

export class Overlay {
  readonly root: HTMLElement;
  isTouch = false;
  hooks: OverlayHooks | null = null;
  /** gameplay has begun (pause is available) */
  playing = false;

  private live: HTMLElement;
  private describer: HTMLElement;
  private hud: HTMLElement;
  private start: HTMLElement;
  private startCanvas: HTMLCanvasElement;
  private startButtons: HTMLElement;
  private loading: HTMLElement;
  private beginCb: ((mode: 'continue' | 'new') => void) | null = null;
  private veil: HTMLElement;
  private veilText: HTMLElement;
  private veilBtn: HTMLButtonElement;
  private chapterEl: HTMLElement;
  private chapterTitle: HTMLElement;
  private chapterTimer = 0;
  private clueEl: HTMLElement;
  private clueText: HTMLElement;
  private lineEl: HTMLElement;
  private hintWrap: HTMLElement;
  private hintEl: HTMLElement;
  private wayBtn: HTMLButtonElement;
  private wayCb: (() => void) | null = null;
  private promptEl: HTMLElement;
  private promptLabel: HTMLElement;
  /** what the prompt and the NPC line show now (they are set every frame; the DOM only on a change) */
  private promptState = '';
  private linePos = '';
  private captions: HTMLElement;
  private pauseBtn: HTMLButtonElement;
  private menu: HTMLElement;
  private menuPanel: HTMLElement;
  private menuNote: HTMLElement;
  private confirmEl: HTMLElement;
  private resumeEl: HTMLElement;
  private choiceEl: HTMLElement;
  private choiceToken = 0;
  private a11yEl: HTMLElement;
  private a11yActions: { a: A11yAction; btn: HTMLButtonElement }[] = [];
  private finalEl: HTMLElement;
  private heldEl: HTMLElement;
  private heldText: HTMLElement;
  private heldBtn: HTMLButtonElement;
  private heldTimer = 0;
  private heldResolve: (() => void) | null = null;
  private skipBtn: HTMLButtonElement;
  private skipCb: (() => void) | null = null;
  private finalLine: HTMLElement;
  private revealEl: HTMLElement;
  private revealBack: HTMLElement;
  private revealBeats: HTMLElement;
  private revealOrn: SVGElement;
  /** bumped by every reveal() / revealClear(): a superseded reveal stops */
  private revealToken = 0;
  private revealOn = false;
  private hushed = false;
  private hintWant: string | null = null;
  private hintSwap = 0;
  private lineSwap = 0;
  private debugEl: HTMLElement | null = null;
  private clueQueue: Promise<void> = Promise.resolve();
  /** bumped by clueClear(): queued / showing clue lines of an ended chapter do nothing */
  private clueGen = 0;
  private lineTimer = 0;
  /** when the NPC line last began to fade out (performance.now()) */
  private lineOutAt = -1e9;
  private hudVisible = true;
  private pausedNow = false;
  private bgWaiting = false;
  private lastFocus: HTMLElement | null = null;

  constructor(root: HTMLElement) {
    this.root = root;
    root.removeAttribute('aria-live');
    this.live = el('div', { class: 'sr-only', 'aria-live': 'polite' }, root);
    this.describer = el('div', { class: 'sr-only', role: 'status', 'aria-live': 'polite' }, root);

    // ---------------- HUD layer (made inert while a dialog is open)
    this.hud = el('div', { id: 'hud' }, root);
    this.a11yEl = el('nav', { id: 'a11y', class: 'interactive', 'aria-label': 'Actions' }, this.hud);

    this.chapterEl = el('div', { id: 'chapter', 'aria-hidden': 'true' }, this.hud);
    this.chapterTitle = el('div', { class: 'title' }, this.chapterEl);
    this.chapterEl.insertAdjacentHTML('beforeend', ORNAMENT);

    this.clueEl = el('div', { id: 'clue', class: 'ivory' }, this.hud);
    this.clueText = el('div', { class: 'text' }, this.clueEl);
    this.clueEl.insertAdjacentHTML('beforeend', ORNAMENT);
    this.lineEl = el('div', { id: 'line', class: 'ivory' }, this.hud);

    this.hintWrap = el('div', { id: 'hint-wrap' }, this.hud);
    this.hintEl = el('div', { id: 'hint', class: 'ivory' }, this.hintWrap);
    this.wayBtn = el('button', { id: 'way', class: 'pill interactive', type: 'button', html: `${ICONS.way}<span>${LINES.showTheWay}</span>` }, this.hintWrap);
    this.wayBtn.addEventListener('click', () => {
      const cb = this.wayCb;
      this.showWay(null);
      cb?.();
    });

    this.promptEl = el('div', { id: 'prompt', 'aria-hidden': 'true' }, this.hud);
    el('kbd', { text: LINES.pressKey }, this.promptEl);
    this.promptLabel = el('span', {}, this.promptEl);
    this.captions = el('div', { id: 'captions' }, this.hud);

    this.choiceEl = el('div', { id: 'choice', class: 'interactive', role: 'group' }, this.hud);

    this.finalEl = el('div', { id: 'final' }, this.hud);
    this.finalLine = el('div', { class: 'final-line ivory' }, this.finalEl);

    // the revelation words (v2.2): announced line by line through the live region
    this.revealEl = el('div', { id: 'reveal', 'aria-hidden': 'true' }, this.hud);
    this.revealBack = el('div', { class: 'backdrop' }, this.revealEl);
    this.revealBeats = el('div', { class: 'beats' }, this.revealEl);
    this.revealEl.insertAdjacentHTML('beforeend', ORNAMENT);
    this.revealOrn = this.revealEl.querySelector('svg.orn') as SVGElement;

    // the held line (valley: "Not every thought is a path.") — tap or × dismisses it
    this.heldEl = el('div', { id: 'held', class: 'ivory', role: 'status' }, this.hud);
    this.heldText = el('div', { class: 'text' }, this.heldEl);
    this.heldEl.insertAdjacentHTML('beforeend', ORNAMENT);
    this.heldBtn = el('button', { class: 'close', type: 'button', 'aria-label': LINES.dismiss, text: '×' }, this.heldEl);
    this.heldEl.addEventListener('pointerdown', (e) => {
      if (!this.clueHeld) return;
      e.stopPropagation();
      this.clueHide();
    });
    this.heldBtn.addEventListener('click', () => this.clueHide());

    // Skip (e.g. "Skip reveal" in the clearing)
    this.skipBtn = el('button', { id: 'skip', class: 'pill', type: 'button' }, this.hud);
    this.skipBtn.addEventListener('click', () => {
      const cb = this.skipCb;
      this.hideSkip();
      cb?.();
    });

    this.pauseBtn = el('button', { id: 'pause-btn', class: 'round interactive hidden', type: 'button', 'aria-label': LINES.pause, html: ICONS.pause }, this.hud);
    this.pauseBtn.addEventListener('click', () => this.setPaused(true));

    // ---------------- start screen (v1's beginning in the cosmic palette: a translucent deep-blue
    // sky with a soft Milky Way over the live trailhead, which shows through below)
    this.start = el('div', { id: 'start', class: 'interactive' }, root);
    const sky = el('div', { class: 'start-sky', 'aria-hidden': 'true' }, this.start);
    this.startCanvas = el('canvas', {}, sky);
    for (const [x, y, s, d] of START_TWINKLES) {
      const t = el('i', { class: 'tw' }, sky);
      t.style.cssText = `left:${x}%;top:${y}%;--s:${s};animation-delay:${d}s`;
    }
    this.paintStartSky();
    let resizeTimer = 0;
    viewport.onChange(() => {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => this.startVisible && this.paintStartSky(), 150);
    });
    const card = el('div', { class: 'start-card' }, this.start);
    el('h1', { text: LINES.title }, card);
    card.insertAdjacentHTML('beforeend', ORNAMENT);
    el('p', { text: LINES.startSub }, card);
    this.startButtons = el('div', { class: 'start-buttons' }, card);
    this.loading = el('div', { class: 'loading', text: LINES.loading }, card);

    // ---------------- pause menu + confirm
    this.menu = el('div', { id: 'pause', class: 'interactive hidden', role: 'dialog', 'aria-modal': 'true', 'aria-label': LINES.paused }, root);
    this.menuPanel = el('div', { class: 'panel' }, this.menu);
    this.menuNote = el('div', { class: 'note' });
    this.buildMenu();
    this.confirmEl = el('div', { id: 'confirm', class: 'interactive hidden', role: 'alertdialog', 'aria-modal': 'true' }, root);

    // ---------------- resume screen (after the tab was in the background)
    this.resumeEl = el('div', { id: 'resume', class: 'interactive hidden', role: 'dialog', 'aria-modal': 'true', 'aria-label': LINES.paused }, root);
    el('div', { class: 'ivory big', text: LINES.welcomeBack }, this.resumeEl);
    this.resumeEl.insertAdjacentHTML('beforeend', ORNAMENT);
    const rb = el('button', { class: 'pill', type: 'button', text: LINES.resume }, this.resumeEl);
    rb.addEventListener('click', () => this.resumeFromBackground());

    // veil last so it covers everything
    this.veil = el('div', { id: 'veil' }, root);
    this.veilText = el('div', { class: 'veil-text' }, this.veil);
    this.veilBtn = el('button', { class: 'pill dark interactive', type: 'button' }, this.veil);
    this.veilBtn.style.display = 'none';

    window.addEventListener('keydown', (e) => this.onKey(e));
    // the revelation words hold still while the tab is hidden (and until Resume)
    document.addEventListener('visibilitychange', () => this.syncFreeze());
    // Keep Space / Enter / slider arrows on focused UI controls away from the game's key capture.
    document.addEventListener(
      'keydown',
      (e) => {
        const t = e.target as HTMLElement | null;
        if (!t || !root.contains(t)) return;
        const isRange = t instanceof HTMLInputElement && t.type === 'range';
        if (e.key === ' ' || e.key === 'Enter' || (isRange && e.key.startsWith('Arrow'))) e.stopPropagation();
      },
      true,
    );
    window.setInterval(() => this.refreshA11y(), 500);
  }

  // ------------------------------------------------------------ start
  /**
   * Show the start buttons. With a save: Continue (primary) + Begin anew; else Begin.
   * `cb` receives 'continue' or 'new'.
   */
  setStartOptions(hasSave: boolean, chapterName: string, cb: (mode: 'continue' | 'new') => void): void {
    this.beginCb = cb;
    this.startButtons.innerHTML = '';
    const mk = (label: string, mode: 'continue' | 'new', primary: boolean, sub?: string) => {
      const b = el('button', { class: `pill${primary ? ' primary' : ''}`, type: 'button', disabled: '' }, this.startButtons);
      el('span', { text: label }, b);
      if (sub) el('small', { text: sub }, b);
      if (primary) b.setAttribute('data-start-primary', '');
      b.addEventListener('click', () => {
        this.startButtons.querySelectorAll('button').forEach((x) => ((x as HTMLButtonElement).disabled = true));
        this.beginCb?.(mode);
      });
    };
    if (hasSave) {
      mk(LINES.continue, 'continue', true, chapterName);
      mk(LINES.beginAnew, 'new', false);
    } else mk(LINES.begin, 'new', true);
  }

  /**
   * The start screen's sky: a soft diagonal Milky Way (lavender / cyan dust, faint dark lanes,
   * dense fine stars) and sparse stars, fading out toward the bottom where the scene shows.
   * Deterministic, painted once per size (no animation; the CSS twinkles are separate).
   */
  private paintStartSky(): void {
    const c = this.startCanvas;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.max(320, viewport.w);
    const h = Math.max(240, viewport.h);
    c.width = Math.round(w * dpr);
    c.height = Math.round(h * dpr);
    const ctx = c.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
    const gauss = () => (rnd() + rnd() + rnd() - 1.5) / 1.5;
    const k = Math.min(w, h * 1.8) / 1280; // scale to the screen
    // the band: from the lower left to the upper right
    const x0 = -0.05 * w;
    const y0 = 0.62 * h;
    const x1 = 1.05 * w;
    const y1 = -0.06 * h;
    const L = Math.hypot(x1 - x0, y1 - y0);
    const ang = Math.atan2(y1 - y0, x1 - x0);
    const wid = 190 * Math.max(0.6, k);
    const fade = (y: number) => 1 - Math.min(1, Math.max(0, (y / h - 0.42) / 0.3));
    ctx.save();
    ctx.translate(x0, y0);
    ctx.rotate(ang);
    const blob = (u: number, v: number, rx: number, ry: number, col: string, a: number) => {
      const yy = y0 + u * Math.sin(ang) + v * Math.cos(ang);
      const al = a * fade(yy);
      if (al <= 0.003) return;
      ctx.save();
      ctx.translate(u, v);
      ctx.scale(rx / ry, 1);
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, ry);
      g.addColorStop(0, `rgba(${col},${al})`);
      g.addColorStop(0.45, `rgba(${col},${al * 0.45})`);
      g.addColorStop(1, `rgba(${col},0)`);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, ry, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };
    const swell = (u: number) => 0.35 + 0.65 * Math.pow(Math.sin(Math.PI * Math.min(1, Math.max(0, u / L))), 0.7);
    for (const [col, wk, a, step, off] of [
      ['116,112,224', 1.7, 0.1, 120, 0],
      ['165,150,244', 1, 0.17, 70, -0.05],
      ['134,214,255', 0.6, 0.13, 60, 0.22],
      ['236,220,255', 0.4, 0.15, 50, -0.04],
    ] as [string, number, number, number, number][]) {
      for (let u = rnd() * step; u < L; u += step * (0.6 + 0.4 * rnd())) {
        blob(u, off * wid + (rnd() - 0.5) * 0.28 * wid * wk, step * (1.2 + 0.8 * rnd()), wid * wk * (0.36 + 0.24 * rnd()), col, a * swell(u));
      }
    }
    for (let u = 60 + rnd() * 80; u < L * 0.94; u += 70 + rnd() * 110) {
      let off = (rnd() * 0.28 - 0.1) * wid;
      for (let i = 0, n = 2 + Math.floor(rnd() * 4); i < n; i++, u += 22 + rnd() * 22) {
        blob(u, off, 30 + rnd() * 30, 6 + rnd() * 7, '26,30,88', 0.32);
        off += (rnd() - 0.5) * 18;
      }
    }
    const n = Math.round(L * 2.2);
    for (let i = 0; i < n; i++) {
      const u = rnd() * L;
      const v = gauss() * wid * 0.55;
      const yy = y0 + u * Math.sin(ang) + v * Math.cos(ang);
      const p = swell(u) * fade(yy) * Math.exp(-(v * v) / (2 * (wid * 0.42) ** 2));
      if (rnd() > p) continue;
      const r = rnd() < 0.85 ? 0.35 + rnd() * 0.5 : 0.85 + rnd() * 0.6;
      ctx.fillStyle = `rgba(240,242,255,${0.45 + 0.5 * rnd()})`;
      ctx.beginPath();
      ctx.arc(u, v, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    // sparse stars elsewhere in the upper sky
    for (let i = 0; i < 260 * (w / 1280); i++) {
      const x = rnd() * w;
      const y = Math.pow(rnd(), 1.4) * h * 0.62;
      if (rnd() > fade(y)) continue;
      const r = rnd() < 0.8 ? 0.4 + rnd() * 0.5 : 0.9 + rnd() * 0.7;
      ctx.fillStyle = `rgba(236,238,255,${0.4 + 0.5 * rnd()})`;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  setStartReady(): void {
    this.startButtons.querySelectorAll('button').forEach((b) => ((b as HTMLButtonElement).disabled = false));
    this.loading.textContent = '';
    (this.startButtons.querySelector('[data-start-primary]') as HTMLElement | null)?.focus({ preventScroll: true });
  }

  /** A subtle, dismissible tip at the foot of the start screen (iOS Safari: Add to Home Screen). */
  startTip(text: string, onDismiss: () => void): void {
    const tip = el('div', { class: 'start-tip interactive', role: 'note' }, this.start);
    el('span', { text }, tip);
    const x = el('button', { class: 'close', type: 'button', 'aria-label': LINES.dismiss, text: '×' }, tip);
    x.addEventListener('click', (e) => {
      e.stopPropagation();
      tip.classList.add('gone');
      onDismiss();
    });
  }

  hideStart(): void {
    this.start.classList.add('hidden');
    this.start.style.pointerEvents = 'none';
    this.playing = true;
    this.pauseBtn.classList.remove('hidden');
  }

  get startVisible(): boolean {
    return !this.start.classList.contains('hidden');
  }

  // ------------------------------------------------------------ veil
  async veilIn(ms = 1800, color?: string): Promise<void> {
    this.veil.style.background = color ?? '';
    this.veil.style.transitionDuration = `${ms}ms`;
    this.veil.style.pointerEvents = 'auto';
    void this.veil.offsetWidth; // flush so the transition runs
    this.veil.style.opacity = '1';
    await wait(ms);
  }

  async veilOut(ms = 2200): Promise<void> {
    this.veil.style.transitionDuration = `${ms}ms`;
    this.veil.style.opacity = '0';
    this.setVeilText(null);
    this.veilBtn.style.display = 'none';
    await wait(ms);
    this.veil.style.pointerEvents = 'none';
  }

  setVeilText(text: string | null): void {
    if (text) {
      this.veilText.textContent = text;
      this.announce(text);
    }
    this.veilText.style.opacity = text ? '1' : '0';
  }

  /** Immediately cover (boot, chapter switches behind the start screen). */
  veilNow(): void {
    this.veil.style.transitionDuration = '0ms';
    this.veil.style.opacity = '1';
    this.veil.style.pointerEvents = 'auto';
  }

  /** A full-screen veil with one line and one button (meditation placeholder). Resolves on click. */
  async placeholder(text: string, button: string, color?: string): Promise<void> {
    await this.veilIn(1800, color);
    this.setVeilText(text);
    this.veilBtn.textContent = button;
    this.veilBtn.style.display = '';
    this.veilBtn.focus({ preventScroll: true });
    await new Promise<void>((r) => (this.veilBtn.onclick = () => r()));
    this.veilBtn.onclick = null;
    this.veilBtn.style.display = 'none';
    this.setVeilText(null);
  }

  // ------------------------------------------------------------ chapter card
  /** Title card top-left on world entry; fades after ~6 s. */
  chapter(name: string, holdMs = 6000): void {
    this.chapterTitle.textContent = name;
    this.chapterEl.classList.remove('show');
    this.chapterEl.classList.toggle('still', settings.data.reducedMotion);
    void this.chapterEl.offsetWidth;
    this.chapterEl.classList.add('show');
    window.clearTimeout(this.chapterTimer);
    this.chapterTimer = window.setTimeout(() => this.chapterEl.classList.remove('show'), holdMs);
  }

  // ------------------------------------------------------------ text
  /**
   * Clue line with the ornament: fades in, holds, fades out. Queued.
   * With `{ hold: true }`: the held line low in the frame instead, which stays until
   * clueHide() or the player dismisses it (resolves then); `high: true` places it in the
   * upper sky instead (where it keeps the lower half of the picture free).
   */
  clue(text: string, hold: number | { hold: true; high?: boolean } = 6500): Promise<void> {
    if (typeof hold === 'object') return this.clueHold(text, !!hold.high);
    const holdMs = hold;
    const gen = this.clueGen;
    this.clueQueue = this.clueQueue.then(async () => {
      if (gen !== this.clueGen) return;
      this.clueText.textContent = text;
      this.announce(text);
      this.clueEl.classList.add('show');
      await wait(2000 + holdMs);
      if (gen !== this.clueGen) return;
      this.clueEl.classList.remove('show');
      await wait(2100);
    });
    return this.clueQueue;
  }

  /** A chapter is ending: the showing clue line fades out and queued ones are dropped. */
  clueClear(): void {
    this.clueGen++;
    this.clueQueue = Promise.resolve();
    this.clueEl.classList.remove('show');
  }

  private clueHold(text: string, high = false): Promise<void> {
    this.clueHide(true);
    window.clearTimeout(this.heldTimer);
    this.heldEl.classList.toggle('high', high);
    this.heldText.textContent = text;
    this.announce(text);
    this.heldEl.classList.add('interactive');
    void this.heldEl.offsetWidth;
    this.heldEl.classList.add('show');
    return new Promise((r) => (this.heldResolve = r));
  }

  /** Hide the held clue (now = without the fade, e.g. on scene shutdown). */
  clueHide(now = false): void {
    const r = this.heldResolve;
    this.heldResolve = null;
    this.heldEl.classList.remove('show', 'interactive');
    window.clearTimeout(this.heldTimer);
    if (now) this.heldEl.classList.add('instant');
    this.heldTimer = window.setTimeout(() => this.heldEl.classList.remove('instant'), 50);
    r?.();
  }

  get clueHeld(): boolean {
    return this.heldEl.classList.contains('show');
  }

  // ------------------------------------------------------------ skip
  /** A quiet Skip pill (bottom right). Clicking hides it, then calls onClick. */
  skip(label: string, onClick: () => void): void {
    this.skipCb = onClick;
    this.skipBtn.textContent = label;
    this.skipBtn.disabled = false;
    this.skipBtn.classList.add('interactive');
    void this.skipBtn.offsetWidth;
    this.skipBtn.classList.add('show');
  }

  hideSkip(): void {
    this.skipCb = null;
    this.skipBtn.disabled = true;
    this.skipBtn.classList.remove('show', 'interactive');
    if (document.activeElement === this.skipBtn) this.skipBtn.blur();
  }

  get skipVisible(): boolean {
    return this.skipBtn.classList.contains('show');
  }

  /**
   * A short line above a screen point (CSS px; see placeLine): fades in softly, holds `holdMs`
   * (its fade-in included), then fades out (~1 s, overlay.css #line). A new line while one is
   * showing, or still fading out, waits until the old one is gone; nothing pops.
   */
  npcLine(text: string, holdMs = 3000): void {
    window.clearTimeout(this.lineTimer);
    window.clearTimeout(this.lineSwap);
    const show = () => {
      this.lineEl.textContent = text;
      this.announce(text);
      void this.lineEl.offsetWidth;
      this.lineEl.classList.add('show');
      this.lineTimer = window.setTimeout(() => this.lineOut(), holdMs);
    };
    const showing = this.lineEl.classList.contains('show');
    const fading = LINE_OUT_MS - (performance.now() - this.lineOutAt);
    if (showing && this.lineEl.textContent !== text) {
      this.lineOut();
      this.lineSwap = window.setTimeout(show, LINE_OUT_MS);
    } else if (!showing && fading > 0) this.lineSwap = window.setTimeout(show, fading);
    else show();
  }

  /** the line fades out (remembered, so the next one waits until it is gone) */
  private lineOut(): void {
    if (!this.lineEl.classList.contains('show')) return;
    this.lineEl.classList.remove('show');
    this.lineOutAt = performance.now();
  }

  placeLine(x: number, y: number): void {
    const lx = Math.round(x);
    const ly = Math.round(y);
    const pos = `${lx}|${ly}`;
    if (pos === this.linePos) return;
    this.linePos = pos;
    this.lineEl.style.left = `${lx}px`;
    this.lineEl.style.top = `${ly}px`;
  }

  hideLine(): void {
    window.clearTimeout(this.lineSwap);
    window.clearTimeout(this.lineTimer);
    this.lineOut();
  }

  /** The hint line (null hides it). A different hint while one is showing cross-fades. */
  hint(text: string | null): void {
    const want = text && this.hudVisible && !this.hushed ? text : null;
    window.clearTimeout(this.hintSwap);
    this.hintWant = want;
    const showing = this.hintEl.classList.contains('show');
    if (!want) this.hintEl.classList.remove('show');
    else if (showing && this.hintEl.textContent !== want) {
      this.hintEl.classList.remove('show');
      this.hintSwap = window.setTimeout(() => this.showHint(want), 1400);
    } else if (!showing) this.showHint(want);
    this.syncHintWrap();
  }

  private showHint(text: string): void {
    if (this.hintWant !== text) return;
    this.hintEl.textContent = text;
    this.announce(text);
    void this.hintEl.offsetWidth;
    this.hintEl.classList.add('show');
    this.syncHintWrap();
  }

  /** The hint's soft backdrop shows only while the hint line or Show the way is up. */
  private syncHintWrap(): void {
    this.hintWrap.classList.toggle('on', this.hintEl.classList.contains('show') || this.wayBtn.classList.contains('show'));
  }

  get hintText(): string | null {
    return this.hintWant;
  }

  /** The "Show the way" pill under the hint line (null hides it). */
  showWay(onClick: (() => void) | null): void {
    this.wayCb = onClick;
    const on = !!onClick && this.hudVisible && !this.hushed;
    this.wayBtn.classList.toggle('show', on);
    this.syncHintWrap();
  }

  get wayVisible(): boolean {
    return this.wayBtn.classList.contains('show');
  }

  /** Verb prompt near an object: desktop shows key + verb; touch uses the action button instead. */
  prompt(label: string | null, x = 0, y = 0): void {
    if (!label || !this.hudVisible || this.hushed || this.isTouch) {
      if (this.promptState) this.promptEl.classList.remove('show');
      this.promptState = '';
      return;
    }
    const lx = Math.round(x);
    const ly = Math.round(y);
    const state = `${label}|${lx}|${ly}`;
    if (state === this.promptState) return;
    if (!this.promptState.startsWith(`${label}|`)) this.promptLabel.textContent = label;
    this.promptEl.style.left = `${lx}px`;
    this.promptEl.style.top = `${ly}px`;
    if (!this.promptState) this.promptEl.classList.add('show');
    this.promptState = state;
  }

  /**
   * A caption for a sound with gameplay meaning (e.g. "a faint chime, somewhere ahead"). Never
   * decorative, never the tune (v2.2). While a Revelation hushes the HUD it goes to screen readers only.
   */
  caption(text: string, ms = 4500): void {
    if (!settings.data.captions) return;
    if (!this.hudVisible || this.hushed) {
      this.announce(text);
      return;
    }
    const c = el('div', { class: 'cap', text }, this.captions);
    requestAnimationFrame(() => c.classList.add('show'));
    this.announce(text);
    window.setTimeout(() => {
      c.classList.remove('show');
      window.setTimeout(() => c.remove(), 1200);
    }, ms);
  }

  /** Screen readers only (aria-live): nothing on screen. */
  announce(text: string): void {
    this.live.textContent = '';
    window.setTimeout(() => (this.live.textContent = text), 30);
  }

  /** Screen-reader description (not shown on screen). */
  describe(text: string): void {
    this.describer.textContent = '';
    window.setTimeout(() => (this.describer.textContent = text), 60);
  }

  setHudVisible(v: boolean): void {
    this.hudVisible = v;
    this.captions.style.transition = 'opacity 2s ease';
    this.captions.style.opacity = v ? '1' : '0';
    this.chapterEl.style.opacity = v ? '' : '0';
    this.pauseBtn.classList.toggle('dim', !v);
    if (!v) {
      this.hint(null);
      this.showWay(null);
      this.prompt(null);
      this.hideLine();
    }
  }

  // ------------------------------------------------------------ revelation (v2.2)
  /**
   * The Revelation's hush: prompts, hints, Show the way, captions, the NPC line, the clue and the
   * chapter title fade away (captions then reach screen readers only); the pause button dims.
   * `hush(false)` brings them back (the scene re-offers Show the way).
   */
  hush(on: boolean): void {
    if (on === this.hushed) return;
    this.hushed = on;
    this.hud.classList.toggle('hushed', on);
    if (on) {
      this.hint(null);
      this.showWay(null);
      this.prompt(null);
      this.hideLine();
      window.clearTimeout(this.chapterTimer);
      this.chapterEl.classList.remove('show');
      this.setQuiet(0);
    }
  }

  get isHushed(): boolean {
    return this.hushed;
  }

  /** Anticipation (0..1) while the traveller is still near a discovery: the HUD text recedes. */
  setQuiet(t: number): void {
    const v = Math.max(0, Math.min(1, t));
    this.hud.style.setProperty('--quiet', v.toFixed(3));
  }

  /**
   * The revelation words: one entry per beat, e.g. ['Some things are heard only', 'when everything
   * else becomes quiet.']. Each beat fades in slowly (opacity, blur 6 px → 0, a small rise,
   * letter-spacing easing in; opacity only with reduced motion, same pacing) and is announced to
   * screen readers; the ornament follows the last beat. Then the hold, `until` (if given), and a
   * slow fade-out. Pause / the background freeze it. Resolves when the words are gone (or replaced).
   */
  async reveal(lines: string[], o: RevealOpts = {}): Promise<void> {
    const token = ++this.revealToken;
    const fadeIn = o.fadeIn ?? 1500;
    const gap = o.gap ?? 700;
    const hold = o.hold ?? 3500;
    const fadeOut = o.fadeOut ?? 1500;
    const reduced = this.reducedMotion;
    this.cancelReveal();
    this.revealBeats.innerHTML = '';
    this.revealEl.classList.toggle('centre', o.at === 'centre');
    this.revealEl.classList.add('on');
    this.revealOn = true;
    const beats = lines.map((t) => el('span', { class: 'beat', text: t }, this.revealBeats));
    const easeIn = 'cubic-bezier(0.32, 0.02, 0.24, 1)';
    const kIn: Keyframe[] = reduced
      ? [{ opacity: 0 }, { opacity: 1 }]
      : [
          { opacity: 0, filter: 'blur(6px)', transform: 'translateY(0.42em)', letterSpacing: '0.13em' },
          { opacity: 0.55, filter: 'blur(2.2px)', transform: 'translateY(0.12em)', letterSpacing: '0.07em', offset: 0.5 },
          { opacity: 1, filter: 'blur(0px)', transform: 'translateY(0)', letterSpacing: '0.045em' },
        ];
    this.revealBack.animate([{ opacity: 0 }, { opacity: 1 }], { duration: fadeIn * 1.3, easing: 'ease-out', fill: 'forwards' });
    this.syncFreeze();
    for (let i = 0; i < beats.length; i++) {
      if (token !== this.revealToken) return;
      const last = i === beats.length - 1;
      this.announce(lines[i]);
      beats[i].animate(kIn, { duration: fadeIn, easing: easeIn, fill: 'forwards' });
      if (last) this.revealOrn.animate([{ opacity: 0 }, { opacity: 0.9 }], { duration: fadeIn * 1.4, delay: fadeIn * 0.35, easing: 'ease-out', fill: 'forwards' });
      this.syncFreeze();
      if (!(await this.revealWait(fadeIn + (last ? 0 : gap), token))) return;
    }
    o.onShown?.();
    if (!(await this.revealWait(hold, token))) return;
    if (o.until) {
      while (!o.until()) if (!(await this.revealWait(100, token))) return;
    }
    o.onFade?.();
    this.fadeReveal(fadeOut, reduced);
    if (!(await this.revealWait(fadeOut + 60, token))) return;
    this.endReveal();
  }

  /** Drop the revelation words: a soft fade (default) or at once (`now`, e.g. scene shutdown). */
  revealClear(now = false): void {
    if (!this.revealOn) return;
    const token = ++this.revealToken;
    if (now) {
      this.endReveal();
      return;
    }
    this.fadeReveal(1200, this.reducedMotion);
    window.setTimeout(() => token === this.revealToken && this.endReveal(), 1300);
  }

  get revealVisible(): boolean {
    return this.revealOn;
  }

  private get reducedMotion(): boolean {
    return settings.data.reducedMotion || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  }

  private fadeReveal(ms: number, reduced: boolean): void {
    const out: Keyframe[] = reduced ? [{ opacity: 0 }] : [{ opacity: 0, filter: 'blur(2.5px)' }];
    for (const b of Array.from(this.revealBeats.children) as HTMLElement[]) b.animate(out, { duration: ms, easing: 'ease-in-out', fill: 'forwards' });
    this.revealOrn.animate([{ opacity: 0 }], { duration: ms * 0.8, easing: 'ease-in-out', fill: 'forwards' });
    this.revealBack.animate([{ opacity: 0 }], { duration: ms * 1.1, easing: 'ease-in-out', fill: 'forwards' });
    this.syncFreeze();
  }

  private cancelReveal(): void {
    for (const a of this.revealEl.getAnimations({ subtree: true })) a.cancel();
  }

  private endReveal(): void {
    this.cancelReveal();
    this.revealBeats.innerHTML = '';
    this.revealEl.classList.remove('on');
    this.revealOn = false;
  }

  /** Waits `ms` of unpaused time (pause menu, background and the Resume screen stop the clock). */
  private async revealWait(ms: number, token: number): Promise<boolean> {
    let left = ms;
    while (left > 0) {
      const step = Math.min(left, 100);
      await wait(step);
      if (token !== this.revealToken) return false;
      if (!this.frozen) left -= step;
    }
    return token === this.revealToken;
  }

  private get frozen(): boolean {
    return this.pausedNow || this.bgWaiting || document.hidden;
  }

  /** Pause or play the revelation words' animations with the game. */
  private syncFreeze(): void {
    if (!this.revealOn) return;
    const f = this.frozen;
    for (const a of this.revealEl.getAnimations({ subtree: true })) {
      if (f && a.playState === 'running') a.pause();
      else if (!f && a.playState === 'paused') a.play();
    }
  }

  // ------------------------------------------------------------ choice (ending pills)
  /**
   * A centred prompt (ivory serif + ornament) with outlined pill buttons, e.g.
   *   overlay.choice(null, [{ label: LINES.beginMeditation, icon: 'lotus', onClick }])
   * Buttons are keyboard focusable (the first gets focus). Clicking one closes the
   * choice, then calls its onClick. Returns a function that closes it.
   */
  choice(prompt: string | null, options: ChoiceOption[]): () => void {
    const token = ++this.choiceToken;
    const c = this.choiceEl;
    this.hideSkip();
    this.hint(null);
    this.showWay(null);
    this.prompt(null);
    c.innerHTML = '';
    c.classList.remove('show');
    if (prompt) {
      el('div', { class: 'prompt ivory', text: prompt }, c);
      c.insertAdjacentHTML('beforeend', ORNAMENT);
      this.announce(prompt);
      c.setAttribute('aria-label', prompt);
    }
    const row = el('div', { class: 'row' }, c);
    const close = () => {
      if (token !== this.choiceToken) return;
      c.classList.remove('show');
      c.querySelectorAll('button').forEach((b) => ((b as HTMLButtonElement).disabled = true));
    };
    options.forEach((o) => {
      const b = el('button', { class: 'pill', type: 'button' }, row);
      if (o.icon) b.insertAdjacentHTML('beforeend', ICONS[o.icon]);
      el('span', { text: o.label }, b);
      b.addEventListener('click', () => {
        close();
        o.onClick();
      });
    });
    void c.offsetWidth;
    c.classList.add('show');
    (row.querySelector('button') as HTMLElement | null)?.focus({ preventScroll: true });
    return close;
  }

  get choiceOpen(): boolean {
    return this.choiceEl.classList.contains('show');
  }

  // ------------------------------------------------------------ accessible route
  /**
   * Accessible action list for the current chapter: visually hidden until focused
   * (Tab reaches it), then shown as a column of pills. Replaces the previous list.
   */
  setA11yActions(actions: A11yAction[]): void {
    const hadFocus = this.a11yEl.contains(document.activeElement);
    this.a11yEl.innerHTML = '';
    this.a11yActions = actions.map((a) => {
      const btn = el('button', { class: 'pill', type: 'button', text: a.label }, this.a11yEl);
      btn.addEventListener('click', () => {
        if (this.pausedNow) return;
        void a.run();
      });
      return { a, btn };
    });
    this.refreshA11y();
    // the route was replaced while the player was using it: keep focus there (or on Pause)
    if (hadFocus && !this.pausedNow && this.playing) {
      const next = this.a11yActions.find(({ btn }) => !btn.hidden)?.btn ?? this.pauseBtn;
      next.focus({ preventScroll: true });
    }
  }

  private refreshA11y(): void {
    let lostFocus = false;
    for (const { a, btn } of this.a11yActions) {
      let on = true;
      try {
        on = a.when ? a.when() : true;
      } catch {
        on = false;
      }
      const hide = !on || !this.playing;
      if (hide && !btn.hidden && document.activeElement === btn) lostFocus = true;
      btn.hidden = hide;
    }
    // the focused action just went away (it ran): keep keyboard focus in the route
    if (lostFocus && !this.pausedNow) {
      const next = this.a11yActions.find(({ btn }) => !btn.hidden)?.btn ?? this.pauseBtn;
      next.focus({ preventScroll: true });
    }
  }

  // ------------------------------------------------------------ finale line
  async finalLineShow(text: string): Promise<void> {
    this.finalLine.textContent = text;
    this.announce(text);
    this.finalLine.classList.add('show');
    await wait(3500);
  }

  finalLineHide(): void {
    this.finalLine.classList.remove('show');
  }

  // ------------------------------------------------------------ pause
  private buildMenu(): void {
    const p = this.menuPanel;
    el('h2', { text: LINES.paused }, p);
    p.insertAdjacentHTML('beforeend', ORNAMENT);
    const resume = el('button', { class: 'pill primary', type: 'button', 'data-resume': '', text: LINES.resume }, p);
    resume.addEventListener('click', () => this.setPaused(false));
    const box = el('div', { class: 'settings' }, p);
    const slider = (label: string, key: 'music' | 'ambience' | 'sfx') => {
      const l = el('label', {}, box);
      el('span', { text: label }, l);
      const r = el('input', { type: 'range', min: '0', max: '1', step: '0.05', 'aria-label': label }, l);
      r.value = String(settings.data[key]);
      r.addEventListener('input', () => settings.set(key, Number(r.value)));
    };
    slider(LINES.music, 'music');
    slider(LINES.ambience, 'ambience');
    slider(LINES.cues, 'sfx');
    const toggle = (label: string, key: 'reducedMotion' | 'captions') => {
      const l = el('label', { class: 'toggle' }, box);
      el('span', { text: label }, l);
      const c = el('input', { type: 'checkbox', role: 'switch', 'aria-label': label }, l);
      c.checked = settings.data[key];
      c.addEventListener('change', () => settings.set(key, c.checked));
      settings.onChange((s) => (c.checked = s[key]));
    };
    toggle(LINES.captions, 'captions');
    toggle(LINES.reduceMotion, 'reducedMotion');
    const row = el('div', { class: 'menu-row' }, p);
    const help = el('button', { class: 'pill', type: 'button', text: LINES.help }, row);
    help.addEventListener('click', () => {
      this.setPaused(false);
      this.hooks?.help();
    });
    const restart = el('button', { class: 'pill', type: 'button', text: LINES.restartChapter }, row);
    restart.addEventListener('click', () => this.confirmRestart());
    const exit = el('button', { class: 'pill', type: 'button', text: LINES.exit }, row);
    exit.addEventListener('click', () => this.hooks?.exit());
    p.appendChild(this.menuNote);
  }

  /** Optional note under the menu (save failure). */
  setMenuNote(text: string | null): void {
    this.menuNote.textContent = text ?? '';
  }

  get paused(): boolean {
    return this.pausedNow;
  }

  setPaused(on: boolean): void {
    if (on === this.pausedNow || !this.playing) return;
    this.pausedNow = on;
    this.menu.classList.toggle('hidden', !on);
    this.hud.inert = on;
    if (on) {
      this.menuNote.textContent = this.menuNote.textContent || (this.isTouch ? LINES.controlsTouch : LINES.controlsKeys);
      this.lastFocus = document.activeElement as HTMLElement | null;
      (this.menu.querySelector('[data-resume]') as HTMLElement).focus({ preventScroll: true });
    } else {
      this.confirmEl.classList.add('hidden');
      const back = this.lastFocus && this.lastFocus !== document.body ? this.lastFocus : null;
      (back ?? this.pauseBtn).focus?.({ preventScroll: true });
    }
    this.hooks?.pauseChanged(on);
    this.syncFreeze();
  }

  private confirmRestart(): void {
    const c = this.confirmEl;
    c.innerHTML = '';
    const panel = el('div', { class: 'panel' }, c);
    el('p', { text: LINES.restartConfirm }, panel);
    const row = el('div', { class: 'menu-row' }, panel);
    const yes = el('button', { class: 'pill', type: 'button', text: LINES.restartYes }, row);
    const no = el('button', { class: 'pill primary', type: 'button', text: LINES.cancel }, row);
    c.setAttribute('aria-label', LINES.restartConfirm);
    this.menu.inert = true;
    c.classList.remove('hidden');
    no.focus({ preventScroll: true });
    const done = () => {
      c.classList.add('hidden');
      this.menu.inert = false;
    };
    no.addEventListener('click', () => {
      done();
      (this.menu.querySelector('[data-resume]') as HTMLElement).focus({ preventScroll: true });
    });
    yes.addEventListener('click', () => {
      done();
      this.setPaused(false);
      this.hooks?.restartChapter();
    });
  }

  /** The tab came back from the background: show Resume before audio restarts. */
  showResumeScreen(): void {
    if (this.bgWaiting) return;
    this.bgWaiting = true;
    this.hud.inert = true;
    this.resumeEl.classList.remove('hidden');
    (this.resumeEl.querySelector('button') as HTMLElement).focus({ preventScroll: true });
    this.syncFreeze();
  }

  get resumeVisible(): boolean {
    return this.bgWaiting;
  }

  private resumeFromBackground(): void {
    if (!this.bgWaiting) return;
    this.bgWaiting = false;
    this.resumeEl.classList.add('hidden');
    this.hud.inert = this.pausedNow;
    this.hooks?.resumeFromBackground();
    this.syncFreeze();
  }

  private onKey(e: KeyboardEvent): void {
    if (!this.playing || this.startVisible) return;
    const k = e.key;
    if (this.bgWaiting) {
      if (k === 'Escape' || k === 'p' || k === 'P') this.resumeFromBackground();
      return;
    }
    if (k === 'Escape' && !this.confirmEl.classList.contains('hidden')) {
      this.confirmEl.classList.add('hidden');
      this.menu.inert = false;
      (this.menu.querySelector('[data-resume]') as HTMLElement).focus({ preventScroll: true });
      return;
    }
    if (k === 'Escape' || k === 'p' || k === 'P') {
      if (e.repeat) return;
      this.setPaused(!this.pausedNow);
    }
  }

  // ------------------------------------------------------------ debug
  debug(text: string): void {
    if (!this.debugEl) this.debugEl = el('div', { id: 'debug' }, this.root);
    this.debugEl.textContent = text;
  }
}
