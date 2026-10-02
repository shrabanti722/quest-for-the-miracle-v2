/**
 * DOM overlay above the canvas: start screen, veil, clue card, NPC line, hint,
 * prompt, captions, settings, finale lines + CTA, return button, debug.
 * The HUD is almost invisible; everything fades.
 */
import { settings } from '../core/Settings';
import { LINES } from '../data/lines';

const wait = (ms: number) => new Promise<void>((r) => window.setTimeout(r, ms));

function el<K extends keyof HTMLElementTagNameMap>(tag: K, attrs: Record<string, string> = {}, parent?: HTMLElement): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'text') e.textContent = v;
    else e.setAttribute(k, v);
  }
  parent?.appendChild(e);
  return e;
}

export class Overlay {
  readonly root: HTMLElement;
  private start: HTMLElement;
  private beginBtn: HTMLButtonElement;
  private loading: HTMLElement;
  private veil: HTMLElement;
  private veilText: HTMLElement;
  private clueEl: HTMLElement;
  private lineEl: HTMLElement;
  private hintEl: HTMLElement;
  private promptEl: HTMLElement;
  private promptLabel: HTMLElement;
  private promptKey: HTMLElement;
  private captions: HTMLElement;
  private settingsBtn: HTMLButtonElement;
  private settingsPanel: HTMLElement;
  private finalEl: HTMLElement;
  private finalLine: HTMLElement;
  private finalBtn: HTMLButtonElement;
  private returnBtn: HTMLButtonElement;
  private debugEl: HTMLElement | null = null;
  private live: HTMLElement;
  private clueQueue: Promise<void> = Promise.resolve();
  private lineTimer = 0;
  private hudVisible = true;
  isTouch = false;

  constructor(root: HTMLElement) {
    this.root = root;

    this.live = el('div', { class: 'sr-only', 'aria-live': 'polite' }, root);

    // start
    this.start = el('div', { id: 'start', class: 'interactive' }, root);
    el('h1', { text: LINES.title }, this.start);
    el('p', { text: LINES.startSub }, this.start);
    this.beginBtn = el('button', { class: 'soft', type: 'button', text: LINES.begin }, this.start);
    this.beginBtn.disabled = true;
    this.loading = el('div', { class: 'loading', text: 'gathering the light…' }, this.start);

    this.clueEl = el('div', { id: 'clue', role: 'status' }, root);
    this.lineEl = el('div', { id: 'line' }, root);
    this.hintEl = el('div', { id: 'hint' }, root);
    this.promptEl = el('div', { id: 'prompt' }, root);
    this.promptKey = el('kbd', { text: 'E' }, this.promptEl);
    this.promptLabel = el('span', {}, this.promptEl);
    this.captions = el('div', { id: 'captions' }, root);

    // finale
    this.finalEl = el('div', { id: 'final', class: 'interactive' }, root);
    this.finalEl.style.pointerEvents = 'none';
    this.finalLine = el('div', { class: 'final-line' }, this.finalEl);
    this.finalBtn = el('button', { class: 'soft', type: 'button', text: LINES.finaleCta }, this.finalEl);
    this.finalBtn.style.visibility = 'hidden';
    this.returnBtn = el('button', { id: 'return-btn', class: 'soft interactive hidden', type: 'button', text: LINES.returnLabel }, root);

    // settings
    this.settingsBtn = el('button', { id: 'settings-btn', class: 'interactive hidden', type: 'button', 'aria-label': 'Settings', text: '✺' }, root);
    this.settingsPanel = el('div', { id: 'settings', class: 'interactive hidden', role: 'dialog', 'aria-label': 'Settings' }, root);
    this.buildSettings();
    this.settingsBtn.addEventListener('click', () => this.toggleSettings());
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') this.toggleSettings();
    });

    // veil last so it covers everything
    this.veil = el('div', { id: 'veil' }, root);
    this.veilText = el('div', { class: 'veil-text' }, this.veil);
  }

  // ------------------------------------------------------------ start
  onBegin(cb: () => void): void {
    this.beginBtn.addEventListener(
      'click',
      () => {
        this.beginBtn.disabled = true;
        cb();
      },
      { once: true },
    );
  }

  setStartReady(): void {
    this.beginBtn.disabled = false;
    this.loading.textContent = '';
    this.beginBtn.focus({ preventScroll: true });
  }

  hideStart(): void {
    this.start.classList.add('hidden');
    this.start.style.pointerEvents = 'none';
    this.settingsBtn.classList.remove('hidden');
  }

  get startVisible(): boolean {
    return !this.start.classList.contains('hidden');
  }

  // ------------------------------------------------------------ veil
  async veilIn(ms = 1800, color?: string): Promise<void> {
    if (color) this.veil.style.background = color;
    else this.veil.style.background = '';
    this.veil.style.transitionDuration = `${ms}ms`;
    this.veil.style.pointerEvents = 'auto';
    // force style flush so the transition runs
    void this.veil.offsetWidth;
    this.veil.style.opacity = '1';
    await wait(ms);
  }

  async veilOut(ms = 2200): Promise<void> {
    this.veil.style.transitionDuration = `${ms}ms`;
    this.veil.style.opacity = '0';
    this.setVeilText(null);
    await wait(ms);
    this.veil.style.pointerEvents = 'none';
  }

  setVeilText(text: string | null): void {
    if (text) this.veilText.textContent = text;
    this.veilText.style.opacity = text ? '1' : '0';
  }

  /** Immediately cover (used at boot before the first scene is ready). */
  veilNow(): void {
    this.veil.style.transitionDuration = '0ms';
    this.veil.style.opacity = '1';
  }

  // ------------------------------------------------------------ text
  /** Clue card: fades in, holds, fades out. Queued. */
  clue(text: string, holdMs = 6500): Promise<void> {
    this.clueQueue = this.clueQueue.then(async () => {
      this.clueEl.textContent = text;
      this.announce(text);
      this.clueEl.classList.add('show');
      await wait(2000 + holdMs);
      this.clueEl.classList.remove('show');
      await wait(2100);
    });
    return this.clueQueue;
  }

  /** A short NPC line above a screen point (CSS px). */
  npcLine(text: string, holdMs = 4500): void {
    this.lineEl.textContent = text;
    this.announce(text);
    this.lineEl.classList.add('show');
    window.clearTimeout(this.lineTimer);
    this.lineTimer = window.setTimeout(() => this.lineEl.classList.remove('show'), holdMs);
  }

  placeLine(x: number, y: number): void {
    this.lineEl.style.left = `${x}px`;
    this.lineEl.style.top = `${y}px`;
  }

  hideLine(): void {
    this.lineEl.classList.remove('show');
  }

  hint(text: string | null): void {
    if (text) {
      this.hintEl.textContent = text;
      this.announce(text);
      this.hintEl.classList.add('show');
    } else this.hintEl.classList.remove('show');
  }

  prompt(label: string | null, x = 0, y = 0): void {
    if (!label || !this.hudVisible) {
      this.promptEl.classList.remove('show');
      return;
    }
    this.promptKey.style.display = this.isTouch ? 'none' : '';
    this.promptLabel.textContent = label;
    this.promptEl.style.left = `${x}px`;
    this.promptEl.style.top = `${y}px`;
    this.promptEl.classList.add('show');
  }

  caption(text: string, ms = 4500): void {
    if (!settings.data.captions || !this.hudVisible) return;
    const c = el('div', { class: 'cap', text: `[ ${text} ]` }, this.captions);
    requestAnimationFrame(() => c.classList.add('show'));
    this.announce(text);
    window.setTimeout(() => {
      c.classList.remove('show');
      window.setTimeout(() => c.remove(), 1200);
    }, ms);
  }

  private announce(text: string): void {
    this.live.textContent = text;
  }

  setHudVisible(v: boolean): void {
    this.hudVisible = v;
    this.settingsBtn.classList.toggle('hidden', !v);
    this.captions.style.opacity = v ? '1' : '0';
    this.captions.style.transition = 'opacity 2s ease';
    if (!v) {
      this.hint(null);
      this.prompt(null);
      this.hideLine();
      this.settingsPanel.classList.add('hidden');
    }
  }

  // ------------------------------------------------------------ finale
  async finalLineShow(text: string): Promise<void> {
    this.finalLine.textContent = text;
    this.announce(text);
    this.finalLine.classList.add('show');
    await wait(3500);
  }

  finalLineHide(): void {
    this.finalLine.classList.remove('show');
  }

  finalCta(onClick: () => void): void {
    this.finalEl.style.pointerEvents = '';
    this.finalBtn.style.visibility = 'visible';
    void this.finalBtn.offsetWidth;
    this.finalBtn.classList.add('show');
    this.finalBtn.focus({ preventScroll: true });
    this.finalBtn.onclick = () => {
      this.finalBtn.onclick = null;
      onClick();
    };
  }

  hideFinal(): void {
    this.finalLine.classList.remove('show');
    this.finalBtn.classList.remove('show');
    this.finalEl.style.pointerEvents = 'none';
    window.setTimeout(() => (this.finalBtn.style.visibility = 'hidden'), 3000);
  }

  showReturn(onClick: () => void): void {
    this.returnBtn.classList.remove('hidden');
    this.returnBtn.onclick = () => onClick();
  }

  hideReturn(): void {
    this.returnBtn.classList.add('hidden');
  }

  // ------------------------------------------------------------ settings
  private buildSettings(): void {
    const p = this.settingsPanel;
    el('h2', { text: 'Settings' }, p);
    const slider = (label: string, key: 'music' | 'ambience' | 'sfx') => {
      const l = el('label', {}, p);
      el('span', { text: label }, l);
      const r = el('input', { type: 'range', min: '0', max: '1', step: '0.01', 'aria-label': label }, l);
      r.value = String(settings.data[key]);
      r.addEventListener('input', () => settings.set(key, Number(r.value)));
    };
    slider('Music', 'music');
    slider('Ambience', 'ambience');
    slider('Effects', 'sfx');
    const toggle = (label: string, key: 'reducedMotion' | 'captions') => {
      const l = el('label', {}, p);
      el('span', { text: label }, l);
      const c = el('input', { type: 'checkbox', 'aria-label': label }, l);
      c.checked = settings.data[key];
      c.addEventListener('change', () => settings.set(key, c.checked));
    };
    toggle('Reduced motion', 'reducedMotion');
    toggle('Captions', 'captions');
    el('div', { class: 'note', text: 'Walk: arrows / WASD, or drag / tap. Interact: E or Space. Esc closes this panel.' }, p);
  }

  toggleSettings(force?: boolean): void {
    if (this.startVisible) return;
    const open = force ?? this.settingsPanel.classList.contains('hidden');
    this.settingsPanel.classList.toggle('hidden', !open);
  }

  get settingsOpen(): boolean {
    return !this.settingsPanel.classList.contains('hidden');
  }

  // ------------------------------------------------------------ debug
  debug(text: string): void {
    if (!this.debugEl) this.debugEl = el('div', { id: 'debug' }, this.root);
    this.debugEl.textContent = text;
  }
}
