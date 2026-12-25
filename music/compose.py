"""《戰羽》配樂：全部用程式合成的原創音樂，沒有取樣任何錄音，也不模仿任何族群的歌謠。
每段輸出「循環長度 + 尾音」，播放時讓尾音和下一輪重疊，接起來沒有縫。"""
import numpy as np, subprocess, sys, os
from scipy.signal import butter, sosfilt, fftconvolve
SR=44100; rg=np.random.default_rng(12)
hz=lambda m:440*2**((m-69)/12)
def lp(x,f,o=2): return sosfilt(butter(o,f,'low',fs=SR,output='sos'),x)
def hp(x,f,o=2): return sosfilt(butter(o,f,'high',fs=SR,output='sos'),x)
def bp(x,a,b): return sosfilt(butter(2,[a,b],'band',fs=SR,output='sos'),x)
T=lambda d:np.arange(int(d*SR))/SR
def drum(f=62,d=1.3,hard=1.0):
    t=T(d); fr=f*(1+1.1*np.exp(-t*34)); ph=2*np.pi*np.cumsum(fr)/SR; x=np.sin(ph)*np.exp(-t*4.6)+.42*np.sin(ph*1.59+.4)*np.exp(-t*9)+.2*np.sin(ph*2.3)*np.exp(-t*15)
    n=bp(rg.normal(size=len(t)),180,1500)*np.exp(-t*48)*.55*hard; return np.tanh((x+n)*1.25)
def rim(d=.18): t=T(d); return (np.sin(2*np.pi*820*t)*np.exp(-t*55)+.6*np.sin(2*np.pi*1370*t)*np.exp(-t*80)+bp(rg.normal(size=len(t)),900,4200)*np.exp(-t*90)*.5)*.6
def shake(d=.09): t=T(d); return hp(rg.normal(size=len(t)),5200)*np.sin(np.pi*np.minimum(t/d,1))**2*.16
def bamboo(m,d=.9): 
    t=T(d); f=hz(m); x=np.sin(2*np.pi*f*t)*np.exp(-t*(6+f/260))+.32*np.sin(2*np.pi*f*3.93*t)*np.exp(-t*24)+.12*np.sin(2*np.pi*f*9.1*t)*np.exp(-t*60); return x+bp(rg.normal(size=len(t)),1200,5200)*np.exp(-t*150)*.22
def pluck(m,d=1.6,br=.5):
    f=hz(m); n=int(SR/f); b=lp(rg.uniform(-1,1,n*3),2600+3500*br)[-n:]; N=int(d*SR); y=np.zeros(N); 
    y[:n]=b; k=n
    while k<N: e=min(n,N-k); prev=y[k-n:k-n+e]; sh=np.r_[y[k-n-1] if k>n else 0,prev[:-1]]; y[k:k+e]=(prev*.5+sh*.5)*.996; k+=e
    return y*np.exp(-T(d)[:N]*1.1)
def flute(m,d,vib=1.0,breath=.10):
    t=T(d+.35); f=hz(m); v=1+.0055*vib*np.sin(2*np.pi*5.1*t+.6)*np.clip((t-.25)/.5,0,1); sc=1-.018*np.exp(-t*16); ph=2*np.pi*np.cumsum(f*v*sc)/SR; e=np.clip(t/.085,0,1)**1.4*np.clip((d+.3-t)/.3,0,1)
    x=np.sin(ph)+.30*np.sin(2*ph+.3)+.11*np.sin(3*ph)+.035*np.sin(4*ph); nz=bp(rg.normal(size=len(t)),f*.9,min(f*3.4,9000))*breath*(1+2.2*np.exp(-t*13)); return (x*(1+.05*np.sin(2*np.pi*5.1*t))+nz)*e*.6
def pad(ms,d,cut=900,att=1.6):
    t=T(d+1.8); y=np.zeros(len(t))
    for m in ms:
        for dt in (-.07,.0,.06): f=hz(m+dt); ph=rg.random()*6.28; y+=sum(np.sin(2*np.pi*f*k*t+ph*k)/k**1.35 for k in range(1,9))
    e=np.clip(t/att,0,1)**1.5*np.clip((d+1.8-t)/1.8,0,1); return lp(y,cut)*e/len(ms)*.33
def horn(m,d):
    t=T(d+.3); f=hz(m); e=np.clip(t/.16,0,1)*np.clip((d+.3-t)/.3,0,1); br=np.clip(t/.5,0,1); ph=2*np.pi*f*t+.02*np.sin(2*np.pi*4.6*t); return sum(np.sin(ph*k)/k**(2.0-.65*br) for k in range(1,10))*e*.36
class Mix:
    def __init__(s,L,tail=3.2): s.L=L; s.b=np.zeros((int((L+tail)*SR),2)); s.w=np.zeros_like(s.b)
    def add(s,x,t,v=1,pan=0,wet=.25):
        i=max(0,int(t*SR))
        if i>=len(s.b): return
        x=x[:len(s.b)-i]; g=np.array([np.cos((pan+1)*np.pi/4),np.sin((pan+1)*np.pi/4)])*v; s.b[i:i+len(x)]+=x[:,None]*g; s.w[i:i+len(x)]+=x[:,None]*g*wet
    def out(s,name,rt=1.9,lufs=-19):
        t=T(rt*1.25); ir=np.stack([lp(rg.normal(size=len(t)),5200)*np.exp(-t*6.9/rt) for _ in range(2)],1); ir[:int(.012*SR)]=0; ir/=np.sqrt((ir**2).sum(0)); w=np.stack([hp(fftconvolve(s.w[:,c],ir[:,c]),150)[:len(s.b)] for c in (0,1)],1)
        y=s.b+w*.95; y=np.stack([hp(y[:,c],32) for c in (0,1)],1); f=int(.9*SR); y[-f:]*=np.linspace(1,0,f)[:,None]**1.5
        rms=np.sqrt((y**2).mean()); y*=10**(lufs/20)/rms; y=np.tanh(y*1.1)/1.1; pk=abs(y).max(); y*=min(1,.89/pk)
        (y*32767).astype('<i2').tofile(f'{name}.raw'); subprocess.run(['ffmpeg','-y','-loglevel','error','-f','s16le','-ar',str(SR),'-ac','2','-i',f'{name}.raw','-c:a','libmp3lame','-b:a','96k',f'{name}.mp3'],check=True); os.remove(f'{name}.raw')
        r=20*np.log10(np.sqrt((y**2).mean())); print(name,'循環',round(s.L,3),'秒 RMS %.1f 峰值 %.2f'%(r,abs(y).max()),os.path.getsize(f'{name}.mp3')//1024,'KB')
hum=lambda s=.006:rg.normal(0,s)
def day():
    # 白天：輕快、有點調皮。竹琴一問一答，撥弦走低音
    B=60/112; bars=20; M=Mix(bars*4*B)
    ch=[(50,57),(50,57),(55,59),(57,52),(47,54),(55,50),(57,52),(50,57)]
    A=[(0,74,.9),(.5,76,.6),(1,78,.8),(1.5,81,.9),(2.5,78,.7),(3,76,.8)]; A2=[(0,81,.9),(.75,83,.6),(1,81,.7),(2,78,.8),(2.5,76,.6),(3,74,.9)]; R=[(0,83,.8),(.5,81,.7),(1,78,.8),(1.5,76,.6),(2,78,.7),(2.5,74,.9),(3.5,69,.5)]; Q=[(.5,69,.6),(1,71,.6),(1.5,74,.8),(2.5,76,.7),(3,74,.7)]
    form=[None,None,A,A2,A,R,Q,A2,None,Q,A,A2,R,Q,A,R,None,Q,R,A2]
    for b in range(bars):
        t0=b*4*B; r,f=ch[b%8]
        for k,(n,v) in enumerate(((r-12,1),(f-12,.6),(r,.7),(f-12,.6))): M.add(pluck(n+0,1.1,.35),t0+k*B+hum(),.50*v,-.15,.12)
        if form[b]:
            for (q,n,v) in form[b]: M.add(bamboo(n),t0+q*B+hum(),.46*v,.28+.1*np.sin(b),.3)
            if b>9:
                for (q,n,v) in form[b][::2]: M.add(flute(n,B*.8,.7,.13),t0+q*B+hum(),.16*v,-.35,.4)
        for k in range(8):
            M.add(shake(),t0+k*B/2+hum(),(.9 if k%2 else .5),.5,.1)
            if (k*3+b)%8 in (0,3,6): M.add(bamboo([62,66,69][k%3]+12,.35),t0+k*B/2+hum(),.10,-.5,.3)
        for q,v in ((0,.55),(2.5,.35)) if b%4!=3 else ((0,.55),(2.5,.35),(3,.3),(3.5,.42)): M.add(drum(84,.5,.5),t0+q*B+hum(),v*.55,0,.12)
        for q in (1,3): M.add(rim(),t0+q*B+hum(),.22,.15,.2)
    M.out('day',1.1,-20)
def dusk():
    # 黃昏：戰鼓一直往前推，號角兩聲
    B=60/132; bars=24; M=Mix(bars*4*B); rt=[38,38,34,36]
    P='X..xX.x.X..xXxxx'; P2='X.xxX..xX.xxX.X.'; P3='XxxxX.x.XxxxXXXX'
    for b in range(bars):
        t0=b*4*B; r=rt[(b//2)%4]; pat=P3 if b%8==7 else P2 if b%4==2 else P; g=.65 if b<4 else 1
        for k,c in enumerate(pat):
            if c=='.': continue
            v=(1 if c=='X' else .45)*g; M.add(drum(72 if c=='X' else 96,.9,2.4),t0+k*B/4+hum(.004),v*.50,-.12 if k%2 else .1,.2)
            if c=='X': M.add(bamboo(50 if k%8 else 45,.3),t0+k*B/4+hum(.004),.22*g,.1,.25)
            if c=='X' and k in (4,12) and b>=4: M.add(drum(128,.45,2.6),t0+k*B/4+hum(.004),.45*g,.35,.25)
        if b>=4:
            for k in range(16): M.add(rim(),t0+k*B/4+hum(.003),(.34 if k%4==2 else .15)*(1.2 if b%8>5 else 1),.45 if k%2 else -.45,.15)
        for k in range(8): M.add(pluck(r+(12 if k in (3,6) else 0),.55,.25),t0+k*B/2+hum(),.34,0,.08)
        if b%2==0: M.add(pad([r+12,r+19,r+24],8*B-.4,520,.8),t0,.40*g,0,.35)
    for b,(s) in {4:((0,62,2.6),(3,65,.8)),6:((0,67,3.4),),8:((0,69,1.4),(1.5,67,1.2),(3,65,.8)),10:((0,62,3.6),),12:((0,62,1.3),(1.5,65,1.2),(3,67,.8)),14:((0,69,3.4),),16:((0,72,2.4),(2.5,69,1.2)),18:((0,67,1.4),(1.5,65,1.2),(3,62,.9)),20:((0,65,2.4),(2.5,67,1.2)),22:((0,62,3.4),)}.items():
        for q,n,d in s: M.add(horn(n-12,d*B),(b*4+q)*B+hum(),.46,-.2,.5); M.add(horn(n-24,d*B),(b*4+q)*B+hum(),.24,.2,.4)
        if b>=12:
            for q,n,d in s: M.add(flute(n+12,d*B,1.2,.16),(b*4+q)*B+hum(),.22,.35,.5)
    M.out('dusk',1.5,-17.5)
def night():
    # 夜晚：很空。一支笛子、遠遠的鼓
    B=60/58; bars=14; M=Mix(bars*4*B,4.5); cs=[(38,50,57),(34,46,53),(41,48,57),(36,48,55),(38,50,57),(31,46,50),(36,43,52)]
    for i,c in enumerate(cs): M.add(pad([c[0]+12,c[1]+7 if 0 else c[1],c[2]],8*B-1.0,620,2.6),i*8*B,.62,-.1+.05*i,.6)
    L=[(1,69,2.2),(3.5,72,.6),(4.2,69,2.6),(9,67,1.6),(10.8,65,.7),(11.6,62,3.2),(17,69,1.5),(18.6,72,1.0),(19.8,74,3.0),(25,72,1.1),(26.3,69,.8),(27.2,67,3.0),(34,62,1.4),(35.6,65,1.0),(36.8,67,2.6),(41.5,69,1.4),(43,65,.9),(44,62,3.6),(50,57,1.2),(51.4,60,.8),(52.3,62,2.8)]
    for q,n,d in L: M.add(flute(n,d*B,1.35,.17),q*B+hum(.02),.40,.12,.75)
    for b in range(bars):
        for q,v in ((0,.75),(.72,.34)): M.add(drum(47,1.9,.35),(b*4+q)*B+hum(.01),v*.75,0,.45)
        if b%2: M.add(pluck([62,57,65,60][b//2%4],2.4,.2),(b*4+2.5)*B+hum(.02),.20,-.45,.7)
    M.out('night',3.0,-21)
def title():
    # 標題：山谷的黃昏，慢慢打開
    B=60/76; bars=16; M=Mix(bars*4*B,4); cs=[(38,50,57,62),(43,50,55,59),(35,50,54,59),(45,52,57,61)]
    for b in range(bars):
        c=cs[(b//2)%4]; t0=b*4*B
        if b%2==0: M.add(pad(c,8*B-.6,780,1.8),t0,.60,0,.5)
        for k,n in enumerate((c[0],c[1],c[2],c[3],c[2],c[1],c[2],c[3])): M.add(pluck(n+(12 if k%4==3 else 0),1.9,.35),t0+k*B/2+hum(.01),.26,-.4+.1*k,.45)
        for q,v in ((0,.8),(1.5,.4),(2.5,.5)) if b>=4 else ((0,.6),): M.add(drum(54,1.5,.6),t0+q*B+hum(.006),v*.52,0,.35)
    for q,n,d in [(8,74,1.8),(10,76,.9),(11,78,2.6),(15,76,.9),(16,74,2.8),(20,71,1.0),(21,69,3.0),(26,74,.9),(27,78,1.0),(28,81,3.0),(32,83,1.6),(34,81,.9),(35,78,2.4),(39,76,.9),(40,74,1.6),(42,71,1.0),(43,74,3.6),(50,69,1.0),(51,71,.9),(52,74,2.8),(56,76,1.4),(58,74,3.6)]: M.add(flute(n,d*B,1.1,.12),q*B+hum(.015),.33,.15,.65)
    M.out('title',2.6,-20)
for n in (sys.argv[1:] or ['title','day','dusk','night']): globals()[n]()
