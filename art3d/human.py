"""寫實人物：MakeHuman 的 CC0 人體 + 自己做的骨架計算、姿勢和衣服。單位公尺，面向 -Y，左手邊是 +X。"""
import json, os, numpy as np
D='./makehuman/makehuman/data/'
rng=np.random.default_rng(7)

# ---------- 讀人體 ----------
def load_obj():
    v=[];uv=[];f=[];fuv=[];fg=[];g=''
    for ln in open(D+'3dobjs/base.obj'):
        if ln.startswith('v '): v.append([float(x) for x in ln.split()[1:4]])
        elif ln.startswith('vt '): uv.append([float(x) for x in ln.split()[1:3]])
        elif ln.startswith('g '): g=ln.split()[1]
        elif ln.startswith('f '):
            p=[q.split('/') for q in ln.split()[1:]]; f.append([int(q[0])-1 for q in p]); fg.append(g)
    return np.array(v),f,np.array(fg)
RAW,FACES,FG=load_obj()
def target(name,w,V):
    for ln in open(D+'targets/'+name+'.target'):
        if ln[0]=='#' or not ln.strip(): continue
        a=ln.split(); V[int(a[0])]+=w*np.array([float(x) for x in a[1:4]])
SK=json.load(open(D+'rigs/default.mhskel')); BONES=SK['bones']; JOINTS=SK['joints']
ORDER=[]
def _walk(p):
    for b,x in BONES.items():
        if x['parent']==p: ORDER.append(b); _walk(b)
_walk(None)
BI={b:i for i,b in enumerate(ORDER)}
WTS=json.load(open(D+'rigs/default_weights.mhw'))['weights']

def norm(a): a=np.asarray(a,float); return a/(np.linalg.norm(a)+1e-12)
def rot(axis,deg):
    a=norm(axis); t=np.radians(deg); K=np.array([[0,-a[2],a[1]],[a[2],0,-a[0]],[-a[1],a[0],0]])
    return np.eye(3)+np.sin(t)*K+(1-np.cos(t))*K@K
def rotmin(a,b):
    a=norm(a);b=norm(b);c=np.cross(a,b);s=np.linalg.norm(c);d=a@b
    if s<1e-8: return np.eye(3) if d>0 else rot(np.cross(a,[1,0,.01]),180)
    return rot(c,np.degrees(np.arctan2(s,d)))
def aff(R,frm,to): M=np.eye(4); M[:3,:3]=R; M[:3,3]=np.asarray(to)-R@np.asarray(frm); return M
def ap(M,p): return M[:3,:3]@np.asarray(p)+M[:3,3]

class Human:
    def __init__(s,muscle=1.0,thin=0.0,old=0.0,scale=1.0):
        V=RAW.copy()
        target('macrodetails/asian-male-young',1-old,V)
        if old: target('macrodetails/asian-male-old',old,V)
        age='young'
        m=muscle
        for mus,wm in (('maxmuscle',m),('averagemuscle',1-m)):
            for we,ww in (('averageweight',1-thin),('minweight',thin)):
                if wm*ww>0: target(f'macrodetails/universal-male-{age}-{mus}-{we}',wm*ww,V)
        V=np.stack([V[:,0],-V[:,2],V[:,1]],1)*0.1
        body=np.unique([i for f,g in zip(FACES,FG) if g=='body' for i in f])
        z0=V[body,2].min(); V[:,2]-=z0; h=V[body,2].max(); V*=1.74*scale/h
        s.V=V; s.body=body
        W=np.zeros((len(V),len(ORDER)))
        for b,l in WTS.items():
            for i,w in l: W[i,BI[b]]+=w
        t=W.sum(1); W[t==0,BI['spine03']]=1; s.W=W/W.sum(1,keepdims=True)
        s.J={k:V[i].mean(0) for k,i in JOINTS.items()}
        s.head={b:s.J[BONES[b]['head']] for b in ORDER}; s.tail={b:s.J[BONES[b]['tail']] for b in ORDER}
        s.bf=[f for f,g in zip(FACES,FG) if g=='body']
        s.group=lambda n:[f for f,g in zip(FACES,FG) if g==n]
        for S,sg in (('L',1),('R',-1)):
            w=s.head[f'wrist.{S}']; k=[s.head[f'finger{i}-1.{S}'] for i in (2,3,4,5)]
            d=norm((k[1]+k[2])/2-w); ax=norm(k[0]-k[3]); ax=norm(ax-d*(ax@d)); pn=np.cross(ax,d)*sg
            # 掌心方向：拇指那一側
            if (s.tail[f'finger1-3.{S}']-w)@pn<0: pn=-pn
            setattr(s,'hand'+S,dict(d=d,ax=ax,pn=pn,w=w,grip=w+d*0.085+pn*0.028))
    # ---------- 姿勢 ----------
    def pose(s,p):
        G={}; I=np.eye(3)
        R=p.get('rot',{}); root=np.array(p.get('root',[0,0,0.])); 
        legs=p.get('legs',{}); arms=p.get('arms',{}); curl=p.get('curl',{'L':1,'R':1})
        def par(b): q=BONES[b]['parent']; return G[q] if q else aff(I,[0,0,0],root)
        done={}
        for b in ORDER:
            P=par(b); h=s.head[b]; S=b[-1]
            base=b.split('.')[0]
            if base=='upperleg01' and S in legs: s._ik(G,P,('upperleg01','upperleg02','lowerleg01','lowerleg02','foot'),S,legs[S][0],legs[S][1],done); 
            if base=='upperarm01' and S in arms:
                a=arms[S]; s._arm(G,P,S,a,done)
            if b in done: G[b]=done[b]; 
            else:
                r=R.get(b,I); 
                if base.startswith('finger') and '-' in base:
                    H=getattr(s,'hand'+S); n=int(base[6]); c=curl.get(S,0); th=n==1
                    axis=np.cross(H['d'],H['pn']); r=rot(axis,c*(58 if not th else 22)) if not th else rot(H['d'],0)
                    if th: r=rot(np.cross(H['d'],H['pn']),c*20)
                G[b]=P@aff(r,h,h)
            if base=='foot' and S in legs and len(legs[S])>2: G[b]=aff(rot([1,0,0],legs[S][2])@rot([0,0,1],legs[S][3] if len(legs[S])>3 else 0),h,ap(G[b],h))
        M=np.stack([G[b] for b in ORDER]); s.G=G; return M
    def _ik(s,G,P,ch,S,tgt,pole,done):
        a,b,c=[s.head[f'{x}.{S}'] for x in (ch[0],ch[2],ch[4])]; tgt=np.asarray(tgt,float); a1=ap(P,a)
        l1=np.linalg.norm(b-a); l2=np.linalg.norm(c-b); v=tgt-a1; d=min(np.linalg.norm(v),(l1+l2)*0.9995); u=norm(v); tgt=a1+u*d
        x=(l1*l1-l2*l2+d*d)/(2*d); h=np.sqrt(max(l1*l1-x*x,0)); pole=np.asarray(pole,float); q=norm(pole-u*(pole@u)); b1=a1+u*x+q*h
        R0=P[:3,:3]; R1=rotmin(R0@(b-a),b1-a1)@R0; R2=rotmin(R1@(c-b),tgt-b1)@R1
        done[f'{ch[0]}.{S}']=done[f'{ch[1]}.{S}']=aff(R1,a,a1); done[f'{ch[2]}.{S}']=done[f'{ch[3]}.{S}']=aff(R2,b,b1)
        return R2,b1,tgt
    def _arm(s,G,P,S,a,done):
        """a: grip 位置、shaft 方向（拇指朝向）、pole 手肘方向；沒有 shaft 時手順著前臂"""
        H=getattr(s,'hand'+S); ch=('upperarm01','upperarm02','lowerarm01','lowerarm02','wrist'); g=np.asarray(a['grip'],float); pole=a.get('pole',[0,1,-1])
        w=g.copy()
        for _ in range(4):
            R2,b1,t=s._ik(G,P,ch,S,w,pole,done)
            if 'shaft' not in a: RH=R2
            else:
                sh=norm(a['shaft']); fd=norm(t-b1); fd=fd-sh*(fd@sh)*0.96; fd=norm(fd); fd=norm(fd-sh*(fd@sh))
                A=np.stack([H['d'],H['ax'],np.cross(H['d'],H['ax'])],1); B=np.stack([fd,sh,np.cross(fd,sh)],1); RH=B@A.T
            w=g-RH@(H['grip']-H['w'])
        R2,b1,t=s._ik(G,P,ch,S,w,pole,done)
        done[f'wrist.{S}']=aff(RH,H['w'],t)
        # 前臂跟著轉一半，手腕才不會擰住
        rel=RH@R2.T; ax=norm(t-b1); ang=np.arctan2(ax@np.array([rel[2,1]-rel[1,2],rel[0,2]-rel[2,0],rel[1,0]-rel[0,1]])/2,(np.trace(rel)-1)/2)
        done[f'lowerarm02.{S}']=aff(rot(ax,np.degrees(ang)*0.5)@R2,s.head[f'lowerarm01.{S}'],b1)
    def skin(s,M,V,W):
        A=np.einsum('vb,bij->vij',W,M[:,:3,:]); return np.einsum('vij,vj->vi',A[:,:,:3],V)+A[:,:,3]
