/**
 * Meditation handoff (GDD §11). Destination: the Miracle of Mind meditation page
 * (MEDITATION_URL, owner 4 Oct 2026), opened in the same tab.
 *
 *   const r = await openMeditation();   // 'opened' | 'placeholder' | 'failed'
 *
 * Steps: save the clearing checkpoint in its after-ending state, stop game audio,
 * dispatch a cancelable `miracle:meditation` window event (a host app can call
 * preventDefault() and handle it itself → 'opened'), then:
 *   - URL configured (`window.MIRACLE_CONFIG.meditationUrl` or `?meditation=<url>`):
 *       http(s): reachability check, then navigate → 'opened' (or 'failed' if unreachable);
 *       app deep link (other schemes): navigate; if the page is still visible ~2 s later → 'failed'.
 *   - `?meditation=fail`: always 'failed' (test path for the failure state).
 *   - nothing configured: a clearly labelled placeholder veil ("The meditation would
 *       begin here." / "Return to the clearing") → resolves 'placeholder' once dismissed.
 * On 'failed' the caller shows LINES.meditationFailed with Try again / Stay in the clearing.
 *
 * Returning: a page load with `?return=clearing` (or a `miracle:return` window event while
 * the game runs) restores the clearing in its after-ending state without replaying the
 * reveal (see main.ts / BootScene). Completion is never inferred from the invitation tap.
 */
import { audio } from '../audio/AudioDirector';
import { save } from '../core/Save';
import { services } from '../core/services';
import { LINES } from '../data/lines';
import { track } from './analytics';

declare global {
  interface Window {
    MIRACLE_CONFIG?: { meditationUrl?: string; returnUrl?: string };
  }
}

export type MeditationResult = 'opened' | 'placeholder' | 'failed';

const PLACEHOLDER_VEIL = 'radial-gradient(90% 90% at 50% 50%, #2b2858 0%, #1a1b44 60%, #0e1430 100%)';

/** Where "Begin meditation" goes (same tab). A host can override it via MIRACLE_CONFIG / ?meditation=. */
export const MEDITATION_URL = 'https://uat-miracleofmind.sadhguru.org/meditation/?autoplay=1';

/** The destination ('fail' is the test path for the failure state; `?meditation=none` shows the placeholder). */
export function meditationUrl(): string | null {
  const fromConfig = window.MIRACLE_CONFIG?.meditationUrl;
  const fromParam = new URLSearchParams(location.search).get('meditation');
  if (fromParam === 'none') return null;
  return fromConfig || fromParam || MEDITATION_URL;
}

/** Was this page opened as a return from the meditation (`?return=clearing`)? */
export function isReturnFromMeditation(): boolean {
  return new URLSearchParams(location.search).get('return') === 'clearing';
}

async function reachable(url: string, ms = 4000): Promise<boolean> {
  const ctl = new AbortController();
  const timer = window.setTimeout(() => ctl.abort(), ms);
  try {
    await fetch(url, { mode: 'no-cors', cache: 'no-store', signal: ctl.signal });
    return true;
  } catch {
    return false;
  } finally {
    window.clearTimeout(timer);
  }
}

export async function openMeditation(): Promise<MeditationResult> {
  save.setAfter(true);
  audio.setSoundscape('silence');
  track('meditation_begin');
  const ev = new CustomEvent('miracle:meditation', { cancelable: true, detail: { from: 'clearing' } });
  if (!window.dispatchEvent(ev)) return 'opened';

  const url = meditationUrl();
  if (url === 'fail') return 'failed';
  if (!url) {
    await services.overlay.placeholder(LINES.meditationPlaceholder, LINES.returnToClearing, PLACEHOLDER_VEIL);
    return 'placeholder';
  }
  let target: URL;
  try {
    target = new URL(url, location.href);
  } catch {
    return 'failed';
  }
  if (target.protocol === 'http:' || target.protocol === 'https:') {
    if (!(await reachable(target.href))) return 'failed';
    window.location.assign(target.href);
    return 'opened';
  }
  // app deep link: if nothing takes over the page, it did not open
  window.location.href = target.href;
  await new Promise((r) => window.setTimeout(r, 2000));
  return document.hidden ? 'opened' : 'failed';
}
