import React from 'react';
import { AbsoluteFill, OffthreadVideo, Sequence, Img, staticFile, useCurrentFrame } from 'remotion';
import { C, F, FPS, W, H, clamp, lerp, io, EO, EI, rnd, beatPulse } from './theme';
import captions from './captions.json';

export const useT = () => useCurrentFrame() / FPS;

/* ───────────────────────── Background: deep navy, drifting bokeh, festive light ───────────────────────── */
export const Background: React.FC<{ intensity?: number }> = ({ intensity = 1 }) => {
  const t = useT();
  const pulse = beatPulse(t, 5);
  const bokeh = Array.from({ length: 26 }, (_, i) => {
    const warm = i % 9 === 0; // a few warm fairy-light accents, mostly brand blue/white
    const x = rnd(`bx${i}`) * W, y = rnd(`by${i}`) * H;
    const s = 40 + rnd(`bs${i}`) * 150;
    const drift = Math.sin(t * (0.15 + rnd(`bd${i}`) * 0.25) + i) * 40;
    const tw = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * (0.6 + rnd(`bt${i}`)) + i * 2));
    const col = warm ? '255,200,140' : rnd(`bc${i}`) > 0.45 ? '110,169,247' : '220,235,255';
    return (
      <div key={i} style={{
        position: 'absolute', left: x + drift, top: (y - t * (6 + rnd(`bv${i}`) * 14)) % (H + 300) + (y < 0 ? H : 0),
        width: s, height: s, marginLeft: -s / 2, marginTop: -s / 2, borderRadius: '50%',
        background: `radial-gradient(circle, rgba(${col},${0.22 * tw * intensity}) 0%, rgba(${col},${0.08 * tw * intensity}) 45%, rgba(${col},0) 70%)`,
        filter: `blur(${4 + s / 30}px)`,
      }} />
    );
  });
  return (
    <AbsoluteFill style={{ background: C.bg, overflow: 'hidden' }}>
      <AbsoluteFill style={{
        background: `radial-gradient(120% 70% at 50% 18%, rgba(19,102,240,${0.28 + pulse * 0.06}) 0%, rgba(6,16,31,0.9) 45%, ${C.bg} 75%)`,
      }} />
      <AbsoluteFill style={{
        background: `radial-gradient(90% 40% at ${50 + Math.sin(t * 0.3) * 20}% 100%, rgba(59,134,255,0.22) 0%, rgba(2,5,11,0) 70%)`,
      }} />
      {bokeh}
    </AbsoluteFill>
  );
};

/* ───────────────────────── Snowfall in three depth layers (near layer defocused for depth of field) ───────────────────────── */
export const Snow: React.FC<{ layer: 0 | 1 | 2; opacity?: number; burst?: number }> = ({ layer, opacity = 1, burst = -99 }) => {
  const t = useT();
  const cfg = [
    { n: 70, size: [2, 4], speed: [40, 70], blur: 0.3, op: 0.55 },
    { n: 40, size: [5, 8], speed: [90, 140], blur: 1.2, op: 0.75 },
    { n: 10, size: [14, 26], speed: [170, 240], blur: 6, op: 0.55 },
  ][layer];
  const flakes = Array.from({ length: cfg.n }, (_, i) => {
    const k = `${layer}-${i}`;
    const s = lerp(cfg.size[0], cfg.size[1], rnd(`ss${k}`));
    const v = lerp(cfg.speed[0], cfg.speed[1], rnd(`sv${k}`));
    const x0 = rnd(`sx${k}`) * (W + 100) - 50, y0 = rnd(`sy${k}`) * (H + 100);
    // radial burst on the logo impact
    const bd = t - burst; const b = bd > 0 && bd < 2 ? Math.exp(-bd * 2.2) * 420 * (1 - bd / 2) : 0;
    const ang = rnd(`sa${k}`) * Math.PI * 2;
    const y = ((y0 + t * v) % (H + 100)) - 50 + Math.sin(ang) * b;
    const x = x0 + Math.sin(t * (0.6 + rnd(`sw${k}`)) + i) * (12 + layer * 10) + Math.cos(ang) * b;
    return (
      <div key={i} style={{
        position: 'absolute', left: x, top: y, width: s, height: s, borderRadius: '50%',
        background: 'radial-gradient(circle, rgba(255,255,255,1) 0%, rgba(235,244,255,0.8) 45%, rgba(255,255,255,0) 72%)',
        filter: `blur(${cfg.blur}px)`, opacity: cfg.op * (0.6 + 0.4 * rnd(`so${k}`)),
      }} />
    );
  });
  return <AbsoluteFill style={{ opacity, pointerEvents: 'none' }}>{flakes}</AbsoluteFill>;
};

/* ───────────────────────── Twinkling glow particles ───────────────────────── */
export const Sparkles: React.FC<{ n?: number; area?: [number, number, number, number]; seed?: string; opacity?: number }> = ({ n = 30, area = [0, 0, W, H], seed = 'sp', opacity = 1 }) => {
  const t = useT();
  return (
    <AbsoluteFill style={{ opacity, pointerEvents: 'none' }}>
      {Array.from({ length: n }, (_, i) => {
        const x = area[0] + rnd(`${seed}x${i}`) * area[2], y = area[1] + rnd(`${seed}y${i}`) * area[3] - t * 12 * rnd(`${seed}v${i}`);
        const tw = Math.pow(0.5 + 0.5 * Math.sin(t * (2 + rnd(`${seed}f${i}`) * 3) + i * 1.7), 3);
        const s = 3 + rnd(`${seed}s${i}`) * 5;
        return <div key={i} style={{ position: 'absolute', left: x, top: y, width: s, height: s, borderRadius: '50%', background: '#fff', opacity: tw, boxShadow: `0 0 ${8 + s * 2}px ${2 + s / 2}px rgba(110,169,247,0.9)` }} />;
      })}
    </AbsoluteFill>
  );
};

/* ───────────────────────── Film grain + vignette ───────────────────────── */
export const Grain: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      <AbsoluteFill style={{ background: 'radial-gradient(ellipse 90% 75% at 50% 45%, rgba(0,0,0,0) 55%, rgba(0,0,0,0.55) 100%)' }} />
      <AbsoluteFill style={{
        backgroundImage: `url(${staticFile('img/grain.png')})`, backgroundSize: '512px 512px',
        backgroundPosition: `${(rnd(`g${f}`) * 512) | 0}px ${(rnd(`h${f}`) * 512) | 0}px`, opacity: 0.05, mixBlendMode: 'overlay',
      }} />
    </AbsoluteFill>
  );
};

/* ───────────────────────── Kinetic letters: 3D flip-up with blur, staggered ───────────────────────── */
export const Kinetic: React.FC<{
  text: string; start: number; end?: number; size: number; font?: string; color?: string; weight?: number;
  stagger?: number; dur?: number; tracking?: number; gradient?: string; glow?: string; style?: React.CSSProperties; from?: 'up' | 'down' | 'scale';
}> = ({ text, start, end, size, font = F.display, color = C.white, weight = 400, stagger = 0.028, dur = 0.55, tracking = 0, gradient, glow, style, from = 'up' }) => {
  const t = useT();
  const chars = [...text];
  return (
    <div style={{ display: 'flex', justifyContent: 'center', whiteSpace: 'pre', perspective: 900, fontFamily: font, fontSize: size, fontWeight: weight, letterSpacing: tracking, lineHeight: 1, ...style }}>
      {chars.map((ch, i) => {
        const p = io(t, start + i * stagger, start + i * stagger + dur);
        const o = end !== undefined ? io(t, end + i * stagger * 0.4, end + i * stagger * 0.4 + 0.3, EI) : 0;
        const ty = from === 'up' ? (1 - p) * size * 0.6 : from === 'down' ? -(1 - p) * size * 0.6 : 0;
        const sc = from === 'scale' ? lerp(1.8, 1, p) : 1;
        return (
          <span key={i} style={{
            display: 'inline-block', opacity: p * (1 - o),
            transform: `translateY(${ty - o * size * 0.35}px) rotateX(${(1 - p) * -75}deg) scale(${sc})`,
            filter: `blur(${(1 - p) * 12 + o * 10}px)`,
            color: gradient ? 'transparent' : color,
            backgroundImage: gradient, WebkitBackgroundClip: gradient ? 'text' : undefined, backgroundClip: gradient ? 'text' : undefined,
            textShadow: glow && !gradient ? glow : undefined,
            filterDropShadow: undefined,
          } as React.CSSProperties}>{ch}</span>
        );
      })}
    </div>
  );
};

/* ───────────────────────── Icons ───────────────────────── */
export const LockIcon: React.FC<{ size?: number; open?: number; color?: string }> = ({ size = 40, open = 0, color = C.blueSoft }) => (
  <svg width={size} height={size * 1.2} viewBox="0 0 40 48" style={{ overflow: 'visible' }}>
    <g style={{ transform: `translateY(${-open * 8}px) rotate(${open * -28}deg)`, transformOrigin: '30px 20px' }}>
      <path d="M11 21 V14 a9 9 0 0 1 18 0 V21" fill="none" stroke={color} strokeWidth={4.2} strokeLinecap="round" />
    </g>
    <rect x={5} y={20} width={30} height={24} rx={6} fill={color} />
    <circle cx={20} cy={31} r={3.4} fill={C.navy} /><rect x={18.6} y={32} width={2.8} height={6} rx={1.4} fill={C.navy} />
  </svg>
);
export const IconEnvelope: React.FC<{ size?: number; check?: number }> = ({ size = 120, check = 0 }) => (
  <svg width={size} height={size} viewBox="0 0 120 120" style={{ overflow: 'visible' }}>
    <rect x={10} y={28} width={100} height={70} rx={12} fill="rgba(110,169,247,0.12)" stroke={C.blueSoft} strokeWidth={5} />
    <path d="M14 34 L60 68 L106 34" fill="none" stroke={C.blueSoft} strokeWidth={5} strokeLinejoin="round" />
    <g style={{ transform: `scale(${check})`, transformOrigin: '94px 92px' }}>
      <circle cx={94} cy={92} r={22} fill={C.blueDeep} stroke={C.white} strokeWidth={4} />
      <path d="M84 92 L91 99 L104 85" fill="none" stroke="#fff" strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={40} strokeDashoffset={40 * (1 - clamp(check * 1.4 - 0.4))} />
    </g>
  </svg>
);
export const IconCheck: React.FC<{ size?: number; p?: number }> = ({ size = 80, p = 1 }) => (
  <svg width={size} height={size} viewBox="0 0 80 80">
    <rect x={4} y={4} width={72} height={72} rx={18} fill={p > 0.05 ? C.blueDeep : 'transparent'} stroke={C.blueSoft} strokeWidth={5} style={{ opacity: 0.4 + 0.6 * clamp(p * 3) }} />
    <path d="M22 41 L35 54 L59 28" fill="none" stroke="#fff" strokeWidth={8} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={60} strokeDashoffset={60 * (1 - p)} />
  </svg>
);
export const IconAt: React.FC<{ size?: number }> = ({ size = 80 }) => (
  <svg width={size} height={size} viewBox="0 0 80 80">
    <rect x={4} y={4} width={72} height={72} rx={22} fill="none" stroke={C.blueSoft} strokeWidth={5} />
    <circle cx={40} cy={40} r={15} fill="none" stroke={C.white} strokeWidth={5} />
    <circle cx={58} cy={22} r={4} fill={C.white} />
  </svg>
);
export const IconHeart: React.FC<{ size?: number; fill?: number }> = ({ size = 80, fill = 1 }) => (
  <svg width={size} height={size} viewBox="0 0 80 80" style={{ overflow: 'visible' }}>
    <path d="M40 68 C14 50 6 36 12 24 C18 12 34 12 40 26 C46 12 62 12 68 24 C74 36 66 50 40 68 Z" fill={`rgba(59,134,255,${fill})`} stroke={C.white} strokeWidth={5} strokeLinejoin="round" />
  </svg>
);
export const IconFollow: React.FC<{ size?: number }> = ({ size = 80 }) => (
  <svg width={size} height={size} viewBox="0 0 80 80">
    <circle cx={32} cy={26} r={13} fill="none" stroke={C.white} strokeWidth={5} />
    <path d="M8 66 C8 50 18 44 32 44 C46 44 56 50 56 66" fill="none" stroke={C.white} strokeWidth={5} strokeLinecap="round" />
    <path d="M64 22 V46 M52 34 H76" stroke={C.blueSoft} strokeWidth={6} strokeLinecap="round" />
  </svg>
);

/* ───────────────────────── Mystery gift box with glowing "?" (never opened) ───────────────────────── */
export const MysteryBox: React.FC<{ size?: number; lit?: number; bob?: number; seed?: number }> = ({ size = 160, lit = 1, bob = 0, seed = 0 }) => {
  const t = useT();
  const fl = Math.sin(t * 2.4 + seed) * 6;
  const q = 0.55 + 0.45 * lit;
  return (
    <div style={{ position: 'relative', width: size, height: size * 1.25 }}>
      <div style={{ position: 'absolute', left: '50%', top: size * 0.02 + fl - bob, transform: 'translateX(-50%)', fontFamily: F.display, fontSize: size * 0.46, color: '#fff', opacity: q,
        textShadow: `0 0 ${10 + 30 * lit}px rgba(110,169,247,${0.6 + 0.4 * lit}), 0 0 ${40 + 60 * lit}px rgba(59,134,255,${0.5 * lit})` }}>?</div>
      <svg width={size} height={size} viewBox="0 0 100 100" style={{ position: 'absolute', bottom: 0, left: 0, overflow: 'visible', filter: `drop-shadow(0 0 ${6 + 26 * lit}px rgba(59,134,255,${0.35 + 0.5 * lit}))` }}>
        <defs>
          <linearGradient id={`bf${seed}`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#123a7a" /><stop offset="1" stopColor="#061633" /></linearGradient>
          <linearGradient id={`bl${seed}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#2a66d9" /><stop offset="1" stopColor="#0f3478" /></linearGradient>
        </defs>
        <rect x={12} y={44} width={76} height={52} rx={5} fill={`url(#bf${seed})`} stroke="rgba(160,200,255,0.55)" strokeWidth={1.2} />
        <g style={{ transform: `translateY(${-bob * 0.25}px) rotate(${Math.sin(t * 3 + seed) * bob * 0.08}deg)`, transformOrigin: '50px 40px' }}>
          <rect x={7} y={32} width={86} height={16} rx={4} fill={`url(#bl${seed})`} stroke="rgba(180,215,255,0.7)" strokeWidth={1.2} />
          <path d="M50 32 C40 16 26 20 34 30 C38 33 46 32 50 32 C54 32 62 33 66 30 C74 20 60 16 50 32 Z" fill="#e8f1ff" stroke="#9cc4ff" strokeWidth={1} />
          <rect x={45} y={32} width={10} height={16} fill="#e8f1ff" />
        </g>
        <rect x={45} y={48} width={10} height={48} fill="#e8f1ff" opacity={0.95} />
        <rect x={12} y={44} width={76} height={8} fill="rgba(255,255,255,0.08)" />
      </svg>
    </div>
  );
};

/* ───────────────────────── Advent calendar door (locked; opening only spills light, never a prize) ───────────────────────── */
export const AdventDoor: React.FC<{ n: number; w?: number; glow?: number; unlock?: number; ajar?: number; label?: string }> = ({ n, w = 170, glow = 0, unlock = 0, ajar = 0, label }) => {
  const h = w * 1.42;
  return (
    <div style={{ position: 'relative', width: w, height: h, perspective: 900 }}>
      {/* light behind the door (only light + "?") */}
      <div style={{ position: 'absolute', inset: 0, borderRadius: w * 0.11, background: 'radial-gradient(circle at 50% 45%, #ffffff 0%, #bcd7ff 25%, #3b86ff 55%, #071a3a 100%)', opacity: ajar, boxShadow: `0 0 ${80 * ajar}px ${20 * ajar}px rgba(110,169,247,0.7)` }}>
        <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: F.display, fontSize: w * 0.55, color: '#0a2350', opacity: 0.85 }}>?</div>
      </div>
      <div style={{
        position: 'absolute', inset: 0, borderRadius: w * 0.11, overflow: 'hidden',
        background: `repeating-linear-gradient(135deg, #0b1830 0 10px, #0d1d3a 10px 20px)`,
        border: `1.5px solid rgba(110,169,247,${0.3 + 0.6 * glow})`,
        boxShadow: `0 0 ${50 * glow}px ${6 * glow}px rgba(59,134,255,${0.55 * glow}), inset 0 0 ${30 * glow}px rgba(110,169,247,${0.3 * glow}), 0 30px 60px rgba(0,0,0,0.6)`,
        transform: `rotateY(${-ajar * 62}deg)`, transformOrigin: 'left center',
        display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: w * 0.03,
      }}>
        <div style={{ fontFamily: F.mono, fontSize: w * 0.075, letterSpacing: w * 0.02, color: C.blueSoft }}>{label ?? 'DOOR'}</div>
        <div style={{ fontFamily: F.head, fontWeight: 700, fontSize: w * 0.5, color: C.white, lineHeight: 1 }}>{n}</div>
        <div style={{ fontFamily: F.body, fontSize: w * 0.075, color: C.dim }}>DEC</div>
        <div style={{ marginTop: w * 0.05 }}><LockIcon size={w * 0.2} open={unlock} color={unlock > 0.5 ? C.white : C.blueSoft} /></div>
        <div style={{ position: 'absolute', right: w * 0.07, top: '40%', width: 4, height: w * 0.2, borderRadius: 2, background: C.blueDeep }} />
      </div>
    </div>
  );
};

/* ───────────────────────── Real screen-recording clip, played in timed segments ───────────────────────── */
export type Seg = { at: number; from: number; to: number; rate?: number };
export const Clip: React.FC<{ src: string; segs: Seg[]; style?: React.CSSProperties }> = ({ src, segs, style }) => (
  <>
    {segs.map((s, i) => {
      const rate = s.rate ?? 1;
      const dur = Math.round(((s.to - s.from) / rate) * FPS);
      return (
        <Sequence key={i} from={Math.round(s.at * FPS)} durationInFrames={dur} layout="none">
          <OffthreadVideo src={staticFile(src)} trimBefore={Math.round(s.from * FPS)} playbackRate={rate} muted
            style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', ...style }} />
        </Sequence>
      );
    })}
  </>
);

/* ───────────────────────── Floating desktop browser window (device frame around the real site) ───────────────────────── */
export const BrowserWindow: React.FC<{ width?: number; url: string; children: React.ReactNode; reflect?: boolean; glow?: number }> = ({ width = 940, url, children, reflect = true, glow = 0.5 }) => {
  const contentH = width / 1.6, bar = Math.round(width * 0.05);
  return (
    <div style={{
      width, height: contentH + bar, borderRadius: width * 0.02, overflow: 'hidden', background: '#0c111b',
      border: '1px solid rgba(255,255,255,0.14)',
      boxShadow: `0 50px 120px rgba(0,0,0,0.75), 0 0 ${120 * glow}px rgba(59,134,255,${0.35 * glow}), inset 0 1px 0 rgba(255,255,255,0.12)`,
      WebkitBoxReflect: reflect ? 'below 18px linear-gradient(transparent 62%, rgba(255,255,255,0.22))' : undefined,
    } as React.CSSProperties}>
      <div style={{ height: bar, display: 'flex', alignItems: 'center', gap: bar * 0.22, padding: `0 ${bar * 0.4}px`, background: 'linear-gradient(#1a2030,#121826)', borderBottom: '1px solid rgba(255,255,255,0.08)' }}>
        {['#ff5f57', '#febc2e', '#28c840'].map(c => <div key={c} style={{ width: bar * 0.26, height: bar * 0.26, borderRadius: '50%', background: c }} />)}
        <div style={{ flex: 1, display: 'flex', justifyContent: 'center' }}>
          <div style={{ width: '56%', height: bar * 0.62, borderRadius: bar * 0.31, background: 'rgba(255,255,255,0.07)', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, fontFamily: F.body, fontSize: bar * 0.34, color: 'rgba(244,247,251,0.85)' }}>
            <svg width={bar * 0.3} height={bar * 0.36} viewBox="0 0 40 48"><path d="M11 21 V14 a9 9 0 0 1 18 0 V21" fill="none" stroke="#9fb3cc" strokeWidth={5} /><rect x={5} y={20} width={30} height={24} rx={6} fill="#9fb3cc" /></svg>
            {url}
          </div>
        </div>
        <div style={{ width: bar * 1.4 }} />
      </div>
      <div style={{ position: 'relative', width, height: contentH, overflow: 'hidden', background: '#05080f' }}>{children}</div>
    </div>
  );
};

/* ───────────────────────── iPhone mockup around the real mobile recording ───────────────────────── */
export const IPhone: React.FC<{ width?: number; children: React.ReactNode; reflect?: boolean }> = ({ width = 440, children, reflect = true }) => {
  const bez = width * 0.032, sw = width - bez * 2, statusH = sw * (47 / 390), sh = sw * (844 / 390) + statusH;
  const t = useT();
  return (
    <div style={{
      position: 'relative', width, height: sh + bez * 2, borderRadius: width * 0.155, padding: bez,
      background: 'linear-gradient(135deg,#3a4252 0%,#11151d 35%,#2a313d 60%,#0b0e14 100%)',
      boxShadow: '0 60px 120px rgba(0,0,0,0.8), 0 0 0 2px rgba(255,255,255,0.08), inset 0 0 0 2px rgba(255,255,255,0.12), 0 0 90px rgba(59,134,255,0.25)',
      WebkitBoxReflect: reflect ? 'below 16px linear-gradient(transparent 70%, rgba(255,255,255,0.18))' : undefined,
    } as React.CSSProperties}>
      {[[0.22, 0.07], [0.3, 0.11], [0.43, 0.11]].map(([y, h], i) => <div key={i} style={{ position: 'absolute', left: -4, top: (sh + bez * 2) * y, width: 5, height: (sh + bez * 2) * h, borderRadius: 3, background: '#2b323e' }} />)}
      <div style={{ position: 'absolute', right: -4, top: (sh + bez * 2) * 0.3, width: 5, height: (sh + bez * 2) * 0.15, borderRadius: 3, background: '#2b323e' }} />
      <div style={{ position: 'relative', width: sw, height: sh, borderRadius: width * 0.125, overflow: 'hidden', background: '#000' }}>
        <div style={{ position: 'absolute', left: 0, right: 0, top: 0, height: statusH, background: '#05070c', display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: `0 ${sw * 0.085}px`, fontFamily: F.head, fontWeight: 700, fontSize: sw * 0.042, color: '#fff', zIndex: 2 }}>
          <span>9:41</span>
          <span style={{ display: 'flex', gap: sw * 0.012, alignItems: 'center' }}>
            {[0.35, 0.55, 0.75, 1].map((h, i) => <span key={i} style={{ width: sw * 0.009, height: sw * 0.03 * h, background: '#fff', borderRadius: 1, display: 'inline-block' }} />)}
            <span style={{ width: sw * 0.065, height: sw * 0.03, border: '1.5px solid #fff', borderRadius: 4, marginLeft: sw * 0.02, padding: 1.5, display: 'inline-block' }}><span style={{ display: 'block', width: '78%', height: '100%', background: '#fff', borderRadius: 2 }} /></span>
          </span>
        </div>
        <div style={{ position: 'absolute', left: '50%', top: sw * 0.026, transform: 'translateX(-50%)', width: sw * 0.3, height: sw * 0.085, borderRadius: sw * 0.05, background: '#000', zIndex: 3 }} />
        <div style={{ position: 'absolute', left: 0, right: 0, top: statusH, bottom: 0, overflow: 'hidden' }}>{children}</div>
        {/* glass reflection sweep */}
        <div style={{ position: 'absolute', inset: 0, zIndex: 4, pointerEvents: 'none', background: `linear-gradient(115deg, rgba(255,255,255,0) ${30 + Math.sin(t * 0.4) * 8}%, rgba(255,255,255,0.07) ${40 + Math.sin(t * 0.4) * 8}%, rgba(255,255,255,0) ${52 + Math.sin(t * 0.4) * 8}%)` }} />
      </div>
    </div>
  );
};

/* ───────────────────────── Step label chip ───────────────────────── */
export const StepChip: React.FC<{ n: number; label: string; start: number; end: number; top?: number }> = ({ n, label, start, end, top = 250 }) => {
  const t = useT();
  const p = io(t, start, start + 0.5), o = io(t, end - 0.3, end, EI);
  if (t < start - 0.05 || t > end + 0.05) return null;
  return (
    <div style={{ position: 'absolute', top, left: 0, right: 0, display: 'flex', justifyContent: 'center', opacity: p * (1 - o), transform: `translateY(${(1 - p) * -30 + o * -20}px)`, filter: `blur(${(1 - p) * 8 + o * 8}px)` }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 18, padding: '12px 30px 12px 12px', borderRadius: 999, background: 'rgba(8,20,42,0.78)', border: '1px solid rgba(110,169,247,0.45)', boxShadow: '0 0 40px rgba(59,134,255,0.35)' }}>
        <div style={{ width: 58, height: 58, borderRadius: 29, background: C.blueDeep, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: F.display, fontSize: 40, color: '#fff', paddingTop: 4 }}>{n}</div>
        <div style={{ fontFamily: F.head, fontWeight: 700, fontSize: 36, color: C.white, letterSpacing: 0.5 }}>{label}</div>
      </div>
    </div>
  );
};

/* ───────────────────────── Animated word-by-word captions ───────────────────────── */
type Word = { w: string; s: number; e: number };
type Group = { s: number; e: number; hold: number; words: Word[] };
export const Captions: React.FC<{ hideAfter?: number; top?: number }> = ({ hideAfter = 999, top = 1418 }) => {
  const t = useT();
  if (t > hideAfter) return null;
  const g = (captions as Group[]).find(x => t >= x.s - 0.08 && t < x.hold);
  if (!g) return null;
  const p = io(t, g.s - 0.08, g.s + 0.18), o = io(t, g.hold - 0.12, g.hold, EI);
  return (
    <div style={{ position: 'absolute', left: 90, right: 130, top, display: 'flex', justifyContent: 'center', opacity: p * (1 - o), transform: `translateY(${(1 - p) * 18}px) scale(${lerp(0.96, 1, p)})` }}>
      <div style={{ padding: '14px 30px 18px', borderRadius: 26, background: 'rgba(2,6,14,0.62)', border: '1px solid rgba(255,255,255,0.08)', boxShadow: '0 10px 40px rgba(0,0,0,0.45)', textAlign: 'center', maxWidth: 860 }}>
        {g.words.map((w, i) => {
          const active = t >= w.s - 0.03 && t < w.e + 0.06;
          const said = t >= w.s - 0.03;
          const pop = io(t, w.s - 0.03, w.s + 0.16);
          return (
            <span key={i} style={{
              display: 'inline-block', margin: '0 9px', fontFamily: F.head, fontWeight: 700, fontSize: 54, lineHeight: 1.18,
              color: active ? '#9cc6ff' : said ? C.white : 'rgba(244,247,251,0.38)',
              textShadow: active ? '0 0 22px rgba(59,134,255,0.9)' : '0 2px 10px rgba(0,0,0,0.6)',
              transform: `scale(${said ? lerp(1.12, 1, pop) : 1}) translateY(${said ? (1 - pop) * -4 : 0}px)`,
            }}>{w.w}</span>
          );
        })}
      </div>
    </div>
  );
};

/* ───────────────────────── Light flash / leak used on cuts ───────────────────────── */
export const Flash: React.FC<{ at: number; dur?: number; strength?: number; color?: string }> = ({ at, dur = 0.5, strength = 0.8, color = '170,205,255' }) => {
  const t = useT();
  const d = t - at; if (d < -0.08 || d > dur) return null;
  const a = d < 0 ? (d + 0.08) / 0.08 : Math.exp(-d * 6 / dur);
  return <AbsoluteFill style={{ pointerEvents: 'none', background: `radial-gradient(circle at 50% 45%, rgba(${color},${strength * a}) 0%, rgba(${color},${strength * a * 0.4}) 40%, rgba(${color},0) 80%)`, mixBlendMode: 'screen' }} />;
};

export const Logo: React.FC<{ size: number; style?: React.CSSProperties }> = ({ size, style }) => (
  <Img src={staticFile('img/logo_camera.png')} style={{ width: size, height: size, objectFit: 'contain', ...style }} />
);
