/**
 * Google Analytics 4 (gtag.js). On only in production builds with a measurement ID
 * (VITE_GA_ID in .env.production, e.g. G-XXXXXXXXXX), and never with ?debug; elsewhere every call
 * is a no-op, so the game never depends on it (blocked by an ad blocker: nothing changes).
 *
 *   initAnalytics()                       once, at startup (loads gtag.js; GA sends the page view)
 *   track('chapter_start', { chapter })   a game event (names: snake_case, GA4 limits apply)
 *
 * Events sent: game_start { mode }, chapter_start { chapter }, discovery_found { discovery,
 * chapter, assisted }, npc_talk { chapter }, finale_seen, meditation_begin, meditation_failed.
 */
import { gameState } from '../core/GameState';

type Params = Record<string, string | number | boolean>;

const ID = (import.meta.env.VITE_GA_ID as string | undefined)?.trim();
let on = false;

export function initAnalytics(): void {
  if (on || !ID || !import.meta.env.PROD || gameState.debug) return;
  on = true;
  const w = window as unknown as { dataLayer: unknown[]; gtag: (...a: unknown[]) => void };
  w.dataLayer = w.dataLayer || [];
  // gtag.js reads the arguments object itself (not an array)
  w.gtag = function gtag() {
    // eslint-disable-next-line prefer-rest-params
    w.dataLayer.push(arguments);
  };
  w.gtag('js', new Date());
  w.gtag('config', ID);
  const s = document.createElement('script');
  s.async = true;
  s.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(ID)}`;
  document.head.appendChild(s);
}

export function track(name: string, params: Params = {}): void {
  if (!on) return;
  try {
    (window as unknown as { gtag: (...a: unknown[]) => void }).gtag('event', name, params);
  } catch {
    /* never let analytics break the game */
  }
}
