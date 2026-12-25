"""部落建築：竹、木、茅草。單位公尺，正面朝 -Y。"""
import math, numpy as np
from stage import *; from human import rot, norm
R=np.random.default_rng(11)
class Geo:
    def __init__(s): s.b={}
    def add(s,mat,V,F,col):
        g=s.b.setdefault(mat,[[],[],[],0]); V=np.asarray(V,float); g[0].append(V); g[1]+=[[i+g[3] for i in f] for f in F]; g[2].append(np.tile(np.asarray(col,float),(len(V),1)) if np.ndim(col)==1 else np.asarray(col)); g[3]+=len(V)
    def build(s,sc,mats,name='b'):
        return [mesh(sc,f'{name}_{m}',np.concatenate(g[0]),g[1],mats[m],np.concatenate(g[2]),smooth=m not in ('straw','plank','rock')) for m,g in s.b.items()]
    def tube(s,mat,a,b,r,col,n=7,r2=None,nodes=0):
        a=np.array(a,float);b=np.array(b,float);d=norm(b-a);x=norm(np.cross(d,[.13,.31,.94]));y=np.cross(d,x);L=np.linalg.norm(b-a);r2=r if r2 is None else r2
        ts=[0,1]; 
        if nodes: 
            for k in range(1,max(2,int(L/nodes))): t=k/max(2,int(L/nodes)); ts+=[t-.012/L,t,t+.012/L]
        ts=sorted(ts); V=[];F=[];c=[]
        for t in ts:
            q=r+(r2-r)*t; isn=nodes and 0<t<1 and any(abs(t-k/max(2,int(L/nodes)))<1e-6 for k in range(1,max(2,int(L/nodes)))); q*=1.16 if isn else 1
            V+=[a+(b-a)*t+(x*np.cos(w)+y*np.sin(w))*q for w in np.linspace(0,2*np.pi,n,endpoint=False)]; c+=[np.array(col)*(.62 if isn else 1)]*n
        m=len(ts)
        for j in range(m-1): F+=[[j*n+i,j*n+(i+1)%n,(j+1)*n+(i+1)%n,(j+1)*n+i] for i in range(n)]
        F+=[list(range(n))[::-1],[(m-1)*n+i for i in range(n)]]; s.add(mat,V,F,np.array(c))
    def box(s,mat,c,h,col,Rm=np.eye(3)):
        V=[np.array(c)+Rm@(np.array(h)*[a,b,d]) for a in(-1,1) for b in(-1,1) for d in(-1,1)]; s.add(mat,V,[[0,1,3,2],[4,6,7,5],[0,4,5,1],[2,3,7,6],[0,2,6,4],[1,5,7,3]],col)
    def straw(s,P,D,N,L,w,cols,mat='straw'):
        """茅草：一大把細長草葉。P 根部, D 下垂方向, N 法線"""
        n=len(P); t=np.cross(D,N); t/=np.linalg.norm(t,axis=1,keepdims=True)+1e-9; L=np.asarray(L).reshape(-1,1); k=R.integers(0,len(cols),n); c=np.array(cols)[k]*R.uniform(.65,1.25,(n,1))
        a=P-t*w; b=P+t*w; mid=P+D*L*.55+N*.012; e=P+D*L-N*.01+R.normal(0,.012,(n,3)); V=np.stack([a,b,mid+t*w*.8,mid-t*w*.8,e],1).reshape(-1,3); base=np.arange(n)*5
        F=[[i,i+1,i+2,i+3] for i in base]+[[i+3,i+2,i+4] for i in base]; C5=np.repeat(c,5,0); C5[4::5]*=1.12; C5[0::5]*=.7;C5[1::5]*=.7; s.add(mat,V,F,C5)
def tcol(t,foe): 
    return ([C2('#5f5a50'),C2('#77705f'),C2('#4a463f'),C2('#8a826e')] if foe else [C2('#857048'),C2('#9d8657'),C2('#67543a'),C2('#b09a6c')])
C2=lambda h:np.array([(int(h[i:i+2],16)/255)**2.2 for i in (1,3,5)])
BAM=C2('#a08648'); BAM2=C2('#7d8055'); WOOD=C2('#5d4128'); DWOOD=C2('#3a2a1c'); FBAM=C2('#7b7563'); 
def roof_quad(g,A,B,Cc,Dd,foe,dens=520,L=.34,over=.10):
    """A-B 屋脊，D-C 屋簷。鋪好幾層茅草，屋簷留下參差的草尾"""
    A,B,Cc,Dd=[np.array(p,float) for p in (A,B,Cc,Dd)]; dn=norm((Dd+Cc)/2-(A+B)/2); n=norm(np.cross(Cc-Dd,dn)); n=n if n[2]>0 else -n; ln=np.linalg.norm((Dd+Cc)/2-(A+B)/2); wd=np.linalg.norm(Cc-Dd)
    g.add('under',[A-n*.03,B-n*.03,Cc-n*.03,Dd-n*.03],[[0,1,2,3]],tcol(0,foe)[2]*.5)
    rows=max(3,int(ln/.13))
    for j in range(rows+1):
        t=j/rows*.98; m=int(dens*.13*(np.linalg.norm(B-A)*(1-t)+wd*t)*1.05)+3; u=R.random(m); tt=np.clip(t+R.normal(0,.012,m),0,1)[:,None]; u=u[:,None]; P=(A*(1-u)+B*u)*(1-tt)+(Dd*(1-u)+Cc*u)*tt+n*(.02+R.random((m,1))*.03)
        D=dn+R.normal(0,.09,(m,3))+n*.02; D/=np.linalg.norm(D,axis=1,keepdims=True); g.straw(P,D,np.tile(n,(m,1)),R.uniform(L*.75,L*1.25,m)*(1 if j<rows else over/L+.45),.0085,tcol(0,foe))
def ridge(g,a,b,foe):
    a=np.array(a,float);b=np.array(b,float);L=np.linalg.norm(b-a);m=int(L*260); 
    for sg in (-1,1):
        u=R.random((m,1)); P=a+(b-a)*u+[0,0,.045]; d=np.cross(norm(b-a),[0,0,1])*sg; D=norm(d*.8+[0,0,-.75])+R.normal(0,.08,(m,3)); g.straw(P,D/np.linalg.norm(D,axis=1,keepdims=True),np.tile(norm([d[0],d[1],1.]),(m,1)),R.uniform(.24,.38,m),.009,tcol(0,foe))
    c=FBAM if foe else BAM
    for k in range(int(L/.38)+1):
        p=a+(b-a)*(k/max(1,int(L/.38))); d=np.cross(norm(b-a),[0,0,1]); g.tube('wood',p+d*.17+[0,0,-.10],p-d*.05+[0,0,.12],.014,c*.8,5); g.tube('wood',p-d*.17+[0,0,-.10],p+d*.05+[0,0,.12],.014,c*.8,5)
    g.tube('wood',a-norm(b-a)*.08+[0,0,.075],b+norm(b-a)*.08+[0,0,.075],.022,c,6)
def hip(g,w,d,ze,zr,rl,foe,y0=0,dens=520):
    """四坡屋頂 w寬 d深 ze簷高 zr脊高 rl脊長"""
    a=(-rl/2,y0,zr);b=(rl/2,y0,zr); f=[(-w/2,y0-d/2,ze),(w/2,y0-d/2,ze),(w/2,y0+d/2,ze),(-w/2,y0+d/2,ze)]
    roof_quad(g,a,b,f[1],f[0],foe,dens); roof_quad(g,b,a,f[3],f[2],foe,dens*.6); roof_quad(g,b,b,f[2],f[1],foe,dens); roof_quad(g,a,a,f[0],f[3],foe,dens); ridge(g,a,b,foe)
def wall(g,a,b,h,foe,gap=.062,z0=0,skip=None):
    a=np.array([*a,z0],float);b=np.array([*b,z0],float);L=np.linalg.norm(b-a);c=FBAM if foe else BAM
    for k in range(int(L/gap)+1):
        u=k*gap/L; 
        if u>1 or (skip and skip[0]<u<skip[1]): continue
        p=a+(b-a)*u+R.normal(0,.004,3)*[1,1,0]; g.tube('bamboo',p,p+[0,0,h*R.uniform(.98,1.02)],gap*.47,c*R.uniform(.7,1.15)*(BAM2/BAM if R.random()<.2 and not foe else 1),6,nodes=.3)
    for z in (.25,.8):
        for s0,s1 in ([(0,1)] if not skip else [(0,skip[0]),(skip[1],1)]): g.tube('wood',a+(b-a)*s0+[0,0,h*z],a+(b-a)*s1+[0,0,h*z],.02,DWOOD,5)
def post(g,x,y,h,r=.06,z=0,foe=False): g.tube('wood',(x,y,z),(x+R.normal(0,.01),y,z+h),r,(WOOD if not foe else C2('#4a443b'))*R.uniform(.8,1.1),8,r*.85)
def jar(g,x,y,s=1,col='#7a4a2e'):
    pr=[(0,.06),(.04,.11),(.12,.15),(.2,.135),(.26,.075),(.29,.09),(.285,.07),(.2,.05)]; n=14; V=[[x+np.cos(a)*r*s,y+np.sin(a)*r*s,z*s] for z,r in pr for a in np.linspace(0,2*np.pi,n,endpoint=False)]; g.add('clay',V,[[j*n+i,j*n+(i+1)%n,(j+1)*n+(i+1)%n,(j+1)*n+i] for j in range(len(pr)-1) for i in range(n)],C2(col))
def dirt(g,rx,ry,col='#6b5636',y=0):
    pass
def fire(g,x,y):
    for a in np.linspace(0,2*np.pi,9,endpoint=False): blob(g,'rock',(x+np.cos(a)*.2,y+np.sin(a)*.2,.04),.07,C2('#6d675e'))
    for a in (0,1.1,2.2): g.tube('wood',(x-.15*np.cos(a),y-.15*np.sin(a),.04),(x+.15*np.cos(a),y+.15*np.sin(a),.09),.025,DWOOD*.6,6)
    for k in range(9): 
        p=np.array([x+R.normal(0,.045),y+R.normal(0,.045),.08]); h=R.uniform(.14,.34); w=R.uniform(.03,.055); g.add('flame',[p+[-w,0,0],p+[w,0,0],p+[w*.7,0,h*.4],p+[R.normal(0,.02),0,h],p+[-w*.8,0,h*.45]],[[0,1,2,3,4]],[1,.4,.05])
def blob(g,mat,p,r,col,sq=(1,1,.75),seed=None,sub=1,rough=.22):
    t=(1+5**.5)/2; v=[norm(q) for q in [(-1,t,0),(1,t,0),(-1,-t,0),(1,-t,0),(0,-1,t),(0,1,t),(0,-1,-t),(0,1,-t),(t,0,-1),(t,0,1),(-t,0,-1),(-t,0,1)]]
    f=[(0,11,5),(0,5,1),(0,1,7),(0,7,10),(0,10,11),(1,5,9),(5,11,4),(11,10,2),(10,7,6),(7,1,8),(3,9,4),(3,4,2),(3,2,6),(3,6,8),(3,8,9),(4,9,5),(2,4,11),(6,2,10),(8,6,7),(9,8,1)]
    for _ in range(sub):
        nf=[];ca={}
        def mid(a,b):
            k=(min(a,b),max(a,b))
            if k not in ca: v.append(norm(v[a]+v[b])); ca[k]=len(v)-1
            return ca[k]
        for a,b,c in f: x,y,z=mid(a,b),mid(b,c),mid(c,a); nf+=[(a,x,z),(b,y,x),(c,z,y),(x,y,z)]
        f=nf
    V=np.array(v); V=V*(1+R.normal(0,rough,(len(V),1))*(.5 if sub>1 else 1)); g.add(mat,V*r*np.array(sq)+np.array(p),[list(q) for q in f],col)
def flag(g,x,y,z,foe):
    g.tube('bamboo',(x,y,z),(x,y,z+1.0),.018,FBAM if foe else BAM,6,nodes=.25); c=C2('#3f4c56') if foe else C2('#a5181c'); V=[];F=[]
    for i in range(9):
        for j in range(4): u=i/8; V.append([x+.02+u*.5,y+.05*np.sin(u*6)*u,z+.98-j/3*.28*(1-.35*u)-.10*u*u])
    F=[[i*4+j,i*4+j+1,i*4+5+j,i*4+4+j] for i in range(8) for j in range(3)]; g.add('cloth',V,F,c)

def b_main(g,foe):
    # 集會所：開放式大屋，高起的竹臺，粗柱
    for x in (-1.35,-.45,.45,1.35):
        for y in (-.85,.85): post(g,x,y,1.35,.075,foe=foe)
    for x in (-1.2,1.2): post(g,x,0,2.1,.08,foe=foe)
    c=FBAM if foe else BAM
    for k in range(44): x=-1.42+k*2.84/43; g.tube('bamboo',(x,-.92,.30),(x,.92,.30),.03,c*R.uniform(.7,1.1),6,nodes=.45)
    for y in (-.85,0,.85): g.tube('wood',(-1.5,y,.24),(1.5,y,.24),.045,DWOOD,6)
    wall(g,(-1.38,.86),(1.38,.86),1.0,foe,z0=.3); wall(g,(-1.4,-.0),(-1.4,.86),1.0,foe,z0=.3); wall(g,(1.4,0),(1.4,.86),1.0,foe,z0=.3)
    wall(g,(-1.38,-.88),(-.5,-.88),.34,foe,z0=.3); wall(g,(.5,-.88),(1.38,-.88),.34,foe,z0=.3)
    for k in range(3): g.box('plank',(0,-1.02-.14*k,.24-.09*k),(.36,.07,.025),WOOD*.9)
    hip(g,3.5,2.5,1.22,2.62,1.5,foe,dens=620); flag(g,1.45,-1.05,.9 if False else 1.25,foe) if False else flag(g,.75,0,2.55,foe)
    jar(g,-1.65,-1.05,1.1); jar(g,-1.38,-1.22,.8,'#8a5a38'); 
    for x in (-1.72,1.72): torch(g,x,-1.2)
    for k in range(4): g.tube('wood',(1.55+k*.05,-.95,0),(1.38+k*.05,-.86,1.25),.012,WOOD,5)
def torch(g,x,y):
    g.tube('wood',(x,y,0),(x,y,.95),.03,DWOOD,7); g.tube('straw',(x,y,.88),(x,y,1.05),.055,C2('#5a4526'),8)
    for k in range(7): p=np.array([x+R.normal(0,.02),y-.02,1.02]); h=R.uniform(.12,.28); w=.035; g.add('flame',[p+[-w,0,0],p+[w,0,0],p+[w*.7,0,h*.4],p+[R.normal(0,.015),0,h],p+[-w*.8,0,h*.45]],[[0,1,2,3,4]],[1,.4,.05])
def b_house(g,foe):
    w,d=1.7,1.25; 
    for x in (-w/2,w/2):
        for y in (-d/2,d/2): post(g,x,y,.95,.05,foe=foe)
    wall(g,(-w/2,-d/2),(w/2,-d/2),.85,foe,skip=(.36,.62)); wall(g,(-w/2,-d/2),(-w/2,d/2),.85,foe); wall(g,(w/2,-d/2),(w/2,d/2),.85,foe)
    g.box('plank',(0,d/2-.3,.4),(w/2-.05,.01,.4),np.array([.004,.003,.002])); hip(g,2.25,1.85,.80,1.72,.95,foe)
    jar(g,.62,-.86,.8); g.box('plank',(-.62,-.80,.12),(.2,.09,.02),WOOD); 
    for x in (-.75,-.5): g.tube('wood',(x,-.8,0),(x,-.8,.12),.02,WOOD,5)
def b_range(g,foe):
    for x in (-1.05,-.2):
        for y in (-.1,.65): post(g,x,y,.98,.045,foe=foe)
    wall(g,(-1.05,.66),(-.2,.66),.8,foe); wall(g,(-1.06,-.1),(-1.06,.66),.8,foe); hip(g,1.45,1.3,.86,1.55,.5,foe,y0=.28) if False else None
    h=Geo(); 
    a=(-.95,.28,1.5);b=(-.3,.28,1.5); f=[(-1.35,-.37,.86),(.1,-.37,.86),(.1,.93,.86),(-1.35,.93,.86)]
    roof_quad(g,a,b,f[1],f[0],foe); roof_quad(g,b,a,f[3],f[2],foe,300); roof_quad(g,b,b,f[2],f[1],foe); roof_quad(g,a,a,f[0],f[3],foe); ridge(g,a,b,foe)
    for x,y in ((.55,.45),(1.0,-.05)): # 草靶
        n=26
        for q,(r0,col) in enumerate(((.33,C2('#c3a35d')),(.24,C2('#eadfc4')),(.16,C2('#3f4c56') if foe else C2('#a5181c')),(.07,C2('#efe6d0')))):
            dd=norm([-.35,-1,.18]); X=norm(np.cross(dd,[0,0,1])); Yv=np.cross(X,dd); c0=np.array([x,y,.62])+dd*(.06+.004*q); V=[c0]+[c0+(X*np.cos(t)+Yv*np.sin(t))*r0 for t in np.linspace(0,2*np.pi,n,endpoint=False)]; g.add('cloth' if q else 'mat',V,[[0,i+1,(i+1)%n+1] for i in range(n)],col)
        c0=np.array([x,y,.62]); g.tube('mat',c0+norm([-.35,-1,.18])*.05,c0-norm([-.35,-1,.18])*.07,.33,C2('#a4864a'),22)
        for s0 in (-.22,.22): g.tube('wood',(x+s0,y-.02,0),(x+s0*.6,y+.05,.98),.025,WOOD,6)
        g.tube('wood',(x,y+.45,0),(x,y+.05,.9),.025,WOOD,6)
        for k in range(2): p=np.array([x+R.normal(0,.09),y,.62+R.normal(0,.09)]); dd=norm([-.35,-1,.25]); g.tube('wood',p,p+dd*.42,.007,C2('#cbb98d'),4)
    g.tube('wood',(-.95,-.3,.42),(-.3,-.3,.42),.018,WOOD,5)
    for x in (-.95,-.3): g.tube('wood',(x,-.3,0),(x,-.3,.45),.02,WOOD,5)
    for x in (-.82,-.62,-.45): g.tube('wood',(x,-.36,.03),(x+.05,-.28,.85),.012,BAM*.8,5)
def b_tower(g,foe):
    c=FBAM if foe else BAM; H=2.35; B=.62;T=.46
    P=[((sx*B,sy*B,0),(sx*T,sy*T,H+.75)) for sx in(-1,1) for sy in(-1,1)]
    for a,b in P: g.tube('wood',a,b,.055,WOOD if not foe else C2('#4a443b'),8,.045)
    at=lambda sx,sy,z:np.array([sx*(B+(T-B)*z/(H+.75)),sy*(B+(T-B)*z/(H+.75)),z])
    for (s1,s2) in (((-1,-1),(1,-1)),((1,-1),(1,1)),((-1,-1),(-1,1)),((-1,1),(1,1))):
        for z in (.15,1.15): g.tube('bamboo',at(*s1,z),at(*s2,z+1.0),.028,c,6,nodes=.3); g.tube('bamboo',at(*s2,z),at(*s1,z+1.0),.028,c*.85,6,nodes=.3)
        g.tube('wood',at(*s1,1.15),at(*s2,1.15),.03,WOOD,6)
    for k in range(18): x=-.66+k*1.32/17; g.tube('bamboo',(x,-.66,H),(x,.66,H),.036,c*R.uniform(.75,1.1),6,nodes=.4)
    for a,b in (((-.64,-.64),(.64,-.64)),((-.64,-.64),(-.64,.64)),((.64,-.64),(.64,.64))): wall(g,a,b,.42,foe,gap=.075,z0=H+.03)
    f=[(-.92,-.92,H+.72),(.92,-.92,H+.72),(.92,.92,H+.72),(-.92,.92,H+.72)]; t=(0,0,H+1.45)
    for i in range(4): roof_quad(g,t,t,f[(i+1)%4],f[i],foe,560)
    for s0 in (-.12,.12): g.tube('wood',(s0-.05,-1.02,0),(s0,-.68,H+.1),.022,WOOD,6)
    for k in range(9): z=.2+k*.25; y=-1.02+.34*z/(H+.1); g.tube('wood',(-.17,y,z),(.13,y,z),.015,WOOD,5)
def b_pen(g,foe,part):
    c=FBAM if foe else BAM; n=40
    for i in range(n):
        a=i/n*2*np.pi; fr=np.sin(a)<-.02
        if (part=='front')!=fr: continue
        x,y=1.02*np.cos(a),.80*np.sin(a); g.tube('bamboo',(x,y,0),(x*1.02,y*1.02,R.uniform(.44,.56)),.036,c*R.uniform(.7,1.15),6,nodes=.2)
        a2=a+2*np.pi/n
        for z in (.17,.36): g.tube('wood',(1.0*np.cos(a),.78*np.sin(a),z),(1.0*np.cos(a2),.78*np.sin(a2),z),.018,DWOOD*1.4,5)
    if part=='back':
        for x,y in ((-.75,.15),(.05,.15),(-.75,.68),(.05,.68)): post(g,x,y,.85,.035,foe=foe)
        roof_quad(g,(-.95,.78,1.12),(.25,.78,1.12),(.25,-.02,.78),(-.95,-.02,.78),foe,520,L=.28)
        m=500; P=np.stack([R.normal(-.3,.33,m),R.normal(.3,.14,m),R.uniform(0,.06,m)],1); D=R.normal(0,1,(m,3))*[1,1,.12]; D/=np.linalg.norm(D,axis=1,keepdims=True); g.straw(P,D,np.tile([0,0,1.],(m,1)),R.uniform(.12,.25,m),.006,[C2('#c9ae66'),C2('#a88e4d')])
        g.box('plank',(.55,.32,.09),(.22,.08,.07),DWOOD*1.3)
def b_fence(g,foe,arms='ew'):
    """竹圍的一段或幾段。每一格從中心往東西南北伸出去，相鄰的格子剛好接起來。
    遊戲裡一格是 1.84 公尺寬；鏡頭俯角 35 度，所以前後方向要 3.2 公尺長才會剛好一格。"""
    c=FBAM if foe else BAM; X=.93; Y=1.62
    def stake(x,y,t=0):
        h=R.uniform(.94,1.12); r=.056*R.uniform(.9,1.1); q=x+t*h+R.normal(0,.02); g.tube('bamboo',(x,y,0),(q,y+R.normal(0,.02),h),r,c*R.uniform(.7,1.15),7,nodes=.24); g.tube('bamboo',(q,y,h),(q+t*.17+.01,y-.02,h+.17),r,c*1.35,7,.004)
    if 'e' in arms or 'w' in arms:
        x0,x1=(-X if 'w' in arms else 0),(X if 'e' in arms else 0); n=max(2,round((x1-x0)/.118))
        for k in range(n+1): stake(x0+(x1-x0)*k/n,R.normal(0,.012))
        for z in (.32,.72):
            g.tube('wood',(x0,-.075,z),(x1,-.075,z),.028,DWOOD*1.3,6)
            for k in range(1,n,2): x=x0+(x1-x0)*k/n; g.tube('wood',(x-.03,-.10,z-.04),(x+.03,-.10,z+.04),.012,C2('#8d7443'),4)
        g.tube('wood',((x0+x1)/2,.5,0),((x0+x1)/2,.02,.75),.03,WOOD,6)
    if 'n' in arms or 's' in arms:
        y0,y1=(-Y if 's' in arms else 0),(Y if 'n' in arms else 0); n=max(2,round((y1-y0)/.125)); sd=-1 if foe else 1; ln=.42*sd   # 竹尖往敵人那一側斜出去，撐桿在自己這一側
        for k in range(n+1): stake(R.normal(0,.03)-ln*.4,y0+(y1-y0)*k/n,ln)
        for z in (.32,.72):
            g.tube('wood',(ln*(z-.4)+sd*.07,y0,z),(ln*(z-.4)+sd*.07,y1,z),.028,DWOOD*1.3,6)
            for k in range(1,n,2): y=y0+(y1-y0)*k/n; g.tube('wood',(ln*(z-.4)+sd*.10,y-.03,z-.04),(ln*(z-.4)+sd*.10,y+.03,z+.04),.012,C2('#8d7443'),4)
        for y in ((y0+y1)/2-.7,(y0+y1)/2+.7) if y1-y0>2 else ((y0+y1)/2,): g.tube('wood',(sd*.42,y,0),(ln*.32,y,.78),.032,WOOD,6)
    if ('n' in arms or 's' in arms) and ('e' in arms or 'w' in arms): g.tube('wood',(0,0,0),(0,0,1.28),.085,WOOD if not foe else C2('#4a443b'),9,.07)
def b_rubble(g,foe,s=1.0):
    c=FBAM if foe else BAM
    for k in range(int(26*s)):
        a=R.random()*6.28; r=R.random()**.6*.85*s; p=np.array([np.cos(a)*r,np.sin(a)*r*.75,R.uniform(.03,.14)]); d=norm([R.normal(),R.normal(),R.normal(0,.22)]); L=R.uniform(.25,.65); g.tube('bamboo' if k%2 else 'wood',p-d*L/2+[0,0,.03],p+d*L/2+[0,0,.03],R.uniform(.02,.045),(c if k%2 else DWOOD)*R.uniform(.35,.9),6)
    m=int(3400*s); a=R.random(m)*6.28; r=R.random(m)**.55*.9*s; P=np.stack([np.cos(a)*r,np.sin(a)*r*.75,R.uniform(0,.24,m)*np.clip(1-r/s,.1,1)],1); D=R.normal(0,1,(m,3))*[1,1,.25]; D/=np.linalg.norm(D,axis=1,keepdims=True); g.straw(P,D,np.tile([0,0,1.],(m,1)),R.uniform(.15,.34,m),.0085,[q*.55 for q in tcol(0,foe)]+[np.array([.012,.010,.008])])
def b_frame(g,foe,w=1.7,d=1.25,h=.95):
    """蓋到一半：柱子和竹架"""
    for x in (-w/2,0,w/2):
        for y in (-d/2,d/2): post(g,x,y,h,.05,foe=foe)
    c=FBAM if foe else BAM
    for y in (-d/2,d/2): g.tube('bamboo',(-w/2-.15,y,h),(w/2+.15,y,h),.035,c,6,nodes=.3)
    for x in (-w/2,0,w/2): g.tube('bamboo',(x,-d/2,h),(x,0,h+.6),.03,c,6,nodes=.3); g.tube('bamboo',(x,d/2,h),(x,0,h+.6),.03,c,6,nodes=.3)
    g.tube('bamboo',(-w/2-.1,0,h+.6),(w/2+.1,0,h+.6),.035,c,6,nodes=.3)
    for k in range(7): g.tube('bamboo',(-.9+R.normal(0,.03),-d/2-.35+k*.05,.03+(k%3)*.05),(.35,-d/2-.35+k*.05,.03+(k%3)*.05),.03,c*R.uniform(.7,1.1),6,nodes=.3)
    wall(g,(-w/2,d/2),(w/2,d/2),.55,foe)

# ---------- 羊、樹、石頭、燈 ----------
def sheep(g,wool,skin,step=0,graze=0,horn=True):
    """羊：面向 +X"""
    w=C2(wool);k=C2(skin); m=2600; body=[((0,0,.52),(.36,.21,.215)),((.24,0,.56),(.20,.17,.18)),((-.24,0,.53),(.2,.195,.205))]
    if graze: hd=np.array([.60,0,.16]); nk=np.array([.42,0,.42])
    else: hd=np.array([.56,0,.80]); nk=np.array([.40,0,.68])
    for c,r in body: ell(g,'wool',c,r,w)
    ell(g,'wool',nk,(.13,.10,.13),w)
    d=norm([.55,0,-.85]) if graze else norm([1,0,-.38]); ell(g,'hide',hd+d*.03,(.135,.068,.075),k,Rm=np.stack([d,[0,1,0],np.cross(d,[0,1,0])],1)); ell(g,'hide',hd+d*.13,(.055,.045,.045),k*1.1)
    for s in (-1,1):
        ell(g,'hide',hd-d*.055+[0,s*.105,.03],(.03,.065,.016),k*1.2); ell(g,'eye',hd+d*.03+np.array([0,s*.062,.028]),(.013,.009,.013),[.005,.004,.003])
        if horn:
            up=np.array([0,0,1]) if not graze else norm([.8,0,.5]); p=hd-d*.05+[0,s*.045,0]+up*.06; pr=p
            for t in range(1,9): q=p+up*(.13*np.sin(t*.28))-d*(.15*(1-np.cos(t*.34)))*.9+np.array([0,s*.022*t*.5,0]); g.tube('horn',pr,q,.022*(1-t/10),C2('#8c7a5a'),6,.022*(1-(t+1)/10)); pr=q
    for i,(x,y) in enumerate(((.24,.1),(.24,-.1),(-.27,.1),(-.27,-.1))):
        sw=[0,.13,-.13][step]*(1 if i in (0,3) else -1); kn=(x+sw*.45+(.02 if i>1 else -.0),y,.22); g.tube('hide',(x,y,.42),kn,.036,k,7,.026); g.tube('hide',kn,(x+sw,y,.03),.024,k,7,.022); g.tube('hide',(x+sw,y,.045),(x+sw+.02,y,0),.028,k*.5,7)
    # 捲毛
    for (c,r),q in zip(body+[(nk,(.13,.10,.13))],(1500,500,650,300)):
        D=R.normal(0,1,(q,3)); D/=np.linalg.norm(D,axis=1,keepdims=True); P=np.array(c)+D*np.array(r)*.96; T=np.cross(D,R.normal(0,1,(q,3))); T/=np.linalg.norm(T,axis=1,keepdims=True); T=T+D*.35-np.array([0,0,.35]); T/=np.linalg.norm(T,axis=1,keepdims=True); g.straw(P,T,D,R.uniform(.05,.10,q),.012,[w,w*.8,w*1.1],mat='woolf')
def ell(g,mat,c,r,col,n=16,m=10,Rm=np.eye(3)):
    V=[];F=[]
    for j in range(m+1):
        p=np.pi*j/m; V+=[np.array(c)+Rm@(np.array([np.sin(p)*np.cos(a),np.sin(p)*np.sin(a),np.cos(p)])*np.array(r)) for a in np.linspace(0,2*np.pi,n,endpoint=False)]
    F=[[j*n+i,(j+1)*n+i,(j+1)*n+(i+1)%n,j*n+(i+1)%n] for j in range(m) for i in range(n)]; g.add(mat,V,F,col)
def leafcloud(g,c,r,n,cols,L=.16,w=.045):
    D=R.normal(0,1,(n,3)); D/=np.linalg.norm(D,axis=1,keepdims=True); P=np.array(c)+D*np.array(r)*(R.random((n,1))**.22); T=R.normal(0,1,(n,3))+D*.6-[0,0,.3]; T/=np.linalg.norm(T,axis=1,keepdims=True); N=D+R.normal(0,.5,(n,3)); N/=np.linalg.norm(N,axis=1,keepdims=True); g.straw(P,T,N,R.uniform(L*.7,L*1.3,n),w,cols,mat='leaf')
def tree(g,kind):
    gr=[C2('#46592c'),C2('#5a6f38'),C2('#35472a'),C2('#74834a')]
    if kind=='palm': # 檳榔
        H=4.3; pr=np.array([0,0,0.]); 
        for k in range(1,13): q=np.array([.05*np.sin(k*.35),0,H*k/12]); g.tube('bamboo',pr,q,.075-.002*k,C2('#8b8a76')*(.8 if k%2 else 1),9,.075-.002*(k+1),nodes=.16); pr=q
        g.tube('leafs',pr,pr+[0,0,.55],.07,C2('#5d7a35'),8,.045); top=pr+np.array([0,0,.5])
        for i in range(10):
            a=i/10*6.28+.2; d=np.array([np.cos(a),np.sin(a),0]); s0=np.array([-d[1],d[0],0]); pts=[top+d*(1.25*t)+np.array([0,0,.55*np.sin(t*2.6)-.62*t*t]) for t in np.linspace(0,1,12)]
            for p,q in zip(pts,pts[1:]): g.tube('leafs',p,q,.014,gr[1],4)
            m=90; t=R.random(m); ii=np.minimum((t*11).astype(int),10); P=np.array([pts[i0]+(pts[i0+1]-pts[i0])*(u*11-i0) for i0,u in zip(ii,t)]); sg=np.where(R.random(m)<.5,-1,1)[:,None]; D=s0*sg+d*.55-np.array([0,0,.55]); D=D+R.normal(0,.08,(m,3)); D/=np.linalg.norm(D,axis=1,keepdims=True); g.straw(P,D,np.tile([0,0,1.],(m,1)),.50*np.sin(np.clip(t*.9+.12,0,1)*np.pi)**.6+.05,.022,gr,mat='leaf')
    elif kind=='tree':
        g.tube('bark',(0,0,0),(.05,0,1.3),.17,C2('#4f3e2c'),10,.11)
        cl=[((0,0,2.3),(1.0,.85,.6)),((-.75,.1,1.85),(.65,.6,.45)),((.8,-.05,1.9),(.7,.6,.45)),((.1,-.45,1.7),(.75,.5,.42)),((.15,.1,2.85),(.6,.55,.4))]
        for c,r in cl: g.tube('bark',(.05,0,1.2),np.array(c)*[.8,.8,.95],.06,C2('#4f3e2c'),6,.02); leafcloud(g,c,r,6500,gr,L=.10,w=.022)
    elif kind=='tree2':
        g.tube('bark',(0,0,0),(-.05,0,1.0),.12,C2('#5a4a36'),9,.07)
        for c,r in (((0,0,1.7),(.7,.65,.55)),((-.45,0,1.35),(.45,.45,.32)),((.45,-.1,1.4),(.5,.45,.35))): leafcloud(g,c,r,4500,[C2('#5f7a30'),C2('#7f9340'),C2('#48662a')],L=.085,w=.018)
    elif kind=='bush':
        for c,r in (((0,0,.32),(.5,.42,.3)),((.35,-.1,.22),(.3,.28,.2))): leafcloud(g,c,r,3200,gr,L=.075,w=.016)
    elif kind=='grass': # 芒草
        m=420; a=R.random(m)*6.28; P=np.stack([np.cos(a)*R.random(m)*.16,np.sin(a)*R.random(m)*.12,0*a],1); D=np.stack([np.cos(a)*.55,np.sin(a)*.55,np.ones(m)*1.1],1)+R.normal(0,.2,(m,3)); D/=np.linalg.norm(D,axis=1,keepdims=True); L=R.uniform(.5,1.05,m); g.straw(P,D,np.cross(D,R.normal(0,1,(m,3))),L,.011,[C2('#7d8f44'),C2('#9aa255'),C2('#5f7634'),C2('#b5ad6b')],mat='leaf')
        for k in range(13):
            a=R.random()*6.28; b=np.array([np.cos(a)*.25,np.sin(a)*.2,1.18+R.random()*.35]); p0=np.array([np.cos(a)*.05,np.sin(a)*.04,0]); g.tube('leafs',p0,b,.007,C2('#a8a062'),4); q=70; P=b+np.outer(R.random(q)*.3,norm(b-p0)); D=R.normal(0,.35,(q,3))+norm(b-p0)*.8+[.35,0,-.1]; D/=np.linalg.norm(D,axis=1,keepdims=True); g.straw(P,D,R.normal(0,1,(q,3)),R.uniform(.05,.13,q),.006,[C2('#d9cfae'),C2('#c4b48d'),C2('#e8e0c8')],mat='leaf')
    elif kind=='rock':
        blob(g,'rock',(0,0,.14),.32,C2('#7d776b'),(1,.8,.62),sub=2); blob(g,'rock',(.34,-.12,.07),.16,C2('#6d685e'),(1,.9,.7),sub=2)
def lamp(g):
    jar(g,0,0,.55,'#6d4328'); 
    for k in range(4): p=np.array([R.normal(0,.008),-.01,.15]); h=R.uniform(.09,.15); w=.018; g.add('flame',[p+[-w,0,0],p+[w,0,0],p+[w*.7,0,h*.4],p+[0,0,h],p+[-w*.8,0,h*.45]],[[0,1,2,3,4]],[1,.4,.05])
def vmats():
    K=dict(attr=True)
    m=dict(straw=mat('straw',rough=.85,vary=.25,scale=14,**K),under=mat('under',rough=1,**K),wood=mat('wood2',rough=.8,bump=.6,scale=26,vary=.35,stretch=(1,1,.25),**K),bamboo=mat('bamboo',rough=.45,bump=.15,scale=30,vary=.18,spec=.45,stretch=(1,1,.2),**K),plank=mat('plank',rough=.85,bump=.5,scale=22,vary=.3,**K),
      clay=mat('clay',rough=.65,bump=.25,scale=20,vary=.15,**K),cloth=mat('vcloth',rough=.9,bump=.3,scale=20,vary=.12,**K),mat=mat('vmat',rough=.95,bump=1,scale=50,vary=.4,**K),rock=mat('rock',rough=.95,bump=1,scale=9,vary=.35,**K),flame=mat('flame',(1,.45,.08),emit=((1,.38,.06),14)),
      wool=mat('wool',rough=1,bump=1,scale=28,vary=.12,**K),woolf=mat('woolf',rough=1,vary=.1,scale=20,**K),hide=mat('vhide',rough=.75,bump=.3,scale=40,vary=.2,**K),eye=mat('veye',rough=.15,spec=.8,**K),horn=mat('horn',rough=.6,bump=.8,scale=40,vary=.3,**K),leaf=mat('leaf',rough=.6,vary=.25,scale=1.5,**K),leafs=mat('leafs',rough=.6,**K),bark=mat('bark',rough=.95,bump=1,scale=16,vary=.35,stretch=(1,1,.3),**K))
    n=m['leaf'].node_tree; b=n.nodes['Principled BSDF']; t=n.nodes.new('ShaderNodeBsdfTranslucent'); mx=n.nodes.new('ShaderNodeMixShader'); mx.inputs[0].default_value=.35; o=n.nodes['Material Output']; src=b.inputs['Base Color'].links[0].from_socket; n.links.new(src,t.inputs[0]); n.links.new(b.outputs[0],mx.inputs[1]); n.links.new(t.outputs[0],mx.inputs[2]); n.links.new(mx.outputs[0],o.inputs[0]); return m
