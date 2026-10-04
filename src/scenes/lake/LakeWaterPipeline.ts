/**
 * Lake water post-FX (lake-owned; the shared core/RipplePipeline is left as it was).
 *
 * Applied to the reflection render texture (flipped sky + the deep blue starfield in the
 * water). `strength` (0..1) is the water's disturbance: at 1 the reflection breaks into
 * shimmering horizontal bands and point stars smear into glints (the reflected star line
 * becomes unreadable); at 0 it is nearly glass. `rings` are expanding ripple rings
 * (screen uv + radius + amplitude) from footsteps and Touch the water. `speed` scales how fast the
 * chop moves (a dying breeze slows it) and `rest` is the residual chop of calm water (0: a perfectly
 * still mirror).
 *
 * uv is screen space of the full canvas; `top` / `bottom` are the water band in the same
 * space and `flipY` says whether uv.y grows downward (set once from the renderer).
 */
import Phaser from 'phaser';

export const MAX_RINGS = 6;

const frag = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform sampler2D uMainSampler;
uniform float uTime;
uniform float uStrength;
uniform float uRest;
uniform float uTop;
uniform float uBottom;
uniform vec2 uRes;
uniform vec4 uRings[${MAX_RINGS}];
varying vec2 outTexCoord;

void main() {
  vec2 uv = outTexCoord;
  vec2 px = uv * uRes;
  float d = clamp((uv.y - uTop) / (uBottom - uTop), 0.0, 1.0);   // 0 far edge .. 1 nearest
  float s = uStrength;
  float amp = (uRest + s) * (0.25 + d * 0.95);
  float t = uTime;
  // chop: horizontal bands that slide against each other (finer far away)
  float fy = px.y * mix(1.4, 0.55, d);
  float b1 = sin(fy - t * 2.2 + sin(px.x * 0.012 + t * 0.6) * 1.8);
  float b2 = sin(fy * 0.43 + px.x * 0.021 + t * 1.35);
  float b3 = sin(px.x * 0.06 - t * 1.7 + px.y * 0.05);
  vec2 off = vec2((b1 * 0.62 + b2 * 0.38) * 11.0 * amp, b3 * 2.2 * amp);
  // ripple rings (perspective-flattened ellipses)
  for (int i = 0; i < ${MAX_RINGS}; i++) {
    vec4 r = uRings[i];
    if (r.w <= 0.0) continue;
    vec2 c = r.xy * uRes;
    vec2 dv = vec2(px.x - c.x, (px.y - c.y) * 3.4);
    float dist = length(dv);
    float k = dist - r.z;
    float wave = sin(k * 0.32) * exp(-k * k * 0.0025) * r.w;
    off += normalize(dv + vec2(0.0001)) * wave * 5.0;
  }
  vec2 o = off / uRes;
  vec4 c = texture2D(uMainSampler, uv + o);
  // smear while disturbed: star points stretch into broken glints
  float sp = (2.0 + 9.0 * d) * s / uRes.x;
  vec4 l1 = texture2D(uMainSampler, uv + o + vec2(sp, 0.0));
  vec4 r1 = texture2D(uMainSampler, uv + o - vec2(sp, 0.0));
  vec4 l2 = texture2D(uMainSampler, uv + o + vec2(sp * 2.2, 0.0));
  vec4 r2 = texture2D(uMainSampler, uv + o - vec2(sp * 2.2, 0.0));
  vec4 blur = (c + l1 + r1 + l2 + r2) / 5.0;
  c = mix(c, blur, clamp(s * 1.2, 0.0, 0.85));
  // crest glints, warmer near the sunset band
  float glint = smoothstep(0.9, 1.0, b1 * b2) * (uRest * 2.4 + s * 0.4) * c.a;
  c.rgb += glint * mix(vec3(1.0, 0.86, 0.72), vec3(0.7, 0.8, 1.0), d) * 0.22;
  gl_FragColor = c;
}
`;

export class LakeWaterPipeline extends Phaser.Renderer.WebGL.Pipelines.PostFXPipeline {
  strength = 0.5;
  /** how fast the chop moves (1 = a breeze; slower as it dies) */
  speed = 1;
  /** the residual chop of calm water (0.05 = nearly glass, 0 = a perfectly still mirror) */
  rest = 0.05;
  top = 0.6;
  bottom = 1;
  /** freeze the animation (reduced motion) */
  frozen = false;
  /** [x, y, radius px, amplitude] × MAX_RINGS, uv space for x / y */
  rings = new Float32Array(MAX_RINGS * 4);
  private t = 3.7;

  constructor(game: Phaser.Game) {
    super({ game, name: 'LakeWater', fragShader: frag });
  }

  override onPreRender(): void {
    if (!this.frozen) this.t += (this.game.loop.delta / 1000) * this.speed;
    this.set1f('uTime', this.t);
    this.set1f('uStrength', this.strength);
    this.set1f('uRest', this.rest);
    this.set1f('uTop', this.top);
    this.set1f('uBottom', this.bottom);
    this.set2f('uRes', this.renderer.width, this.renderer.height);
    this.set4fv('uRings', this.rings);
  }
}
