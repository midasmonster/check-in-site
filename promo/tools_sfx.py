# Procedural SFX synthesis (original sounds, no samples).
import numpy as np, scipy.signal as ss, scipy.io.wavfile as wf
SR=48000; rng=np.random.default_rng(7)
def save(n,x):
    x=x/ (np.abs(x).max()+1e-9)*0.89
    if x.ndim==1: x=np.stack([x,x],1)
    wf.write(f"sfx/{n}.wav",SR,(x*32767).astype(np.int16))
def t(d): return np.arange(int(d*SR))/SR
def env(d,a,r,shape=2):
    tt=t(d); e=np.minimum(1,tt/a)*np.clip((d-tt)/r,0,1)**shape; return e
def bp(x,lo,hi,o=2): return ss.sosfilt(ss.butter(o,[lo,hi],'band',fs=SR,output='sos'),x)
def lp(x,f,o=2): return ss.sosfilt(ss.butter(o,f,'low',fs=SR,output='sos'),x)
def hp(x,f,o=2): return ss.sosfilt(ss.butter(o,f,'high',fs=SR,output='sos'),x)
def verb(x,dec=1.2,mix=0.3):
    ir=rng.standard_normal(int(dec*SR))*np.exp(-t(dec)*6/dec); ir=lp(ir,6000)
    w=ss.fftconvolve(x,ir)[:len(x)+int(dec*SR)]; x2=np.pad(x,(0,len(w)-len(x)))
    return x2*(1-mix)+w/np.abs(w).max()*np.abs(x).max()*mix
def sweep_noise(d,f0,f1,q=1.5):
    n=rng.standard_normal(int(d*SR)); out=np.zeros_like(n); blk=512
    fs=np.geomspace(f0,f1,len(n)//blk+1); zi=None
    for i in range(0,len(n),blk):
        f=fs[i//blk]; sos=ss.butter(2,[f/q,min(f*q,SR/2-100)],'band',fs=SR,output='sos')
        if zi is None: zi=ss.sosfilt_zi(sos)*0
        out[i:i+blk],zi=ss.sosfilt(sos,n[i:i+blk],zi=zi)
    return out
# whoosh: rise+fall filtered noise, stereo pan
for k,(d,f0,f1) in enumerate([(0.7,300,4000),(0.55,500,6000),(0.9,200,2500)]):
    x=sweep_noise(d,f0,f1)*np.sin(np.pi*t(d)/d)**1.5
    pan=np.linspace(-0.8,0.8,len(x)); save(f"whoosh{k+1}",verb(np.stack([x*(1-pan)/2,x*(1+pan)/2],1)[:,0],0.5,0.15) if False else np.stack([x*(1-pan)/2,x*(1+pan)/2],1))
# riser: noise sweep up + rising detuned saws
d=3.0; tt=t(d); f=np.geomspace(110,880,len(tt)); ph=2*np.pi*np.cumsum(f)/SR
x=sweep_noise(d,300,9000,1.3)*(tt/d)**2*0.8 + sum(ss.sawtooth(ph*m)*0.15 for m in (1,1.005,0.995,2.0))*(tt/d)**2.5
save("riser",hp(x,120))
# impact: sub drop + transient + tail
d=2.5; tt=t(d); f=55*np.exp(-tt*3)+32; sub=np.sin(2*np.pi*np.cumsum(f)/SR)*np.exp(-tt*2.2)
tr=lp(rng.standard_normal(len(tt)),3000)*np.exp(-tt*25)
save("impact",verb(sub*1.0+tr*0.6,1.8,0.35))
# soft hit (beat accents)
d=0.9; tt=t(d); save("hit",np.sin(2*np.pi*np.cumsum(70*np.exp(-tt*8)+45)/SR)*np.exp(-tt*6)+lp(rng.standard_normal(len(tt)),5000)*np.exp(-tt*40)*0.5)
# mouse click
d=0.06; tt=t(d); save("click",bp(rng.standard_normal(len(tt)),1500,7000)*np.exp(-tt*180)+np.sin(2*np.pi*3200*tt)*np.exp(-tt*300)*0.4)
# key tap variations
for k in range(4):
    d=0.05; tt=t(d); save(f"key{k}",bp(rng.standard_normal(len(tt)),900+k*300,5000+k*500)*np.exp(-tt*(220+k*30)))
# sparkle chime: bell partials arpeggio
d=2.2; out=np.zeros(int(d*SR))
for i,fq in enumerate([1568,2093,2637,3136,4186]):
    s=int(i*0.06*SR); tt=t(d)[:len(out)-s]
    out[s:]+=sum(np.sin(2*np.pi*fq*p*tt)*a for p,a in [(1,1),(2.76,0.3),(5.4,0.1)])*np.exp(-tt*3.5)
save("chime",verb(out,1.5,0.3))
# unlock: metallic clunk + latch
d=0.8; tt=t(d)
x=sum(np.sin(2*np.pi*fq*tt)*np.exp(-tt*dk) for fq,dk in [(420,18),(1130,25),(2340,35),(3870,40)])
x+=bp(rng.standard_normal(len(tt)),800,6000)*np.exp(-tt*60)
x2=np.zeros_like(x); s=int(0.09*SR); x2[s:]=x[:-s]*0.7
save("unlock",verb(x+x2,0.8,0.2))
# swoosh-up (short reverse-like) for text
d=0.45; tt=t(d); save("swish",sweep_noise(d,2000,12000,1.2)*(tt/d)**3*np.exp(-np.maximum(0,tt-0.4)*80))
# sub drop for finale
d=3.5; tt=t(d); save("boom",verb(np.sin(2*np.pi*np.cumsum(40*np.exp(-tt*1.2)+28)/SR)*np.exp(-tt*1.3)+lp(rng.standard_normal(len(tt)),1500)*np.exp(-tt*10)*0.5,2.5,0.4))
print("ok")
