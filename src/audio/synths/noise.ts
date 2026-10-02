/** Shared noise buffers (generated once per AudioContext). */
export interface NoiseBank {
  white: AudioBuffer;
  pink: AudioBuffer;
  brown: AudioBuffer;
}

export function makeNoise(ctx: AudioContext, seconds = 4): NoiseBank {
  const len = Math.floor(ctx.sampleRate * seconds);
  const mk = () => ctx.createBuffer(2, len, ctx.sampleRate);
  const white = mk();
  const pink = mk();
  const brown = mk();
  for (let ch = 0; ch < 2; ch++) {
    const w = white.getChannelData(ch);
    const p = pink.getChannelData(ch);
    const b = brown.getChannelData(ch);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0, last = 0;
    for (let i = 0; i < len; i++) {
      const x = Math.random() * 2 - 1;
      w[i] = x;
      b0 = 0.99886 * b0 + x * 0.0555179;
      b1 = 0.99332 * b1 + x * 0.0750759;
      b2 = 0.969 * b2 + x * 0.153852;
      b3 = 0.8665 * b3 + x * 0.3104856;
      b4 = 0.55 * b4 + x * 0.5329522;
      b5 = -0.7616 * b5 - x * 0.016898;
      p[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + x * 0.5362) * 0.11;
      b6 = x * 0.115926;
      last = (last + 0.02 * x) / 1.02;
      b[i] = last * 3.5;
    }
    // crossfade the loop seam
    const fade = Math.floor(ctx.sampleRate * 0.05);
    for (const d of [w, p, b]) {
      for (let i = 0; i < fade; i++) {
        const t = i / fade;
        d[i] = d[i] * t + d[len - fade + i] * (1 - t);
      }
    }
  }
  return { white, pink, brown };
}

export function loopSource(ctx: AudioContext, buf: AudioBuffer, rate = 1): AudioBufferSourceNode {
  const s = ctx.createBufferSource();
  s.buffer = buf;
  s.loop = true;
  s.playbackRate.value = rate;
  s.loopStart = Math.random() * (buf.duration - 0.5);
  return s;
}

export const rand = (a: number, b: number): number => a + Math.random() * (b - a);
