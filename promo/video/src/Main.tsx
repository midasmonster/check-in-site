import React, { useEffect, useState } from 'react';
import { AbsoluteFill, Audio, staticFile, continueRender, delayRender } from 'remotion';
import { C, F, W, H, clamp, lerp, io, EO, EI, EIO, EBack, beatPulse, shake, sceneEnv } from './theme';
import {
  useT, Background, Snow, Sparkles, Grain, Kinetic, MysteryBox, AdventDoor, Clip, BrowserWindow, IPhone,
  StepChip, Captions, Flash, Logo, LockIcon, IconEnvelope, IconCheck, IconAt, IconHeart, IconFollow,
} from './components';

/* All times are seconds on the master timeline. VO starts at 0.9s (see captions.json for word timings). */
export const T = {
  intro: [0, 4.75], promo: [4.75, 10.5], dates: [10.5, 17.65], howto: [17.65, 19.3],
  step1: [19.3, 25.35], step2: [25.35, 29.5], step3: [29.5, 35.1], step4: [35.1, 44.7],
  simple: [44.7, 49.85], five: [49.85, 55.3], showcase: [55.3, 61.95], finale: [61.95, 68.0],
} as const;
const IMPACTS = [2.18, 5.08, 6.28, 7.58, 10.64, 17.8, 44.8, 49.96, 51.2, 52.66, 55.38, 62.0];

const FONT_CSS = ['bebas-neue-400:Bebas Neue:400', 'satoshi-400:Satoshi:400', 'satoshi-500:Satoshi:500', 'satoshi-700:Satoshi:700', 'geist-mono-400:Geist Mono:400', 'geist-mono-500:Geist Mono:500']
  .map(s => { const [f, fam, w] = s.split(':'); return `@font-face{font-family:'${fam}';src:url(${staticFile(`fonts/${f}.woff2`)}) format('woff2');font-weight:${w};font-display:block;}`; })
  .join('') + `@font-face{font-family:'Manrope';src:url(${staticFile('fonts/manrope-latin-var.woff2')}) format('woff2');font-weight:200 800;font-display:block;}`;

const useFonts = () => {
  const [h] = useState(() => delayRender('fonts'));
  useEffect(() => {
    const fams = ['400 20px "Bebas Neue"', '700 20px Satoshi', '500 20px Satoshi', '400 20px Satoshi', '400 20px "Geist Mono"', '500 20px "Geist Mono"', '600 20px Manrope'];
    Promise.all(fams.map(f => (document as any).fonts.load(f))).then(() => continueRender(h)).catch(() => continueRender(h));
  }, [h]);
};

/* Scene wrapper: camera push in/out with motion-blur-like defocus */
const Scene: React.FC<{ s: number; e: number; children: React.ReactNode; outScale?: number; inD?: number; outD?: number }> = ({ s, e, children, outScale, inD, outD }) => {
  const t = useT();
  const env = sceneEnv(t, s, e, inD, outD, outScale);
  if (!env.visible) return null;
  return <AbsoluteFill style={{ opacity: env.opacity, transform: `scale(${env.scale})`, filter: env.blur > 0.3 ? `blur(${env.blur}px)` : undefined }}>{children}</AbsoluteFill>;
};

const Center: React.FC<{ y: number; children: React.ReactNode; style?: React.CSSProperties }> = ({ y, children, style }) => (
  <div style={{ position: 'absolute', left: 0, right: 0, top: y, display: 'flex', flexDirection: 'column', alignItems: 'center', ...style }}>{children}</div>
);

const BLUE_GRAD = 'linear-gradient(180deg, #ffffff 0%, #cfe3ff 35%, #6EA9F7 70%, #2f74e8 100%)';
const CHROME_GRAD = 'linear-gradient(180deg, #ffffff 10%, #dbe9ff 45%, #8db9f5 55%, #ffffff 90%)';

/* ═════════ 1. Intro — particles converge, logo slams in, wordmark builds ═════════ */
const Intro: React.FC = () => {
  const t = useT();
  const [s, e] = T.intro;
  const hit = 2.18;
  const conv = io(t, 0, hit, EI);
  const logoP = io(t, hit, hit + 0.7, EBack);
  const ring = t - hit;
  return (
    <Scene s={s} e={e} outScale={1.6} inD={0.01}>
      {/* converging light particles */}
      {t < hit + 0.1 && Array.from({ length: 60 }, (_, i) => {
        const a = (i / 60) * Math.PI * 2 + t * 1.6, r0 = 700 + (i % 7) * 90;
        const r = r0 * (1 - conv) + 6;
        return <div key={i} style={{ position: 'absolute', left: W / 2 + Math.cos(a) * r, top: 760 + Math.sin(a) * r * 0.9, width: 5, height: 5, borderRadius: 3, background: '#fff', opacity: 0.2 + 0.8 * conv, boxShadow: '0 0 14px 4px rgba(110,169,247,0.9)', filter: `blur(${(1 - conv) * 1.5}px)` }} />;
      })}
      <div style={{ position: 'absolute', left: W / 2 - 150, top: 610, width: 300, height: 300, borderRadius: '50%', background: 'radial-gradient(circle, rgba(170,205,255,0.9), rgba(59,134,255,0.3) 40%, rgba(0,0,0,0) 70%)', opacity: conv * (1 - logoP) * 1.2, transform: `scale(${0.3 + conv})` }} />
      {/* shockwave ring */}
      {ring > 0 && ring < 1.2 && (() => { const r = 40 + ring * 900; return <div style={{ position: 'absolute', left: W / 2 - r, top: 760 - r, width: r * 2, height: r * 2, borderRadius: '50%', border: `${lerp(10, 1, ring / 1.2)}px solid rgba(170,205,255,${0.75 * (1 - ring / 1.2)})`, boxShadow: `0 0 40px rgba(110,169,247,${0.5 * (1 - ring / 1.2)})` }} />; })()}
      {/* light rays behind logo */}
      <div style={{ position: 'absolute', left: W / 2 - 600, top: 160, width: 1200, height: 1200, opacity: logoP * 0.55, transform: `rotate(${t * 8}deg)`, background: 'repeating-conic-gradient(from 0deg, rgba(110,169,247,0.18) 0deg 4deg, rgba(0,0,0,0) 4deg 18deg)', maskImage: 'radial-gradient(circle, #000 0%, transparent 60%)', WebkitMaskImage: 'radial-gradient(circle, #000 0%, transparent 60%)' } as React.CSSProperties} />
      <Center y={480}>
        <div style={{ opacity: clamp(logoP * 1.5), transform: `scale(${lerp(2.2, 1, logoP)})`, filter: `blur(${(1 - clamp(logoP * 1.3)) * 18}px) drop-shadow(0 0 40px rgba(59,134,255,0.65))` }}>
          <Logo size={500} />
        </div>
      </Center>
      <Center y={1035}>
        <Kinetic text="SHOT BY MASON" start={2.35} size={168} tracking={10} gradient={CHROME_GRAD} stagger={0.045} />
      </Center>
      <Center y={1225}>
        <div style={{ opacity: io(t, 3.0, 3.6), transform: `translateY(${(1 - io(t, 3.0, 3.6)) * 20}px)`, fontFamily: F.mono, fontSize: 34, letterSpacing: lerp(30, 12, io(t, 3.0, 4.2)), color: C.blueSoft }}>CHRISTMAS UNLOCKED · 2026</div>
      </Center>
      {/* light sweep across the wordmark */}
      <div style={{ position: 'absolute', top: 1010, height: 220, width: 160, left: lerp(-200, W + 200, io(t, 3.1, 4.0, EIO)), background: 'linear-gradient(90deg, rgba(255,255,255,0), rgba(255,255,255,0.35), rgba(255,255,255,0))', transform: 'skewX(-20deg)', mixBlendMode: 'overlay' }} />
    </Scene>
  );
};

/* ═════════ 2. Promo typography — FIVE DAYS / FIVE MYSTERY GIVEAWAYS / OVER R500 ═════════ */
const Promo: React.FC = () => {
  const t = useT();
  const [s, e] = T.promo;
  const a = 5.08, b = 6.28, c = 7.58;
  const up1 = io(t, b - 0.1, b + 0.35);          // FIVE DAYS moves up
  const out12 = io(t, c - 0.2, c + 0.1, EI);     // first two leave for R500
  const slam = (x: number) => io(t, x, x + 0.45, EBack);
  return (
    <Scene s={s} e={e}>
      <div style={{ position: 'absolute', inset: 0, opacity: 1 - out12, transform: `scale(${1 + out12 * 0.3})`, filter: out12 > 0 ? `blur(${out12 * 20}px)` : undefined }}>
        <Center y={lerp(560, 360, up1)}>
          <div style={{ transform: `scale(${lerp(1.7, 1, slam(a)) * lerp(1, 0.62, up1)})`, opacity: clamp(slam(a) * 2), filter: `blur(${(1 - slam(a)) * 14}px)`, display: 'flex', gap: 40, fontFamily: F.display, fontSize: 280, lineHeight: 1 }}>
            <span style={{ color: C.white, textShadow: '0 0 40px rgba(59,134,255,0.5)' }}>FIVE</span>
            <span style={{ backgroundImage: BLUE_GRAD, WebkitBackgroundClip: 'text', color: 'transparent' } as React.CSSProperties}>DAYS.</span>
          </div>
        </Center>
        <Center y={610}>
          <Kinetic text="FIVE MYSTERY" start={b} size={150} stagger={0.03} tracking={4} />
          <Kinetic text="GIVEAWAYS." start={b + 0.12} size={150} stagger={0.03} tracking={4} gradient={BLUE_GRAD} />
        </Center>
        <Center y={1000}>
          <div style={{ display: 'flex', gap: 22 }}>
            {[0, 1, 2, 3, 4].map(i => {
              const p = io(t, b + 0.25 + i * 0.1, b + 0.75 + i * 0.1, EBack);
              return <div key={i} style={{ opacity: clamp(p * 2), transform: `translateY(${(1 - p) * 80}px) scale(${p})` }}><MysteryBox size={150} lit={0.4 + 0.6 * beatPulse(t - i * 0.1, 6)} bob={beatPulse(t, 8) * 10} seed={i} /></div>;
            })}
          </div>
        </Center>
      </div>
      {/* OVER R500 IN PRIZES */}
      <Center y={520}>
        <div style={{ opacity: io(t, c - 0.05, c + 0.3), fontFamily: F.mono, fontSize: 52, letterSpacing: lerp(40, 22, io(t, c, c + 1)), color: C.blueSoft }}>OVER</div>
        <div style={{ position: 'relative', marginTop: 10, transform: `scale(${lerp(2.4, 1, slam(c))})`, opacity: clamp(slam(c) * 2), filter: `blur(${(1 - slam(c)) * 18}px)` }}>
          <div style={{ fontFamily: F.display, fontSize: 420, lineHeight: 0.9, backgroundImage: CHROME_GRAD, backgroundSize: '100% 200%', backgroundPosition: `0 ${lerp(100, 0, io(t, c + 0.2, c + 1.6))}%`, WebkitBackgroundClip: 'text', color: 'transparent', filter: 'drop-shadow(0 0 50px rgba(59,134,255,0.6))' } as React.CSSProperties}>R500</div>
          <div style={{ position: 'absolute', right: -70, top: 20, fontFamily: F.display, fontSize: 200, color: C.blueSoft, textShadow: '0 0 30px rgba(59,134,255,0.8)', opacity: io(t, c + 0.3, c + 0.6) }}>+</div>
        </div>
        <Kinetic text="IN PRIZES" start={c + 0.35} size={130} tracking={14} stagger={0.04} />
        <div style={{ marginTop: 40, opacity: io(t, c + 0.9, c + 1.4), fontFamily: F.head, fontWeight: 500, fontSize: 38, color: C.dim, letterSpacing: 2 }}>Every prize stays a mystery until its day</div>
      </Center>
      {t > c && t < c + 1.5 && <Sparkles n={40} area={[140, 520, 800, 620]} seed="r5" opacity={1 - io(t, c + 1, c + 1.5)} />}
    </Scene>
  );
};

/* ═════════ 3. Dates + locked advent doors ═════════ */
const Dates: React.FC = () => {
  const t = useT();
  const [s, e] = T.dates;
  const a = 10.64, b = 13.74;
  const shrink = io(t, b - 0.35, b + 0.25, EIO);
  const flip = (target: string, st: number) => [...target].map((ch, i) => {
    const p = io(t, st + i * 0.07, st + i * 0.07 + 0.45);
    const digits = '0123456789';
    const shown = p < 1 && digits.includes(ch) ? digits[Math.floor((p * 23 + i * 3) % 10)] : ch;
    return (
      <div key={i} style={{ position: 'relative', width: ch === '–' ? 90 : 150, height: 220, margin: '0 6px', borderRadius: 18, background: ch === '–' ? 'transparent' : 'linear-gradient(#18202e 49.5%, #0b0f17 50.5%)', boxShadow: ch === '–' ? undefined : '0 20px 40px rgba(0,0,0,0.6), inset 0 1px 0 rgba(255,255,255,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: F.display, fontSize: 210, color: C.white, opacity: clamp(p * 3), transform: `rotateX(${(1 - p) * 90}deg)` }}>
        <span style={{ paddingTop: 18 }}>{shown}</span>
        {ch !== '–' && <div style={{ position: 'absolute', left: 0, right: 0, top: '50%', height: 3, background: 'rgba(0,0,0,0.65)' }} />}
      </div>
    );
  });
  return (
    <Scene s={s} e={e}>
      <div style={{ position: 'absolute', left: 0, right: 0, top: lerp(470, 250, shrink), transform: `scale(${lerp(1, 0.55, shrink)})`, transformOrigin: '50% 0%' }}>
        <div style={{ display: 'flex', justifyContent: 'center', perspective: 800 }}>{flip('21–25', a)}</div>
        <div style={{ marginTop: 34 }}><Kinetic text="DECEMBER 2026" start={a + 0.45} size={120} tracking={18} gradient={BLUE_GRAD} /></div>
      </div>
      {/* advent doors row */}
      <Center y={830}>
        <Kinetic text="A NEW REWARD" start={b} size={110} tracking={6} />
        <Kinetic text="EVERY DAY." start={b + 0.15} size={110} tracking={6} gradient={BLUE_GRAD} />
      </Center>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 1100, display: 'flex', justifyContent: 'center', gap: 18, perspective: 1600 }}>
        {[21, 22, 23, 24, 25].map((n, i) => {
          const p = io(t, b - 0.25 + i * 0.09, b + 0.45 + i * 0.09, EBack);
          const seq = (t - (b + 1) - i * 0.5);
          const glow = seq > 0 ? Math.exp(-((seq % 2.5)) * 2.5) : 0;
          return <div key={n} style={{ opacity: clamp(p * 2), transform: `translateY(${(1 - p) * 220}px) rotateY(${(2 - i) * 9}deg) translateZ(${-Math.abs(2 - i) * 30}px)` }}><AdventDoor n={n} w={176} glow={0.25 + 0.75 * glow} /></div>;
        })}
      </div>
      <Sparkles n={24} area={[60, 1050, 960, 320]} seed="dd" opacity={io(t, b, b + 1)} />
    </Scene>
  );
};

/* ═════════ 4. HOW TO ENTER ═════════ */
const HowTo: React.FC = () => {
  const t = useT();
  const [s, e] = T.howto;
  return (
    <Scene s={s} e={e} outScale={1.4} inD={0.25}>
      <Center y={560}>
        <div style={{ fontFamily: F.mono, fontSize: 36, letterSpacing: 14, color: C.blueSoft, opacity: io(t, 17.75, 18.1) }}>SHOTBYMASON.COM</div>
        <div style={{ height: 20 }} />
        <Kinetic text="HOW TO" start={17.78} size={250} from="scale" stagger={0.04} glow="0 0 40px rgba(59,134,255,0.6)" />
        <Kinetic text="ENTER" start={17.95} size={300} from="scale" stagger={0.05} gradient={BLUE_GRAD} />
        <div style={{ display: 'flex', gap: 26, marginTop: 50 }}>
          {[1, 2, 3, 4].map(i => { const p = io(t, 18.25 + i * 0.1, 18.6 + i * 0.1, EBack); return <div key={i} style={{ width: 84, height: 84, borderRadius: 42, border: '2px solid rgba(110,169,247,0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: F.display, fontSize: 54, color: C.white, paddingTop: 6, transform: `scale(${p})`, background: 'rgba(19,102,240,0.2)', boxShadow: '0 0 30px rgba(59,134,255,0.4)' }}>{i}</div>; })}
        </div>
      </Center>
      <div style={{ position: 'absolute', top: 0, bottom: 0, width: 260, left: lerp(-300, W + 300, io(t, 17.7, 18.5, EIO)), background: 'linear-gradient(90deg, rgba(110,169,247,0), rgba(170,205,255,0.35), rgba(110,169,247,0))', transform: 'skewX(-18deg)', mixBlendMode: 'screen' }} />
    </Scene>
  );
};

/* ═════════ Devices — desktop browser and iPhone, shared across steps ═════════ */
// Real recordings (see /capture). Desktop clip: click on "Enter for free" at 20.75s, giveaway page loaded 21.2s, doors 29.1–37.9s.
const DESK = 'clips/desktop_home_to_christmas.mp4', MSIGN = 'clips/mobile_signup.mp4', MXMAS = 'clips/mobile_christmas.mp4';

const Devices: React.FC = () => {
  const t = useT();
  const float = Math.sin(t * 0.9) * 8;

  /* ---- desktop: step 1 (19.3–25.35), step 4 (35.1–44.7), showcase (55.3–61.95) ---- */
  const d1in = io(t, 19.3, 19.85), d1out = io(t, 25.0, 25.55, EIO);
  const d4in = io(t, 35.0, 35.6), d4back = io(t, 38.2, 38.9, EIO), d4out = io(t, 44.4, 44.8, EI);
  const dSin = io(t, 55.3, 55.95), dSout = io(t, 61.6, 62.0, EI);
  let desk: React.ReactNode = null;
  if (t >= 19.3 && t < 25.6) {
    // step 1: push-in on the "Enter for free" click (clip 20.75s → 22.2s on the timeline)
    const zoom = io(t, 21.2, 22.0, EIO) * (1 - io(t, 22.5, 23.2, EIO));
    desk = { o: d1in * (1 - d1out), sc: lerp(0.8, 1, d1in) * lerp(1, 0.42, d1out) * (1 + zoom * 0.0), x: lerp(0, 160, d1out), y: lerp(0, 120, d1out), ry: lerp(-16, -8, io(t, 19.3, 25)) + d1out * 30, rx: 6, blur: (1 - d1in) * 14 + d1out * 16, zoom, zx: '22%', zy: '60%',
      url: t < 22.6 ? 'shotbymason.com' : 'shotbymason.com/christmas',
      segs: [{ at: 19.3, from: 0.4, to: 2.1 }, { at: 21.0, from: 19.55, to: 24.25 }] } as any;
  } else if (t >= 35.0 && t < 44.8) {
    desk = { o: d4in * (1 - d4out) * lerp(1, 0.5, d4back), sc: lerp(0.85, 1, d4in) * lerp(1, 0.72, d4back), x: 0, y: lerp(0, -300, d4back), ry: lerp(12, 4, io(t, 35, 38)), rx: lerp(5, 14, d4back), blur: (1 - d4in) * 14 + d4back * 7 + d4out * 10, zoom: 0, zx: '50%', zy: '50%',
      url: 'shotbymason.com/christmas', segs: [{ at: 35.0, from: 28.9, to: 37.9, rate: 0.93 }] } as any;
  } else if (t >= 55.3 && t < 62.0) {
    desk = { o: dSin * (1 - dSout), sc: lerp(0.8, 0.9, dSin) * lerp(1, 1.3, dSout), x: lerp(-80, -70, dSin), y: -120, ry: 18 + Math.sin(t * 0.5) * 2, rx: 6, blur: (1 - dSin) * 14 + dSout * 18 + 1.5, zoom: 0, zx: '50%', zy: '50%',
      url: 'shotbymason.com/christmas', segs: [{ at: 55.3, from: 21.3, to: 27.95 }] } as any;
  }

  /* ---- iPhone: step 2 (25.35–29.5), step 3 (29.5–35.1), showcase ---- */
  const p2in = io(t, 25.3, 25.95, EBack), p3out = io(t, 34.8, 35.25, EI);
  const pSin = io(t, 55.6, 56.3, EBack), pSout = io(t, 61.6, 62.0, EI);
  let phone: any = null;
  if (t >= 25.3 && t < 35.3) {
    const sway = io(t, 29.3, 29.9, EIO); // re-pose between step 2 and 3
    phone = { o: clamp(p2in * 2) * (1 - p3out), sc: lerp(0.55, 1, p2in) * lerp(1, 0.8, p3out), x: lerp(-260, 0, p2in) + sway * 0 , y: 0, ry: lerp(35, -10, p2in) + sway * 16 + p3out * -30, rx: 4, blur: (1 - clamp(p2in * 1.5)) * 14 + p3out * 16,
      segs: [{ at: 25.3, from: 0.75, to: 3.45, rate: 2.25 }, { at: 26.5, from: 6.3, to: 10.3, rate: 1.32 }, { at: 29.53, from: 11.0, to: 16.6, rate: 1.0 }], src: [MSIGN, MSIGN, MXMAS] };
  } else if (t >= 55.6 && t < 62.0) {
    phone = { o: clamp(pSin * 2) * (1 - pSout), sc: lerp(0.6, 0.78, pSin) * lerp(1, 1.25, pSout), x: 250, y: 160, ry: -14 + Math.sin(t * 0.6) * 2, rx: 4, blur: (1 - clamp(pSin * 1.5)) * 12 + pSout * 18,
      segs: [{ at: 55.6, from: 0.1, to: 6.6 }], src: [MXMAS] };
  }

  return (
    <AbsoluteFill style={{ perspective: 2200 }}>
      {/* floor reflection glow */}
      {(desk || phone) && <div style={{ position: 'absolute', left: 90, right: 90, top: 1200, height: 260, background: 'radial-gradient(ellipse at 50% 0%, rgba(59,134,255,0.18), rgba(0,0,0,0) 70%)' }} />}
      {desk && (
        <div style={{ position: 'absolute', left: (W - 960) / 2, top: 560 + float, width: 960, opacity: desk.o, transform: `translate(${desk.x}px,${desk.y}px) scale(${desk.sc}) rotateY(${desk.ry}deg) rotateX(${desk.rx}deg)`, filter: desk.blur > 0.3 ? `blur(${desk.blur}px)` : undefined, transformStyle: 'preserve-3d' }}>
          <BrowserWindow width={960} url={desk.url}>
            <div style={{ position: 'absolute', inset: 0, transform: `scale(${1 + desk.zoom * 0.65})`, transformOrigin: `${desk.zx} ${desk.zy}` }}>
              <Clip src={DESK} segs={desk.segs} />
            </div>
          </BrowserWindow>
        </div>
      )}
      {phone && (
        <div style={{ position: 'absolute', left: (W - 480) / 2, top: 330 + float * 0.6, opacity: phone.o, transform: `translate(${phone.x}px,${phone.y}px) scale(${phone.sc}) rotateY(${phone.ry}deg) rotateX(${phone.rx}deg)`, filter: phone.blur > 0.3 ? `blur(${phone.blur}px)` : undefined }}>
          <IPhone width={480}>
            {phone.segs.map((s: any, i: number) => <Clip key={i} src={phone.src[i]} segs={[s]} />)}
          </IPhone>
        </div>
      )}
    </AbsoluteFill>
  );
};

/* ═════════ Step overlays ═════════ */
const Badge: React.FC<{ start: number; end: number; x: number; y: number; icon: React.ReactNode; text: string; sub?: string; from?: number }> = ({ start, end, x, y, icon, text, sub, from = 1 }) => {
  const t = useT();
  const p = io(t, start, start + 0.55, EBack), o = io(t, end - 0.25, end, EI);
  if (t < start - 0.02 || t > end) return null;
  return (
    <div style={{ position: 'absolute', left: x, top: y, opacity: clamp(p * 2) * (1 - o), transform: `translateX(${(1 - p) * 120 * from}px) scale(${lerp(0.7, 1, p)})`, filter: `blur(${(1 - clamp(p * 1.4)) * 10 + o * 8}px)` }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 22, padding: '20px 34px 20px 22px', borderRadius: 30, background: 'linear-gradient(135deg, rgba(14,34,70,0.92), rgba(5,12,26,0.92))', border: '1px solid rgba(110,169,247,0.5)', boxShadow: '0 30px 60px rgba(0,0,0,0.6), 0 0 50px rgba(59,134,255,0.35)' }}>
        {icon}
        <div>
          <div style={{ fontFamily: F.head, fontWeight: 700, fontSize: 40, color: C.white, whiteSpace: 'nowrap' }}>{text}</div>
          {sub && <div style={{ fontFamily: F.mono, fontSize: 26, color: C.blueSoft, marginTop: 4, whiteSpace: 'nowrap' }}>{sub}</div>}
        </div>
      </div>
    </div>
  );
};

const StepOverlays: React.FC = () => {
  const t = useT();
  // step 4 kinetic sequence (explanatory motion graphics; the entry form itself opens on 21 Dec)
  const uStart = 38.6, typed = '@yourusername';
  const nType = Math.floor(clamp((t - (uStart + 0.25)) / 1.05) * typed.length);
  const tick = io(t, 41.0, 41.45);
  const sub = io(t, 43.06, 43.3, EBack), press = Math.exp(-Math.max(0, t - 43.4) * 6) * (t > 43.4 ? 1 : 0);
  const unlockP = io(t, 35.55, 35.95, EBack), ajar = io(t, 35.95, 36.9, EO) * (1 - io(t, 37.9, 38.4, EI));
  const doorO = io(t, 35.2, 35.5) * (1 - io(t, 38.2, 38.6, EI));
  return (
    <AbsoluteFill>
      <StepChip n={1} label="Visit shotbymason.com" start={19.4} end={25.2} />
      <StepChip n={2} label="Create account & verify email" start={25.45} end={29.4} />
      <StepChip n={3} label="Follow & like on Instagram" start={29.6} end={35.0} />
      <StepChip n={4} label="Unlock the daily door" start={35.2} end={44.6} />
      {/* step 2: verify email badge */}
      <Badge start={27.25} end={29.45} x={90} y={1130} from={-1} icon={<IconEnvelope size={86} check={io(t, 27.7, 28.3, EBack)} />} text="Verify your email" sub="check your inbox" />
      {/* step 3: Instagram follow + like */}
      <Badge start={29.75} end={35.0} x={40} y={720} from={-1} icon={<IconFollow size={78} />} text="Follow" sub="@shot_by_mason_" />
      <Badge start={32.45} end={35.0} x={560} y={1010} icon={<div style={{ transform: `scale(${1 + Math.exp(-Math.max(0, t - 32.6) * 7) * 0.5})` }}><IconHeart size={74} fill={io(t, 32.5, 32.8)} /></div>} text="Like" sub="giveaway post" />
      {t > 32.55 && t < 34 && Array.from({ length: 12 }, (_, i) => { const d = t - 32.55, a = (i / 12) * Math.PI * 2; return <div key={i} style={{ position: 'absolute', left: 620 + Math.cos(a) * d * 260, top: 1060 + Math.sin(a) * d * 260, width: 10, height: 10, borderRadius: 5, background: i % 2 ? '#fff' : C.blueSoft, opacity: 1 - d / 1.45, boxShadow: '0 0 12px rgba(110,169,247,0.9)' }} />; })}
      {/* step 4: unlock a door (light only — the prize stays hidden) */}
      {doorO > 0 && (
        <div style={{ position: 'absolute', left: W / 2 - 130, top: 1010, opacity: doorO, transform: `scale(${lerp(0.6, 1, io(t, 35.2, 35.7, EBack))})` }}>
          <AdventDoor n={21} w={260} glow={0.6 + 0.4 * beatPulse(t)} unlock={unlockP} ajar={ajar * 0.55} />
        </div>
      )}
      {/* step 4: username, terms, submit */}
      {t > 38.4 && t < 44.75 && (() => {
        const o = io(t, 44.4, 44.7, EI);
        const row = (st: number) => ({ p: io(t, st, st + 0.5, EBack) });
        const r1 = row(uStart), r2 = row(40.68), r3 = row(43.0);
        const card = (p: number, y: number, child: React.ReactNode) => (
          <div style={{ position: 'absolute', left: 110, right: 110, top: y, opacity: clamp(p * 2) * (1 - o), transform: `translateY(${(1 - p) * 60}px) scale(${lerp(0.85, 1, p)})`, filter: `blur(${(1 - clamp(p * 1.5)) * 10}px)` }}>{child}</div>
        );
        return (
          <>
            {card(r1.p, 640, (
              <div style={{ display: 'flex', alignItems: 'center', gap: 26, padding: '26px 34px', borderRadius: 34, background: 'rgba(8,18,38,0.9)', border: `2px solid rgba(110,169,247,${t < 40.6 ? 0.9 : 0.4})`, boxShadow: '0 0 60px rgba(59,134,255,0.35)' }}>
                <IconAt size={84} />
                <div>
                  <div style={{ fontFamily: F.mono, fontSize: 26, color: C.blueSoft, letterSpacing: 4 }}>INSTAGRAM USERNAME</div>
                  <div style={{ fontFamily: F.head, fontWeight: 700, fontSize: 56, color: C.white }}>{typed.slice(0, Math.max(1, nType))}<span style={{ opacity: (Math.floor(t * 3) % 2) && t < 40.6 ? 1 : 0, color: C.blueSoft }}>|</span></div>
                </div>
              </div>
            ))}
            {card(r2.p, 880, (
              <div style={{ display: 'flex', alignItems: 'center', gap: 26, padding: '26px 34px', borderRadius: 34, background: 'rgba(8,18,38,0.9)', border: '2px solid rgba(110,169,247,0.4)' }}>
                <IconCheck size={84} p={tick} />
                <div style={{ fontFamily: F.head, fontWeight: 700, fontSize: 50, color: C.white }}>Accept the T&amp;Cs</div>
              </div>
            ))}
            {card(r3.p, 1120, (
              <div style={{ display: 'flex', justifyContent: 'center' }}>
                <div style={{ position: 'relative', padding: '30px 90px', borderRadius: 999, background: `linear-gradient(180deg, #3b86ff, ${C.blueDeep})`, fontFamily: F.head, fontWeight: 700, fontSize: 54, color: '#fff', letterSpacing: 2, transform: `scale(${1 - press * 0.08})`, boxShadow: `0 0 ${60 + press * 80}px rgba(59,134,255,${0.6 + press * 0.4}), inset 0 1px 0 rgba(255,255,255,0.4)` }}>
                  SUBMIT ENTRY
                  {t > 43.4 && <div style={{ position: 'absolute', left: '50%', top: '50%', width: 20, height: 20, borderRadius: '50%', border: '3px solid rgba(200,225,255,0.9)', transform: `translate(-50%,-50%) scale(${(t - 43.4) * 60})`, opacity: Math.max(0, 1 - (t - 43.4) * 1.6) }} />}
                </div>
              </div>
            ))}
            {sub > 0 && t < 44.6 && <Sparkles n={30} area={[200, 1060, 680, 220]} seed="sb" opacity={io(t, 43.4, 43.7)} />}
          </>
        );
      })()}
    </AbsoluteFill>
  );
};

/* ═════════ 5. It's that simple / Enter once per day ═════════ */
const Simple: React.FC = () => {
  const t = useT();
  const [s, e] = T.simple;
  const a = 44.8, b = 46.16;
  const up = io(t, b - 0.2, b + 0.3, EIO);
  const day = 21 + clamp(Math.floor((t - (b + 0.5)) / 0.62), 0, 4);
  return (
    <Scene s={s} e={e}>
      <Center y={lerp(560, 300, up)}>
        <div style={{ transform: `scale(${lerp(1, 0.6, up)})`, transformOrigin: '50% 0%' }}>
          <Kinetic text="IT'S THAT" start={a} size={220} from="scale" stagger={0.035} />
          <Kinetic text="SIMPLE." start={a + 0.18} size={260} from="scale" stagger={0.04} gradient={BLUE_GRAD} />
        </div>
      </Center>
      <Center y={740}>
        <Kinetic text="ENTER ONCE" start={b} size={150} tracking={6} />
        <Kinetic text="PER DAY." start={b + 0.15} size={150} tracking={6} gradient={BLUE_GRAD} />
        <div style={{ display: 'flex', alignItems: 'center', gap: 30, marginTop: 60, opacity: io(t, b + 0.4, b + 0.8), transform: `translateY(${(1 - io(t, b + 0.4, b + 0.8)) * 40}px)` }}>
          <div style={{ fontFamily: F.mono, fontSize: 34, letterSpacing: 8, color: C.blueSoft }}>DEC</div>
          <div style={{ display: 'flex', gap: 10, perspective: 600 }}>
            {String(day).split('').map((d, i) => {
              const sinceFlip = ((t - (b + 0.5)) % 0.62 + 0.62) % 0.62;
              const fl = day < 25 || sinceFlip < 0.25 ? io(sinceFlip, 0, 0.25) : 1;
              return <div key={i} style={{ width: 130, height: 180, borderRadius: 16, background: 'linear-gradient(#18202e 49.5%, #0b0f17 50.5%)', boxShadow: '0 0 40px rgba(59,134,255,0.35)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: F.display, fontSize: 170, color: '#fff', paddingTop: 14, transform: i === 1 ? `rotateX(${(1 - fl) * 70}deg)` : undefined }}>{d}</div>;
            })}
          </div>
          <div style={{ display: 'flex', gap: 10 }}>
            {[21, 22, 23, 24, 25].map(n => <div key={n} style={{ width: 22, height: 22, borderRadius: 11, background: n <= day ? C.blueSoft : 'rgba(255,255,255,0.15)', boxShadow: n === day ? '0 0 20px rgba(110,169,247,0.9)' : undefined }} />)}
          </div>
        </div>
        <div style={{ marginTop: 40, fontFamily: F.head, fontWeight: 500, fontSize: 40, color: C.dim, opacity: io(t, b + 1.2, b + 1.7) }}>A new chance to win, every day</div>
      </Center>
    </Scene>
  );
};

/* ═════════ 6. Five days · five giveaways · five chances ═════════ */
const Five: React.FC = () => {
  const t = useT();
  const [s, e] = T.five;
  const k = [49.96, 51.2, 52.66];
  const lines = ['5 DAYS', '5 GIVEAWAYS', '5 CHANCES TO WIN'];
  return (
    <Scene s={s} e={e}>
      <Center y={330}>
        {lines.map((l, i) => {
          const p = io(t, k[i], k[i] + 0.45, EBack);
          return <div key={i} style={{ fontFamily: F.display, fontSize: i === 2 ? 150 : 170, lineHeight: 1.02, opacity: clamp(p * 2), transform: `translateY(${(1 - p) * 60}px) scale(${lerp(1.4, 1, p)})`, filter: `blur(${(1 - clamp(p * 1.4)) * 14}px)`, color: C.white, letterSpacing: 4 }}>
            <span style={{ color: C.blueSoft, textShadow: '0 0 30px rgba(59,134,255,0.8)' }}>5</span>{l.slice(1)}
          </div>;
        })}
      </Center>
      {/* five mystery boxes on an arc */}
      <div style={{ position: 'absolute', left: 0, right: 0, top: 920 }}>
        {[0, 1, 2, 3, 4].map(i => {
          const p = io(t, 49.9 + i * 0.12, 50.5 + i * 0.12, EBack);
          const x = W / 2 + (i - 2) * 168, y = Math.abs(i - 2) * 46;
          const lit = clamp(io(t, k[0] + i * 0.25, k[0] + i * 0.25 + 0.3) * (t < k[2] ? 0.6 : 1) + (t > k[2] ? io(t, k[2], k[2] + 0.4) : 0));
          return <div key={i} style={{ position: 'absolute', left: x - 75, top: y, opacity: clamp(p * 2), transform: `translateY(${(1 - p) * 140}px) scale(${p * lerp(1, 1.08, beatPulse(t, 9))})` }}>
            <MysteryBox size={150} lit={lit} bob={beatPulse(t, 7) * 12} seed={i + 10} />
            <div style={{ textAlign: 'center', marginTop: 10, fontFamily: F.mono, fontSize: 26, color: C.blueSoft, letterSpacing: 3 }}>{21 + i} DEC</div>
          </div>;
        })}
      </div>
      <Sparkles n={36} area={[60, 860, 960, 420]} seed="fv" opacity={io(t, 52.6, 53.2)} />
    </Scene>
  );
};

/* ═════════ 7. Showcase — Christmas Unlocked 2026, exclusively at shotbymason.com ═════════ */
const Showcase: React.FC = () => {
  const t = useT();
  const [s, e] = T.showcase;
  const url = io(t, 58.74, 59.2, EBack);
  return (
    <Scene s={s} e={e} inD={0.3} outScale={1.25}>
      <Center y={250}>
        <Kinetic text="CHRISTMAS UNLOCKED" start={55.38} size={118} tracking={6} stagger={0.03} />
        <Kinetic text="2026" start={55.7} size={150} tracking={30} gradient={BLUE_GRAD} />
      </Center>
      <Center y={1240}>
        <div style={{ opacity: clamp(url * 2), transform: `scale(${lerp(0.6, 1, url)})`, display: 'flex', alignItems: 'center', gap: 16, padding: '20px 44px', borderRadius: 999, background: 'rgba(8,18,38,0.92)', border: '2px solid rgba(110,169,247,0.7)', boxShadow: `0 0 ${50 + beatPulse(t) * 40}px rgba(59,134,255,0.55)` }}>
          <div style={{ fontFamily: F.mono, fontSize: 28, color: C.blueSoft, letterSpacing: 4 }}>EXCLUSIVELY AT</div>
          <div style={{ fontFamily: F.head, fontWeight: 700, fontSize: 50, color: '#fff' }}>shotbymason.com</div>
        </div>
      </Center>
    </Scene>
  );
};

/* ═════════ 8. Finale — dramatic logo reveal ═════════ */
const Finale: React.FC = () => {
  const t = useT();
  const s = T.finale[0];
  const lp = io(t, s + 0.05, s + 0.9, EBack);
  const q = ['ARE', 'YOU', 'READY', 'TO', 'UNLOCK', 'CHRISTMAS?'];
  const qT = [62.12, 62.64, 62.84, 63.12, 63.38, 63.74];
  const end = io(t, 67.4, 68.0, EI);
  if (t < s) return null;
  return (
    <AbsoluteFill style={{ opacity: 1 - end }}>
      <div style={{ position: 'absolute', left: W / 2 - 700, top: 0, width: 1400, height: 1400, opacity: lp * 0.6, transform: `rotate(${t * 6}deg)`, background: 'repeating-conic-gradient(from 0deg, rgba(110,169,247,0.16) 0deg 3deg, rgba(0,0,0,0) 3deg 15deg)', maskImage: 'radial-gradient(circle, #000 0%, transparent 62%)', WebkitMaskImage: 'radial-gradient(circle, #000 0%, transparent 62%)' } as React.CSSProperties} />
      <Center y={300}>
        <div style={{ transform: `scale(${lerp(3, 1, lp)}) translateY(${Math.sin(t * 1.2) * 5}px)`, opacity: clamp(lp * 1.6), filter: `blur(${(1 - clamp(lp * 1.3)) * 24}px) drop-shadow(0 0 ${40 + beatPulse(t) * 30}px rgba(59,134,255,0.75))` }}>
          <Logo size={360} />
        </div>
      </Center>
      <Center y={700}>
        <Kinetic text="SHOT BY MASON" start={s + 0.35} size={170} tracking={10} gradient={CHROME_GRAD} stagger={0.04} />
        <div style={{ height: 18 }} />
        <div style={{ opacity: io(t, s + 0.8, s + 1.3), fontFamily: F.mono, fontSize: 40, letterSpacing: lerp(30, 14, io(t, s + 0.8, s + 2.2)), color: C.blueSoft }}>CHRISTMAS UNLOCKED 2026</div>
      </Center>
      <Center y={1000}>
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', maxWidth: 900, gap: '0 20px' }}>
          {q.map((w, i) => { const p = io(t, qT[i] - 0.02, qT[i] + 0.35, EBack); return <span key={i} style={{ fontFamily: F.head, fontWeight: 700, fontSize: 64, color: i >= 4 ? '#9cc6ff' : C.white, opacity: clamp(p * 2), transform: `translateY(${(1 - p) * 30}px) scale(${lerp(1.3, 1, p)})`, display: 'inline-block', textShadow: i >= 4 ? '0 0 30px rgba(59,134,255,0.8)' : undefined, filter: `blur(${(1 - clamp(p * 1.5)) * 8}px)` }}>{w}</span>; })}
        </div>
      </Center>
      <Center y={1220}>
        {(() => { const p = io(t, 64.4, 64.9, EBack); return (
          <div style={{ opacity: clamp(p * 2), transform: `scale(${lerp(0.5, 1, p)})`, padding: '24px 60px', borderRadius: 999, background: `linear-gradient(180deg, #3b86ff, ${C.blueDeep})`, fontFamily: F.display, fontSize: 84, letterSpacing: 8, color: '#fff', paddingTop: 30, boxShadow: `0 0 ${60 + beatPulse(t) * 50}px rgba(59,134,255,0.8), inset 0 1px 0 rgba(255,255,255,0.5)` }}>SHOTBYMASON.COM</div>
        ); })()}
      </Center>
      <Sparkles n={50} area={[40, 200, 1000, 1200]} seed="fn" opacity={io(t, s, s + 1)} />
    </AbsoluteFill>
  );
};

/* ═════════ Master ═════════ */
export const Main: React.FC = () => {
  useFonts();
  const t = useT();
  const sh = shake(t, IMPACTS, 10);
  const snowOn = io(t, 2.1, 2.6);
  return (
    <AbsoluteFill style={{ background: C.bg }}>
      <style>{FONT_CSS}</style>
      <Background intensity={0.4 + 0.6 * io(t, 1.5, 3)} />
      <Snow layer={0} opacity={snowOn} burst={2.18} />
      <Snow layer={1} opacity={snowOn * 0.9} burst={2.18} />
      <AbsoluteFill style={{ transform: `translate(${sh.x}px,${sh.y}px) rotate(${sh.r}deg)` }}>
        <Intro />
        <Promo />
        <Dates />
        <HowTo />
        <Devices />
        <StepOverlays />
        <Simple />
        <Five />
        <Showcase />
        <Finale />
      </AbsoluteFill>
      <Snow layer={2} opacity={snowOn * 0.8} burst={62.0} />
      {[2.18, 10.6, 17.75, 25.3, 35.05, 44.75, 55.3, 62.0].map(a => <Flash key={a} at={a} strength={a === 2.18 || a === 62 ? 0.95 : 0.5} />)}
      <Captions hideAfter={T.finale[0]} />
      <Grain />
      <Audio src={staticFile('audio/mix.wav')} />
    </AbsoluteFill>
  );
};
