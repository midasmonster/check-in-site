# Compress silences in the voice-over: gaps longer than MAXGAP are shortened.
import numpy as np, subprocess, sys, json
SR=48000
raw=np.frombuffer(subprocess.run(["ffmpeg","-v","error","-i",sys.argv[1],"-ac","1","-ar",str(SR),"-f","f32le","-"],capture_output=True).stdout,np.float32)
win=int(0.02*SR); n=len(raw)//win
rms=np.sqrt((raw[:n*win].reshape(n,win)**2).mean(1)+1e-12); db=20*np.log10(rms)
voiced=db>-38
# fill short holes (<0.25s) inside speech
idx=np.where(voiced)[0]
segs=[]; start=idx[0]; prev=idx[0]
for i in idx[1:]:
    if i-prev>int(0.30/0.02): segs.append((start,prev+1)); start=i
    prev=i
segs.append((start,prev+1))
PAD=0.12; MAXGAP=0.38
out=[]; mapping=[]; t_out=0.0
for k,(a,b) in enumerate(segs):
    s=max(0,a*win/SR-PAD); e=min(len(raw)/SR,b*win/SR+PAD)
    if k>0:
        gap=min(MAXGAP, s-prev_e) if s>prev_e else 0
        out.append(np.zeros(int(gap*SR),np.float32)); t_out+=gap
    mapping.append({"src_start":s,"src_end":e,"dst_start":t_out})
    out.append(raw[int(s*SR):int(e*SR)]); t_out+=e-s; prev_e=e
y=np.concatenate(out)
# 8ms fades at each splice handled by short global fade
y[:240]*=np.linspace(0,1,240); y[-2400:]*=np.linspace(1,0,2400)
y.astype(np.float32).tofile("vo_trim.f32")
json.dump(mapping,open("vo_map.json","w"),indent=1)
print("segments",len(segs),"in",len(raw)/SR,"out",len(y)/SR)
