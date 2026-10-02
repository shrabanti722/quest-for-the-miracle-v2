/**
 * Water ripple / displacement post-FX for the lake reflection.
 * `strength` (0..1+) follows the water's disturbance; at 0 the reflection is
 * almost perfectly sharp. `bandTop/bandBottom` are the water band in screen UV
 * so the shimmer and fade can grow toward the viewer.
 */
import Phaser from 'phaser';

const frag = `
precision mediump float;
uniform sampler2D uMainSampler;
uniform float uTime;
uniform float uStrength;
uniform float uTop;
uniform float uBottom;
varying vec2 outTexCoord;

void main() {
  vec2 uv = outTexCoord;
  // depth into the water band: 0 at the far edge (horizon), 1 nearest the viewer
  float d = clamp((uv.y - uTop) / max(0.0001, uBottom - uTop), 0.0, 1.0);
  float s = uStrength;
  float calm = 0.06; // the lake is never perfectly glass
  float amp = (calm + s) * (0.25 + d * 0.9);
  float w1 = sin(uv.y * 520.0 - uTime * 2.1 + sin(uv.x * 18.0 + uTime * 0.7) * 1.5);
  float w2 = sin(uv.y * 210.0 + uv.x * 30.0 + uTime * 1.3);
  float w3 = sin(uv.x * 90.0 - uTime * 1.7 + uv.y * 60.0);
  vec2 off = vec2((w1 * 0.6 + w2 * 0.4) * 0.009 * amp, w3 * 0.005 * amp);
  vec4 c = texture2D(uMainSampler, uv + off);
  // horizontal smear when disturbed: sample neighbours
  vec4 l = texture2D(uMainSampler, uv + off + vec2(0.004 * s, 0.0));
  vec4 r = texture2D(uMainSampler, uv + off - vec2(0.004 * s, 0.0));
  c = mix(c, (l + r + c) / 3.0, clamp(s, 0.0, 1.0));
  // glints on crests
  float glint = smoothstep(0.92, 1.0, w1 * w2) * (0.25 + s * 0.5) * c.a;
  c.rgb += glint * 0.18;
  gl_FragColor = c;
}
`;

export class RipplePipeline extends Phaser.Renderer.WebGL.Pipelines.PostFXPipeline {
  strength = 0.5;
  top = 0.6;
  bottom = 1;
  private t = 0;

  constructor(game: Phaser.Game) {
    super({ game, name: 'Ripple', fragShader: frag });
  }

  override onPreRender(): void {
    this.t += this.game.loop.delta / 1000;
    this.set1f('uTime', this.t);
    this.set1f('uStrength', this.strength);
    this.set1f('uTop', this.top);
    this.set1f('uBottom', this.bottom);
  }
}
