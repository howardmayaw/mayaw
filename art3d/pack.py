import json, glob, os, sys, numpy as np
from PIL import Image
OUT='../src/art'; os.makedirs(OUT,exist_ok=True); D={}
GAM=lambda fn:.80 if '/units/' in fn else .90
def load(fn): 
    im=Image.open(fn).convert('RGBA'); a=np.asarray(im).copy(); al=a[...,3].astype(float); a[...,3]=np.clip((al-14)/241*255,0,255); g=GAM(fn); a[...,:3]=np.clip(255*(a[...,:3]/255.)**g,0,255); return a
def pack(name,items,W=2048,q=88):
    """items: [(名稱, 圖, 錨點x, 錨點y)]"""
    P=[]
    for n,a,ox,oy in items:
        ys,xs=np.where(a[...,3]>3); x0,x1,y0,y1=xs.min(),xs.max()+1,ys.min(),ys.max()+1; P.append((n,a[y0:y1,x0:x1],ox-x0,oy-y0))
    P.sort(key=lambda p:-p[1].shape[0]); x=y=rh=0; pos=[]
    for n,c,ox,oy in P:
        h,w=c.shape[:2]
        if x+w+2>W: x=0;y+=rh+2;rh=0
        pos.append((x,y)); x+=w+2; rh=max(rh,h)
    S=np.zeros((y+rh,W,4),np.uint8); F={}
    for (n,c,ox,oy),(x,y) in zip(P,pos): h,w=c.shape[:2]; S[y:y+h,x:x+w]=c; F[n]=[int(x),int(y),int(w),int(h),round(ox/w,4),round(oy/h,4)]
    Image.fromarray(S).save(f'{OUT}/{name}.webp',quality=q,alpha_quality=90,method=6); D[name]=F; print(name,S.shape,os.path.getsize(f'{OUT}/{name}.webp')//1024,'KB')
for look in ('amis-spear','amis-archer','amis-hero','foe-spear','foe-archer','foe-hero','plain-spear','plain-archer','plain-hero'):
    fs=sorted(glob.glob(f'./units/{look}_*.png'))
    if fs: pack(look,[(os.path.basename(f)[len(look)+1:-4],load(f),195,165+1.0*np.cos(np.radians(35))*75) for f in fs])
BOT=dict(main=1.4,house=.95,range=.9,tower=1.0,frame=.95,pen=.8,penfront=.8,rubble=.8); it=[]
for f in sorted(glob.glob('./props/*.png')):
    n=os.path.basename(f)[:-4]; a=load(f); h_,w_=a.shape[:2]; e_=np.minimum(np.minimum(np.arange(w_)[None],np.arange(w_)[None,::-1]),np.minimum(np.arange(h_)[:,None],np.arange(h_)[::-1][:,None])); a[...,3]=(a[...,3]*np.clip(e_/16,0,1)).astype(np.uint8); b=1.9 if n.startswith('fence') else BOT.get(n.rstrip('01'),.55); it.append((n,a,a.shape[1]/2,a.shape[0]-b*75))
pack('props',it,q=90)
json.dump(D,open(f'{OUT}/frames.json','w'),separators=(',',':'))
if os.path.exists('./ground.png'): Image.fromarray(np.clip(255*(np.asarray(Image.open('./ground.png').convert('RGB'))/255.)**.84,0,255).astype(np.uint8)).save(f'{OUT}/ground.webp',quality=82,method=6); print('ground',os.path.getsize(f'{OUT}/ground.webp')//1024,'KB')
for q in ('amis','plain'):
    f=f'./title-{q}.png'
    if os.path.exists(f) or os.path.exists('./none.png'): Image.open(f if os.path.exists(f) else './none.png').convert('RGB').resize((1920,1080)).save(f'{OUT}/title-{q}.webp',quality=86,method=6); print('title',os.path.getsize(f'{OUT}/title-{q}.webp')//1024)

for q in ('yield','share','take','lose'):
    f=f'./end-{q}.png'
    if os.path.exists(f): Image.open(f).convert('RGB').save(f'{OUT}/end-{q}.webp',quality=86,method=6); print('end',q,os.path.getsize(f'{OUT}/end-{q}.webp')//1024)
