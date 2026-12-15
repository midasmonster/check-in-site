# Final audio mix: music bed (auto-ducked under narration) + voice-over + timed SFX → loudness-normalised master.
import numpy as np, scipy.io.wavfile as wf, scipy.signal as ss, subprocess, json
SR = 48000; DUR = 68.0; VO_OFFSET = 0.9
def load(p):
    a = np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',p,'-ac','2','-ar',str(SR),'-f','f32le','-'],capture_output=True).stdout, np.float32).reshape(-1,2)
    return a.copy()
db = lambda x: 10**(x/20)
N = int(DUR*SR)
music = load('audio/music_bed.wav')[:N]; music = np.pad(music, ((0, N-len(music)), (0,0)))
vo = np.zeros((N,2), np.float32); v = load('audio/vo_clean.wav'); o = int(VO_OFFSET*SR); vo[o:o+len(v)] = v[:N-o]

# ── ducking envelope from VO level (attack 40 ms, release 350 ms) ──
mono = np.abs(vo[:,0]); hop = 240
lvl = np.sqrt(np.convolve(mono[:len(mono)//hop*hop].reshape(-1,hop).mean(1)**2, np.ones(8)/8, 'same'))
active = (20*np.log10(lvl+1e-9) > -42).astype(float)
env = np.zeros_like(active); a_at = 1-np.exp(-1/(0.04*SR/hop)); a_rel = 1-np.exp(-1/(0.35*SR/hop))
for i in range(1, len(active)):
    c = a_at if active[i] > env[i-1] else a_rel
    env[i] = env[i-1] + (active[i]-env[i-1])*c
env = np.interp(np.arange(N), np.arange(len(env))*hop, env)
music_gain_db = -7.0 - 10.5*env            # -7 dB open, -17.5 dB under narration
t = np.arange(N)/SR
music_gain_db += np.where(t > 66.3, -40*np.clip((t-66.3)/1.7, 0, 1)**1.5, 0)   # final fade
music *= db(music_gain_db)[:,None].astype(np.float32)

# ── SFX cues: (time, file, gain dB, skip seconds) ──
cues = [(0.0,'riser',-9,0.85),(2.18,'impact',-5,0),(2.3,'chime',-15,0),(4.55,'whoosh2',-13,0),
 (5.08,'hit',-8,0),(6.28,'hit',-8,0),(6.5,'swish',-17,0),(7.58,'impact',-8,0),(7.8,'chime',-17,0),
 (10.35,'whoosh1',-12,0),(10.64,'hit',-9,0),(13.74,'swish',-15,0),(14.75,'chime',-17,0),
 (15.95,'riser',-12,1.15),(17.8,'impact',-7,0),(19.15,'whoosh3',-12,0),(22.2,'click',-9,0),
 (25.15,'whoosh1',-11,0),(25.5,'click',-13,0),(27.7,'chime',-15,0),(29.35,'whoosh2',-13,0),(29.8,'hit',-14,0),
 (32.55,'swish',-14,0),(32.6,'click',-12,0),(34.95,'whoosh3',-12,0),(35.6,'unlock',-7,0),(36.0,'chime',-15,0),
 (38.5,'swish',-16,0),(41.05,'click',-9,0),(43.4,'click',-8,0),(43.42,'hit',-10,0),(43.55,'chime',-14,0),
 (44.6,'whoosh2',-12,0),(44.8,'impact',-8,0),(46.1,'swish',-15,0),(46.16,'hit',-12,0),
 (49.75,'whoosh1',-12,0),(49.96,'hit',-9,0),(51.2,'hit',-9,0),(52.66,'hit',-8,0),(52.75,'chime',-14,0),
 (53.55,'riser',-13,1.15),(55.3,'whoosh3',-11,0),(55.38,'impact',-8,0),(58.74,'click',-12,0),(58.8,'chime',-17,0),
 (60.2,'riser',-10,1.25),(62.0,'boom',-3,0),(62.05,'chime',-12,0),(64.4,'impact',-9,0),(64.45,'chime',-14,0)]
# key taps: email typing in the phone recording (clip 6.63s + 20 chars, mapped through 1.32× playback) and the username
for i in range(20): cues.append((26.5 + (6.63 + i*0.112 - 6.3)/1.32, f'key{i%4}', -19, 0))
cues.append((26.5 + (9.66-6.3)/1.32, 'click', -14, 0))
for i in range(13): cues.append((38.85 + i*1.05/13, f'key{(i+1)%4}', -18, 0))
sfx = np.zeros((N,2), np.float32)
for (tt, name, g, skip) in cues:
    s = load(f'audio/sfx/{name}.wav')[int(skip*SR):]
    a = int(tt*SR); b = min(N, a+len(s)); sfx[a:b] += s[:b-a]*db(g)
# SFX also duck slightly under narration so words stay clear
sfx *= db(-3.0*env)[:,None].astype(np.float32)

mix = music + vo*db(0.0) + sfx
# gentle bus glue + soft clip safety before loudness normalisation
mix = np.tanh(mix*0.9)/0.9
wf.write('audio/mix_pre.wav', SR, mix.astype(np.float32))
json.dump(cues, open('audio/sfx_cues.json','w'))
print('peak', 20*np.log10(np.abs(mix).max()))
