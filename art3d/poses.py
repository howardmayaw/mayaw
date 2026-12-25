import numpy as np
from human import rot, norm
X=[1,0,0];Y=[0,1,0];Z=[0,0,1]
def spine(fwd=0,twist=0,lean=0,head=None):
    R={}
    for b,k in (('spine05',.15),('spine04',.2),('spine03',.2),('spine02',.25),('spine01',.2)): R[b]=rot(Z,twist*k)@rot(Y,lean*k)@rot(X,fwd*k)
    h=head or (0,0); R['neck01']=rot(Z,(h[0]-twist)*.4)@rot(X,(h[1]-fwd)*.4); R['head']=rot(Z,(h[0]-twist)*.6)@rot(X,(h[1]-fwd)*.6); return R
ANK=.082
def feet(L,R,poleL=(.12,-1,.1),poleR=(-.12,-1,.1)): return {'L':(L[:3],poleL,*L[3:]),'R':(R[:3],poleR,*R[3:])}
def spear(P,D,r,l=None,**k):
    D=norm(D);P=np.array(P,float); a={'R':dict(grip=P+D*r,shaft=D if k.get('rs',1)>0 else -D,pole=k.get('pr',[-1,.6,-.6]))}
    if l is not None: a['L']=dict(grip=P+D*l,shaft=D if k.get('ls',1)>0 else -D,pole=k.get('pl',[1,.2,-1]))
    return dict(spear=(P,D),arms=a)
def spearman(h=1.0):
    S={}
    # 站著：矛立在右手邊
    S['idle']=[dict(rot=spine(0,4,0,(0,2)),root=[0,0,-.012],legs=feet((.13,-.04,ANK,0,12),(-.13,.05,ANK,0,-14)),curl={'L':.5,'R':1},**{**spear([-.36,-.16,1.06],[-.06,-.05,1],.06,pr=[-.7,1,-.5]),'arms':{**spear([-.36,-.16,1.06],[-.06,-.05,1],.06,pr=[-.7,1,-.5])['arms'],'L':dict(grip=[.30,-.03,.80],pole=[.6,1,0])}})]
    W=[]
    for i in range(8): # 快步走，矛斜扛在身側
        a=i/8*2*np.pi; f=[]
        for sg,ph in ((1,0),(-1,np.pi)):
            t=(a+ph)%(2*np.pi); 
            if t<np.pi: y=-.36+.72*t/np.pi; z=ANK+.012*0; pit=(-16*(1-t/.5) if t<.5 else (26*(t-2.2)/.94 if t>2.2 else 0)); z+=.055*max(0,(t-2.2)/.94)
            else: q=(t-np.pi)/np.pi; y=.36-.72*q; z=ANK+.055*(1-q)+.17*np.sin(q*np.pi); pit=30*(1-q)**1.5*1-16*q**3
            f.append((.085*sg,y,z,pit,6*sg))
        b=np.cos(2*a+.5)*.02; tw=np.cos(a)*9
        P=[-.27,-.12+.03*np.sin(a),1.0+b]; sp=spear(P,[.06,-1,.36],0,pr=[-.6,1,-.3]); sp['arms']['L']=dict(grip=[.27,-.02-.26*np.cos(a),.93+.08*abs(np.cos(a))],pole=[.5,1,-.2])
        W.append(dict(rot=spine(11,tw,0,(0,4)),root=[0,-.03,-.045+b],legs=feet(*f),curl={'L':.7,'R':1},**sp))
    S['walk']=W
    lg=lambda k:feet((.12,-.26-.10*k,ANK,0,8),(-.15,.30,ANK+.02*k,10*k,-32))
    def at(k,fw,tw,py,z,tilt): return dict(rot=spine(fw,tw,0,(-tw*0,4)),root=[0,-.05-.09*k,-.10-.03*k],legs=lg(k),**spear([-.10,py,z],[.12,-1,tilt],-.30,.28,pr=[-1,.8,-.2],pl=[1,-.1,-1]))
    S['attack']=[at(0,8,-22,-.30,1.10,.02),at(-.4,2,-34,-.10,1.16,.05),at(.7,16,-4,-.52,1.12,-.02),at(1,20,6,-.66,1.10,-.04)]
    # 倒下：被打退、跪、往後倒
    def die(k,fw,ro,rz,sp,leg): return dict(rot={**spine(fw,8*k,0,(10,fw*.5)),'root':ro},root=rz,legs=leg,curl={'L':.4,'R':.5},**sp)
    s1=lambda P,D:{**spear(P,D,0,pr=[-1,.5,-.5]),}
    def free(P,D,gR,gL): return dict(spear=(np.array(P,float),norm(D)),arms={'R':dict(grip=gR,pole=[-1,.3,-.5]),'L':dict(grip=gL,pole=[1,.3,-.5])})
    S['die']=[dict(rot=spine(-16,10,0,(8,-18)),root=[0,.08,-.05],legs=feet((.13,-.12,ANK,0,10),(-.14,.26,ANK,0,-20)),curl={'L':.2,'R':1},**free([-.42,-.25,1.1],[-.35,-.5,.8],[-.42,-.25,1.1],[.45,-.30,1.15])),
      dict(rot={**spine(14,12,8,(5,22))},root=[0,.12,-.46],legs=feet((.14,-.22,ANK,0,10),(-.13,.42,ANK+.02,50,-10)),curl={'L':.2,'R':.5},**free([-.55,-.35,.62],[-.6,-.7,.42],[-.40,-.30,.62],[.34,-.26,.55])),
      dict(rot={**spine(8,20,30,(20,16)),'spine05':rot(Y,46)},root=[.10,.12,-.66],legs=feet((.10,-.30,ANK,0,10),(-.13,.46,ANK,55,-10)),curl={'L':.2,'R':.2},**free([-.75,-.45,.16],[-.75,-.65,.03],[-.2,-.42,.28],[.55,-.25,.12])),
      dict(rot={'root':rot(Y,84),**spine(12,0,0,(0,16))},root=[-.18,.05,-.80],legs={},curl={'L':.2,'R':.2},spear=(np.array([-.75,-.62,.03]),norm([-.75,-.65,0])),arms={'L':dict(grip=[.42,-.42,.06],pole=[0,-1,.4]),'R':dict(grip=[.20,-.45,.12],pole=[-.3,-.4,1])})]
    # 戰吼：舉矛、仰頭
    cr=spear([-.34,-.10,1.86],[.05,-.05,1],-.10,pr=[-1,-.2,.2]); cr['arms']['L']=dict(grip=[.52,-.18,1.16],pole=[1,.6,-.6])
    c0=spear([-.38,-.14,1.32],[-.02,-.10,1],-.05,pr=[-1,.5,-.3]); c0['arms']['L']=dict(grip=[.40,-.16,1.02],pole=[1,.6,-.6])
    S['cry']=[dict(rot=spine(6,-6,0,(0,8)),root=[0,0,-.07],legs=feet((.22,-.10,ANK,0,20),(-.22,.08,ANK,0,-24)),curl={'L':1.1,'R':1},**c0),dict(rot=spine(-14,0,0,(0,-20)),root=[0,.02,-.05],legs=feet((.24,-.10,ANK,0,22),(-.24,.08,ANK,0,-26)),curl={'L':1.1,'R':1},**cr)]
    return S
def archer():
    S=spearman(); 
    def bow(P,D,Yd,pull,nock,gR,**k): return dict(bow=(np.array(P,float),norm(D),norm(Yd),pull,nock),arms={'L':dict(grip=np.array(P,float),shaft=norm(D),pole=k.get('pl',[1,.3,-.7])),'R':dict(grip=gR,pole=k.get('pr',[-1,.5,.2]))})
    i=S['idle'][0]; S['idle']=[{**{k:v for k,v in i.items() if k!='spear'},'rot':spine(0,-4,0,(0,2)),**bow([.33,-.18,.88],[.12,-.35,1],[0,-1,-.35],0,False,[-.29,-.04,.82],pr=[-.6,1,0])}]
    for j,w in enumerate(S['walk']):
        a=j/8*2*np.pi; w.pop('spear'); w.update(bow([.30,-.20-.06*np.cos(a),.92+w['root'][2]+.04],[.1,-.55,1],[0,-1,-.5],0,False,[-.27,-.02+.26*np.cos(a),.93+.08*abs(np.cos(a))],pr=[-.5,1,-.2]))
    # 側身拉弓：左手推弓，右手拉弦到下巴
    lg=feet((.10,-.24,ANK,0,30),(-.12,.24,ANK,0,-62)); d=norm([.04,-1,.05]); hand=np.array([.08,-.74,1.42])
    def sh(pull,nock,rel=0):
        y=.17+pull*.62; g=hand-d*y if not rel else hand-d*.92+np.array([-.10,.06,.02]); return dict(rot=spine(0,-52,0,(0,2)),root=[0,.02,-.04],legs=lg,curl={'L':1,'R':.8 if not rel else .15},**bow(hand,[.06,.03,1],d,pull,nock,g+np.array([-.02,0,0]),pl=[.6,.2,-1],pr=[-1,.4,.35]))
    S['attack']=[sh(.12,True),sh(.55,True),sh(1.0,True),sh(0,False,1)]
    for q in S['die']:
        P,D=q.pop('spear'); q['bow']=(np.array([.5,-.35,max(.1,P[2]*.8)]) if P[2]>.2 else np.array([.62,-.55,.04]),norm([.6,.6,.25 if P[2]>.2 else .02]),norm([.5,-.7,0]),0,False)
    S['cry'][0]={**S['idle'][0]}; c=S['cry'][1]; c.pop('spear'); c.update(bow([.42,-.12,1.80],[.05,-.05,1],[0,-1,0],0,False,[-.40,-.2,1.2],pl=[1,-.1,0])); S['cry'][0]={**S['cry'][0],'legs':c['legs']}
    return S
