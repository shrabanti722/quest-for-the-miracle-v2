/**
 * Picks the rasterization quality Q, particle density and motion preferences
 * from GPU limits, screen size, DPR and input type.
 */
export type TierName = 'low' | 'mid' | 'high';

export interface DeviceTier {
  name: TierName;
  /** Rasterization / camera quality multiplier: 1, 1.5 or 2. */
  Q: number;
  /** Multiplier on particle counts (0..1). */
  particleDensity: number;
  /** System-level prefers-reduced-motion (the settings toggle can override). */
  systemReducedMotion: boolean;
  maxTextureSize: number;
  isTouch: boolean;
}

function probeMaxTextureSize(): number {
  try {
    const canvas = document.createElement('canvas');
    const gl = (canvas.getContext('webgl2') || canvas.getContext('webgl')) as WebGLRenderingContext | null;
    if (!gl) return 2048;
    const size = gl.getParameter(gl.MAX_TEXTURE_SIZE) as number;
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return size || 2048;
  } catch {
    return 2048;
  }
}

export function detectTier(params: URLSearchParams): DeviceTier {
  const maxTextureSize = probeMaxTextureSize();
  const isTouch = window.matchMedia?.('(pointer: coarse)').matches || navigator.maxTouchPoints > 0;
  const systemReducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  const dpr = window.devicePixelRatio || 1;
  const cores = navigator.hardwareConcurrency || 4;
  const memory = (navigator as unknown as { deviceMemory?: number }).deviceMemory ?? 4;

  let name: TierName;
  if (isTouch) name = cores >= 6 && memory >= 4 && maxTextureSize >= 4096 ? 'mid' : 'low';
  else name = maxTextureSize >= 8192 && cores >= 4 ? 'high' : 'mid';

  const forced = params.get('tier');
  if (forced === 'low' || forced === 'mid' || forced === 'high') name = forced;

  // Q: the smallest quality step that covers the physical canvas size, capped by tier.
  const needed = Math.max((window.innerWidth * dpr) / 1280, (window.innerHeight * dpr) / 720) * 0.9;
  const cap = name === 'high' ? 2 : name === 'mid' ? 1.5 : 1;
  let Q = needed <= 1 ? 1 : needed <= 1.5 ? 1.5 : 2;
  if (isTouch) Q = 1; // phones: memory-safe
  Q = Math.min(Q, cap);
  const forcedQ = Number(params.get('q'));
  if (forcedQ === 1 || forcedQ === 1.5 || forcedQ === 2) Q = forcedQ;

  const particleDensity = name === 'high' ? 1 : name === 'mid' ? 0.75 : 0.45;
  return { name, Q, particleDensity, systemReducedMotion, maxTextureSize, isTouch };
}
