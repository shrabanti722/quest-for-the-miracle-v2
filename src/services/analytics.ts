/**
 * Google Analytics 4 game events. The tag itself (gtag.js, VITE_GA_ID in .env.production) is
 * written into index.html by vite.config.ts in production builds only; elsewhere (dev, or the tag
 * blocked by an ad blocker) every call is a no-op, so the game never depends on it.
 *
 *   track('chapter_start', { chapter })   a game event (names: snake_case, GA4 limits apply)
 *
 * Events sent: game_start { mode }, chapter_start { chapter }, discovery_found { discovery,
 * chapter, assisted }, npc_talk { chapter }, finale_seen, meditation_begin, meditation_failed.
 */
type Params = Record<string, string | number | boolean>;

export function track(name: string, params: Params = {}): void {
  const gtag = (window as unknown as { gtag?: (...a: unknown[]) => void }).gtag;
  if (typeof gtag !== 'function') return;
  try {
    gtag('event', name, params);
  } catch {
    /* never let analytics break the game */
  }
}
