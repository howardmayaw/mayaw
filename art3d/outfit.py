import numpy as np
from scipy.spatial import cKDTree
from mathutils.bvhtree import BVHTree
from human import *

def sub(V,W,faces):
    ids=np.unique([i for f in faces for i in f]); m=-np.ones(len(V),int); m[ids]=range(len(ids))
    return V[ids].copy(),W[ids].copy(),[[m[i] for i in f] for f in faces],ids
def normals(V,F):
    N=np.zeros_like(V)
    for f in F:
        p=V[f]; n=np.cross(p[2]-p[0],p[-1]-p[1]); N[f]+=n
    return N/(np.linalg.norm(N,axis=1,keepdims=True)+1e-12)
def smooth(V,F,it,keep=None):
    a=[];b=[]
    for f in F:
        for i in range(len(f)): a+= [f[i],f[i-1]]; b+=[f[i-1],f[i]]
    a=np.array(a);b=np.array(b); c=np.bincount(a,minlength=len(V))[:,None]
    for _ in range(it):
        S=np.zeros_like(V); np.add.at(S,a,V[b]); S/=c
        V=V+(S-V)*0.6 if keep is None else np.where(keep[:,None],V,V+(S-V)*0.6)
    return V
def ss(a,b,x): t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
def part(name,V,F,W=None,mat='cloth',col=None,rigid=None,uv=None,smooth=True): return dict(name=name,V=np.asarray(V,float),F=F,W=W,mat=mat,col=col,rigid=rigid,uv=uv,smooth=smooth)

C=lambda h:tuple((int(h[i:i+2],16)/255)**2.2 for i in (1,3,5))
RED=C('#b01b20'); GREEN=C('#157a4c'); BLUE=C('#24468f'); ORANGE=C('#d8702a'); CREAM=C('#e9d3a4'); WHITE=C('#d9d2c4'); BLACK=C('#1a171b')

class Fig:
    def __init__(s,H,outfit,hero=False):
        s.H=H; s.o=outfit; s.hero=hero; s.parts=[]; s.wb=lambda n:H.W[:,[BI[b] for b in ORDER if b.split('.')[0] in n]].sum(1)
        V=H.V; s.tree=cKDTree(V[H.body]); s.bvh=BVHTree.FromPolygons([tuple(v) for v in V],H.bf)
        s.parts.append(part('skin',*(lambda a:(a[0],a[2],a[1]))(sub(V,H.W,H.bf)),mat='skin'))
        for S in 'lr':
            a=sub(V,H.W,H.group(f'helper-{S}-eye')); s.parts.append(part('eye'+S,a[0],a[2],a[1],mat='eye'))
        getattr(s,{'amis':'amis','plain':'plain','foe':'foe'}[outfit])()
    def nearW(s,P,k=6):
        d,i=s.tree.query(P,k=k); w=1/(d+1e-4)**2; w/=w.sum(1,keepdims=True); return np.einsum('pk,pkb->pb',w,s.H.W[s.H.body][i])
    def shell(s,name,mask,off,it=6,mat='cloth',col=BLACK,colf=None):
        H=s.H; F=[f for f in H.bf if mask[f].all()]; V,W,F,ids=sub(H.V,H.W,F); V=smooth(V,F,it); N=normals(V,F)
        o=off(V,ids) if callable(off) else off; V=V+N*np.reshape(o,(-1,1)); c=np.tile(col,(len(V),1)) if colf is None else colf(V,ids)
        p=part(name,V,F,W,mat,c); s.parts.append(p); return p
    def radius(s,th,z0,z1,parts=('skin',),cx=0,cy=None,xr=None):
        arm=[BI[b] for b in ORDER if b.split('.')[0].split('-')[0].rstrip('0123456789') in ('upperarm','lowerarm','wrist','finger','metacarpal')]
        P=np.concatenate([p['V'][p['W'][:,arm].sum(1)<.12] for p in s.parts if p['name'] in parts]); P=P[(P[:,2]>z0)&(P[:,2]<z1)]
        if xr: P=P[(P[:,0]>xr[0])&(P[:,0]<xr[1])]
        if cy is None: cy=(P[:,1].min()+P[:,1].max())/2
        D=np.stack([np.cos(th),np.sin(th)],1); Q=P[:,:2]-[cx,cy]
        return np.array([np.max(Q@d) for d in D]),cy
    def band(s,name,z0,z1,off,parts,col,mat='cloth',tilt=0,bulge=.006,n=56,W=None):
        th=np.linspace(0,2*np.pi,n,endpoint=False); r,cy=s.radius(th,z0-.02,z1+.02,parts); V=[];F=[];m=5
        for j in range(m):
            t=j/(m-1); z=z0+(z1-z0)*t; rr=r+off+bulge*np.sin(np.pi*t); V+=[[np.cos(a)*q,cy+np.sin(a)*q,z+tilt*np.sin(a)] for a,q in zip(th,rr)]
        for j in range(m-1): F+=[[j*n+i,j*n+(i+1)%n,(j+1)*n+(i+1)%n,(j+1)*n+i] for i in range(n)]
        V=np.array(V); c=np.tile(col,(len(V),1)) if not callable(col) else col(V,th)
        p=part(name,V,F,s.nearW(V) if W is None else W(V),mat,c); s.parts.append(p); return p
    def hipW(s,V,z0,z1):
        W=np.zeros((len(V),len(ORDER))); k=ss(z0,z1,V[:,2]); leg=(1-k)*0.72; l=ss(-.09,.09,V[:,0]); W[:,BI['spine05']]=1-leg; W[:,BI['upperleg01.L']]=leg*l; W[:,BI['upperleg01.R']]=leg*(1-l); return W
    def strands(s,name,ring,L,cols,group,w=.011,flare=.05,W=None,jit=.012):
        """一圈流蘇。ring: (點, 往外方向)"""
        P,N=ring; V=[];F=[];c=[]
        for i,(p,n) in enumerate(zip(P,N)):
            t=np.array([-n[1],n[0],0]); l=L*(1+rng.uniform(-.09,.09)); co=np.array(cols[(i//group)%len(cols)])*rng.uniform(.72,1.15); b=len(V); sw=rng.normal(0,jit)
            for k,(q,ww) in enumerate(((0,.8),(.35,1),(.75,1.05),(1,.75))):
                o=p+n*(flare*np.sin(q*1.4)*1.0+.006)+t*sw*q-np.array([0,0,l*q])
                for a,bn in ((-1,0),(0,1),(1,0),(0,-1)): V.append(o+t*a*w*ww/2+n*bn*w*ww*.4)
                c+=[co*(1-.25*q)]*4
            for k in range(3): F+=[[b+k*4+j,b+k*4+(j+1)%4,b+k*4+4+(j+1)%4,b+k*4+4+j] for j in range(4)]
        V=np.array(V); p=part(name,V,F,W(V) if W else s.nearW(V),'yarn',np.array(c)); s.parts.append(p); return p
    def ring(s,z,off,parts,n,cx=0,xr=None,dz=.03):
        th=np.linspace(0,2*np.pi,n,endpoint=False); r,cy=s.radius(th,z-dz,z+dz,parts,cx=cx,xr=xr); r=r+off
        return np.stack([cx+np.cos(th)*r,cy+np.sin(th)*r,np.full(n,z)],1),np.stack([np.cos(th),np.sin(th),0*th],1)
    def top(s,sleeve=.97,cuff=True,col=BLACK,z0=.93,wide=.045,mat='cloth'):
        H=s.H;V=H.V; t=s.wb(['spine05','spine04','spine03','spine02','spine01','breast','clavicle','shoulder01','upperarm01','upperarm02','lowerarm01','lowerarm02'])
        al=np.zeros(len(V))
        for S in 'LR':
            a,b,c=[H.head[x+'.'+S] for x in ('upperarm01','lowerarm01','wrist')]; L1=np.linalg.norm(b-a);L2=np.linalg.norm(c-b)
            on=s.wb(['upperarm01','upperarm02','lowerarm01','lowerarm02','wrist'])>.5; on&=(V[:,0]*(1 if S=='L' else -1)>0)
            u1=np.clip((V-a)@norm(b-a)/L1,0,1); u2=np.clip((V-b)@norm(c-b)/L2,0,1.2); al=np.where(on,(u1*L1+u2*L2)/(L1+L2),al)
        s.al=al; nk=H.J['neck01____head'] if 'neck01____head' in H.J else H.head['neck01']
        m=(t>.6)&(V[:,2]>z0)&(al<sleeve)&(V[:,2]<nk[2]+.005)
        f=lambda P,ids:(.013+.004*(al[ids]>0)+wide*ss(.35,1,al[ids]))
        cf=lambda P,ids:np.where((al[ids]>sleeve-.13)[:,None],WHITE,np.array(col)) if cuff else np.tile(col,(len(ids),1))
        return s.shell('top',m,f,it=9,col=col,colf=cf,mat=mat)
    def sash(s,parts=('skin','top')):
        """斜背帶：右肩到左腰，沿著身體外側貼一圈"""
        P=[];F=[]
        for p in s.parts:
            if p['name'] in parts:
                arm=[BI[b] for b in ORDER if b.split('.')[0].split('-')[0].rstrip('0123456789') in ('upperarm','lowerarm','wrist','finger','metacarpal')]; ok=p['W'][:,arm].sum(1)<.55
                b=len(P); P+=[tuple(v) for v in p['V']]; F+=[[b+i for i in f] for f in p['F'] if ok[f].all()]
        bv=BVHTree.FromPolygons(P,F); c=np.array([.0,.02,1.18]); d=norm([-.62,0,1]); up=d; side=np.array([0,-1,0.]); n=np.cross(up,side); K=72; V=[];FF=[];uv=[]
        width=.075; L=0; prev=None; rows=[]
        for i in range(K):
            a=2*np.pi*i/K; dr=up*np.cos(a)+side*np.sin(a); row=[]
            for j in range(5):
                o=c+n*(j/4-.5)*width; h=bv.ray_cast(tuple(o+dr*.8),tuple(-dr)); 
                q=np.array(h[0]) if h[0] is not None else o+dr*.2
                row.append(q+dr*.012)
            rows.append(row)
        R=np.array(rows); r=np.linalg.norm(R-c,axis=2); 
        for _ in range(3): r=np.maximum(r,(np.roll(r,1,0)+np.roll(r,-1,0)+r)/3)
        U=(R-c)/np.linalg.norm(R-c,axis=2,keepdims=True); R=c+U*(r+.011*np.clip(np.cos(np.arange(K)/K*2*np.pi),0,1)[:,None]+.004)[...,None]; mid=R[:,2]; seg=np.r_[0,np.cumsum(np.linalg.norm(np.diff(np.r_[mid,mid[:1]],axis=0),axis=1))]
        for i in range(K+1):
            for j in range(5): V.append(R[i%K,j]); uv.append((seg[i]/width,j/4))
        for i in range(K): FF+=[[i*5+j,i*5+j+1,i*5+5+j+1,i*5+5+j] for j in range(4)]
        V=np.array(V); s.parts.append(part('sash',V,FF,s.nearW(V),'sash',uv=np.array(uv)))
    def headband(s,mat='band',col=RED,z=None,h=.034,tail=True):
        H=s.H; e=H.V[[i for f in H.group('helper-l-eye') for i in f]].mean(0); z=z or e[2]+.062; n=48; th=np.linspace(0,2*np.pi,n+1); V=[];F=[];uv=[]
        c=np.array([0,H.head['head'][1]-.02,z]); 
        P=H.V[H.body]; 
        for i,a in enumerate(th):
            d=np.array([np.cos(a),np.sin(a),0]); 
            for j in range(3):
                zz=z+(j/2-.5)*h-np.sin(a)*.012; Q=P[abs(P[:,2]-zz)<.018]; r=np.max((Q-c)[:,:2]@d[:2]); V.append(c+d*(r+.012)+[0,0,zz-z]); uv.append((i/n*13,j/2))
        for i in range(n): F+=[[i*3+j,i*3+3+j,i*3+3+j+1,i*3+j+1] for j in range(2)]
        s.parts.append(part('band',V,F,None,mat,np.tile(col,(len(V),1)),rigid='head',uv=np.array(uv)))
        if tail: # 腦後綁結垂下的紅布
            bk=np.array([-.05,c[1]+.115,z-.005]); V=[];F=[]
            for q,(dx,ln) in enumerate(((-.03,.2),(.015,.15))):
                b=len(V)
                for k in range(7):
                    t=k/6; p=bk+np.array([dx*t*1.6,.03*np.sin(t*2.4)+.012,-ln*t]); w=.02+.014*t; V+=[p+[-w,0,0],p+[w,.004,0]]
                F+=[[b+k*2,b+k*2+1,b+k*2+3,b+k*2+2] for k in range(6)]
            s.parts.append(part('knot',V,F,None,'cloth',np.tile(col,(len(V),1)),rigid='head'))
        s.bandz=z; s.bandc=c
    def feathers(s,spec):
        """長尾羽：深淺相間的橫紋。spec: (x偏移, 長度, 左右傾, 往後傾)"""
        V=[];F=[];c=[]; base=s.bandc+np.array([0,.105,-.01])
        for x,L,sx,bk in spec:
            K=44; b=len(V); d=norm([sx,bk,1])
            for k in range(K):
                t=k/(K-1); p=base+np.array([x,0,0])+d*L*t+np.array([0,.09*t*t*L/.5,0]); w=.017*np.sin(np.pi*min(1,t*.93+.09))**.55*(1-.25*t)+.0015
                st=(k%6)<2; co=np.array(C('#2a1a12') if st else C('#a98a63'))*(1.0)
                V+=[p+[-w,0,0],p+[0,-.005,0],p+[w,0,0],p+[0,.005,0]]; c+=[co,C('#e8dcc2') if k<34 else co,co,co]
            for k in range(K-1): F+=[[b+k*4+j,b+k*4+(j+1)%4,b+k*4+4+(j+1)%4,b+k*4+4+j] for j in range(4)]
        s.parts.append(part('feather',V,F,None,'feather',np.array(c),rigid='head'))
    def haircap(s,col='#120d0b',back=.10,off=.014):
        H=s.H; V=H.V; hd=s.wb(['head','neck03','neck02','neck01']); z=s.bandz if hasattr(s,'bandz') else H.head['head'][2]+.1; cy=H.head['head'][1]-.02
        front=V[:,1]-cy; hair=(hd>.5)&((V[:,2]>z+.012)|((front>.0)&(V[:,2]>z-.09+(front<.045)*.05))|((front>.03)&(V[:,2]>z-.05-back)))
        ear=abs(V[:,0])>.082; hair&=~(ear&(V[:,2]<z-.0)&(front<.05))
        p=s.shell('hair',hair,lambda P,i:off+.004*np.sin(P[:,0]*170+P[:,2]*60)+.006*(P[:,2]<z-.06),it=3,mat='hair',col=C(col))
        W=np.zeros_like(p['W']); p['W']=None; p['rigid']='head'
    def necklace(s,col=WHITE,z=None):
        nz=s.H.head['neck01'][2]+.0; th=np.linspace(0,2*np.pi,34,endpoint=False); V=[];F=[]
        for i,a in enumerate(th):
            d=np.array([np.cos(a),np.sin(a)]); q=np.array([d[0]*.078,s.H.head['neck01'][1]-.012+d[1]*.07,nz+.028+d[1]*.032]); b=len(V)
            r=.0085; V+=[q+np.array(o)*r for o in ((1,0,0),(-1,0,0),(0,1,0),(0,-1,0),(0,0,1),(0,0,-1))]; F+=[[b+x for x in t] for t in ((0,2,4),(2,1,4),(1,3,4),(3,0,4),(2,0,5),(1,2,5),(3,1,5),(0,3,5))]
        V=np.array(V); s.parts.append(part('beads',V,F,s.nearW(V),'bead',np.tile(col,(len(V),1))))
    # ---------- 三套服裝 ----------
    def leggings(s,col=RED,z0=.13,z1=.8,off=.018):
        w=s.wb(['upperleg01','upperleg02','lowerleg01','lowerleg02']); z=s.H.V[:,2]
        return s.shell('leg',(w>.55)&(z>z0)&(z<z1),lambda P,i:off+.010*ss(.55,.2,P[:,2]),it=7,col=col,mat='weave')
    def amis(s):
        H=s.H; hip=H.head['spine05'][2]; wa=hip+.09
        s.top(); s.leggings()
        cols=[GREEN,GREEN,ORANGE,BLUE,RED,GREEN,BLUE,CREAM]
        for sg,S in ((1,'L'),(-1,'R')):
            for z,L in ((.55,.16),(.335,.155)):
                cx=s.H.V[s.H.body][(abs(s.H.V[s.H.body][:,2]-z)<.03)&(s.H.V[s.H.body][:,0]*sg>.02)][:,0]; cx=(cx.min()+cx.max())/2 if len(cx) else .12*sg
                r=s.ring(z,.012,('leg',),52,cx=cx,xr=(0.0,.5) if sg>0 else (-.5,0.0)); s.strands(f'lt{S}{z}',r,L,[BLUE,ORANGE,GREEN,RED],4,flare=.035)
        W=lambda V:s.hipW(V,wa-.26,wa)
        # 裙身：紅底，兩層流蘇
        n=64; r0,N=s.ring(wa-.03,.02,('skin','top'),n,dz=.06); V=[];F=[]; m=8
        for j in range(m):
            t=j/(m-1); P=r0+N*(.055*np.sin(t*1.3)); P[:,2]=wa-.02-.25*t; V+=list(P)
        for j in range(m-1): F+=[[j*n+i,j*n+(i+1)%n,(j+1)*n+(i+1)%n,(j+1)*n+i] for i in range(n)]
        V=np.array(V); s.parts.append(part('skirt',V,F,W(V),'weave',np.tile(RED,(len(V),1))))
        for z,o,L in ((wa-.04,.03,.125),(wa-.2,.075,.15)):
            r=s.ring(wa-.03,o,('skin','top'),150,dz=.06); r[0][:,2]=z; s.strands(f'sk{z:.2f}',r,L,cols,5,w=.0125,flare=.03,W=W)
        s.band('waist',wa-.015,wa+.105,.012,('skin','top'),WHITE,'cloth')
        s.band('rope',wa-.045,wa+.0,.024,('skin','top'),lambda V,th:np.array([(GREEN if int((a+z*30)*4.2)%3 else (ORANGE if int(a*9)%2 else RED)) for a,z in zip(np.tile(th,5),V[:,2]-wa)]),'yarn',bulge=.014)
        s.sash(); s.headband(); s.haircap(back=.12)
        s.feathers([(0,.52,-.10,.18),(.02,.46,.16,.24),(-.025,.44,-.34,.26),(.035,.38,.42,.28),(-.04,.36,-.58,.3)] if s.hero else [(0,.42,-.1,.2)])
        s.necklace()
    def plain(s):
        H=s.H; wa=H.head['spine05'][2]+.09; s.top(sleeve=.52,cuff=False,wide=.03)
        s.kilt(wa,.36,C('#2b2320'),C('#4a3626')); s.headband(mat='cloth'); s.haircap(back=.09)
        if s.hero: s.cape(C('#5a1a1c'))
    def kilt(s,wa,L,c1,c2,mat='cloth',belt=C('#6b4a2c')):
        n=72; r0,N=s.ring(wa-.03,.018,('skin','top'),n,dz=.06); V=[];F=[];c=[]; m=9; r0=r0+N*.012; th=np.arange(n)
        for j in range(m):
            t=j/(m-1); P=r0+N*(.10*np.sin(t*1.2)+.009*t*np.sin(th*1.4)[:,None]); P[:,2]=wa-.01-L*t+.008*np.sin(th*.9)*t; V+=list(P); c+=[np.array(c1) if j<m-2 else np.array(c2)]*n
        for j in range(m-1): F+=[[j*n+i,j*n+(i+1)%n,(j+1)*n+(i+1)%n,(j+1)*n+i] for i in range(n)]
        V=np.array(V); s.parts.append(part('kilt',V,F,s.hipW(V,wa-L*1.05,wa),mat,np.array(c))); s.band('belt',wa-.03,wa+.03,.02,('skin','top'),belt,'yarn',bulge=.01)
    def cape(s,col):
        """披在背後的布，給頭目和小兵區分"""
        H=s.H; nz=H.head['clavicle.L'][2]+.035; V=[];F=[]; n=15;m=14; P=np.concatenate([p['V'] for p in s.parts if p['name'] in ('skin','top')])
        for j in range(m):
            t=j/(m-1); z=nz-.02-t*.78
            for i in range(n):
                u=(i/(n-1)-.5)*2; x=u*(.185+.10*t); Q=P[(abs(P[:,0]-x*.8)<.05)&(abs(P[:,2]-max(z,.95))<.06)]; y=(Q[:,1].max() if len(Q) else .12)+.02+.10*t+.014*np.sin(u*9)*t*2; y-=.09*abs(u)**3*(1-t); V.append([x,y,z-.02*abs(u)])
        F=[[j*n+i,j*n+i+1,(j+1)*n+i+1,(j+1)*n+i] for j in range(m-1) for i in range(n-1)]
        V=np.array(V); W=s.nearW(V,12); k=ss(nz-.1,nz-.75,V[:,2])[:,None]; sp=np.zeros_like(W); sp[:,BI['spine03']]=1; s.parts.append(part('cape',V,F,W*(1-k)+sp*k,'cloth',np.tile(col,(len(V),1))))
    def foe(s):
        H=s.H; wa=H.head['spine05'][2]+.09; cl=C('#50585c'); s.top(sleeve=.30,cuff=False,col=cl,wide=.02,mat='hemp')
        s.kilt(wa,.40,cl,C('#3a4145'),mat='hemp',belt=C('#8a7a5e'))
        w=s.wb(['lowerarm01','lowerarm02']); s.shell('bracer',(w>.6)&(s.al>.62)&(s.al<.93),.009,it=3,col=C('#54402f'),mat='hide')
        w=s.wb(['lowerleg01','lowerleg02']); z=H.V[:,2]; s.shell('wrap',(w>.6)&(z>.12)&(z<.42),.009,it=4,col=C('#4d4a45'),mat='hemp')
        s.headband(mat='hemp',col=C('#5f6a72'),h=.05); s.haircap(col='#1c1816',back=.13)
        if s.hero: s.cape(C('#2d2620'))
