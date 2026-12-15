import sys,glob
from PIL import Image
fs=sorted(glob.glob('qa/still_*.jpg'),key=lambda f:float(f.split('_')[1][:-4]))
ims=[Image.open(f) for f in fs];w,h=ims[0].size;cols=(len(ims)+1)//2
c=Image.new('RGB',(w*cols,h*2),'white')
for i,im in enumerate(ims): c.paste(im,((i%cols)*w,(i//cols)*h))
c=c.resize((c.width*2//3,c.height*2//3));c.save(sys.argv[1]);print([f[9:-4] for f in fs])
