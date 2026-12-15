import { Easing, random } from 'remotion';
import beats from './beats.json';

export const FPS = 60, W = 1080, H = 1920;
export const DURATION = 68.0; // seconds — VO (0.9s → 64.7s) + finale hold
export const VO_OFFSET = 0.9;

// Shot By Mason palette (sampled from shotbymason.com): near-black navy, accent blue, off-white.
export const C = {
  bg: '#02050b', navy: '#06101f', navy2: '#0b1a33',
  blue: '#3b86ff', blueSoft: '#6EA9F7', blueDeep: '#1366F0', ice: '#cfe3ff',
  white: '#F4F7FB', dim: 'rgba(244,247,251,0.62)', faint: 'rgba(244,247,251,0.12)',
};
export const F = {
  display: '"Bebas Neue", Impact, sans-serif',
  head: 'Satoshi, Manrope, system-ui, sans-serif',
  body: 'Manrope, Satoshi, system-ui, sans-serif',
  mono: '"Geist Mono", ui-monospace, monospace',
};

export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a: number, b: number, p: number) => a + (b - a) * p;
export const EO = Easing.bezier(0.16, 1, 0.3, 1);     // expo-ish out
export const EIO = Easing.bezier(0.65, 0, 0.35, 1);
export const EI = Easing.bezier(0.7, 0, 0.84, 0);
export const EBack = Easing.bezier(0.34, 1.56, 0.64, 1);
/** progress of t between a and b, eased */
export const io = (t: number, a: number, b: number, e: (x: number) => number = EO) => e(clamp((t - a) / (b - a)));
export const rnd = (seed: string | number) => random(seed);

export const BEATS: number[] = beats as number[];
/** 1 at each music beat, decaying quickly */
export const beatPulse = (t: number, decay = 7) => {
  let last = -10;
  for (const b of BEATS) { if (b <= t) last = b; else break; }
  return Math.exp(-(t - last) * decay);
};

/** decaying camera shake from a list of impact times */
export const shake = (t: number, hits: number[], amp = 14) => {
  let x = 0, y = 0, r = 0;
  for (const h of hits) {
    const d = t - h; if (d < 0 || d > 0.6) continue;
    const k = Math.exp(-d * 9) * amp;
    x += Math.sin(d * 83) * k; y += Math.cos(d * 71) * k * 0.8; r += Math.sin(d * 57) * k * 0.03;
  }
  return { x, y, r };
};

/** scene in/out envelope → transform + blur, mimicking a camera push with motion blur */
export const sceneEnv = (t: number, s: number, e: number, inD = 0.4, outD = 0.32, outScale = 1.18) => {
  const pi = io(t, s, s + inD), po = io(t, e - outD, e, EI);
  return {
    visible: t >= s - 0.01 && t <= e + 0.01,
    opacity: pi * (1 - po),
    scale: lerp(0.86, 1, pi) * lerp(1, outScale, po),
    blur: (1 - pi) * 22 + po * 26,
    pi, po,
  };
};
