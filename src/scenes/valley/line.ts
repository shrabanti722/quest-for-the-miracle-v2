/**
 * "Not every thought is a path." The valley's one held line (GDD §5 "Text and
 * sound": it stays until the player moves onward or dismisses it). The shared
 * clue line fades on a timer, so the valley shows its own: the same ivory serif
 * and ornament, low in the frame like the board. Tapping / clicking it (or its
 * close control, which is keyboard reachable) dismisses it.
 */
import { services } from '../../core/services';
import { settings } from '../../core/Settings';

const ORNAMENT =
  '<svg class="orn" viewBox="0 0 160 10" aria-hidden="true"><path d="M2 5H73M87 5H158" stroke="currentColor" stroke-width="0.9"/><path d="M80 1.2L83.8 5L80 8.8L76.2 5Z" fill="none" stroke="currentColor" stroke-width="1"/></svg>';

export class HeldLine {
  private el: HTMLElement | null = null;
  private shown = false;

  show(text: string, dismissLabel: string): void {
    if (this.shown) return;
    this.shown = true;
    const hud = services.overlay.root.querySelector('#hud') ?? services.overlay.root;
    const el = document.createElement('div');
    el.className = 'ivory interactive';
    el.setAttribute('role', 'status');
    el.setAttribute('aria-live', 'polite');
    Object.assign(el.style, {
      position: 'absolute',
      left: '50%',
      bottom: 'max(min(7%, 4vh + 8px), env(safe-area-inset-bottom))',
      transform: 'translateX(-50%)',
      maxWidth: 'min(760px, 90vw)',
      textAlign: 'center',
      opacity: '0',
      transition: `opacity ${settings.data.reducedMotion ? 0.8 : 2.4}s ease`,
      cursor: 'pointer',
      padding: '0.4rem 1.4rem 0.2rem',
    } as Partial<CSSStyleDeclaration>);
    const backdrop = document.createElement('div');
    Object.assign(backdrop.style, {
      position: 'absolute',
      inset: '-45% -14%',
      zIndex: '-1',
      background: 'radial-gradient(closest-side, rgba(12,10,26,0.34), rgba(12,10,26,0.12) 60%, transparent)',
      pointerEvents: 'none',
    } as Partial<CSSStyleDeclaration>);
    const t = document.createElement('div');
    t.textContent = text;
    Object.assign(t.style, {
      fontStyle: 'italic',
      fontSize: 'clamp(1.1rem, min(3vw, 4.6vh), 2rem)',
      letterSpacing: '0.05em',
      lineHeight: '1.3',
    } as Partial<CSSStyleDeclaration>);
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.setAttribute('aria-label', dismissLabel);
    btn.textContent = '×';
    Object.assign(btn.style, {
      position: 'absolute',
      right: '-0.6rem',
      top: '-0.2rem',
      width: '32px',
      height: '32px',
      border: 'none',
      background: 'transparent',
      color: 'var(--ivory-line)',
      font: '1.2rem var(--serif)',
      cursor: 'pointer',
      opacity: '0.7',
    } as Partial<CSSStyleDeclaration>);
    el.append(backdrop, t);
    el.insertAdjacentHTML('beforeend', ORNAMENT);
    const orn = el.querySelector('svg.orn') as SVGElement | null;
    if (orn) orn.style.width = 'min(340px, 70vw)';
    el.append(btn);
    el.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      this.hide();
    });
    btn.addEventListener('click', () => this.hide());
    hud.appendChild(el);
    this.el = el;
    requestAnimationFrame(() => requestAnimationFrame(() => el && (el.style.opacity = '1')));
  }

  get visible(): boolean {
    return !!this.el && this.el.style.opacity !== '0';
  }

  hide(): void {
    const el = this.el;
    if (!el) return;
    this.el = null;
    el.style.opacity = '0';
    window.setTimeout(() => el.remove(), 2600);
  }

  /** scene shutdown: remove at once */
  destroy(): void {
    this.el?.remove();
    this.el = null;
  }
}
