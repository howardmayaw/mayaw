"""結局畫面：yield 對方放下矛、share 一起圍籬笆、take 草原上的燈、lose 集會所倒了。
用法：python endings.py 場景 輸出檔 縮放% 取樣數"""
import sys, math
scene,OUT,PCT,SPP=sys.argv[1],sys.argv[2],int(sys.argv[3]),int(sys.argv[4])
src=open('title.py').read(); head=src[:src.index('# 前景的草')]
head=head.replace("look,out,pct,spp=sys.argv[1],sys.argv[2],int(sys.argv[3]),int(sys.argv[4])","look,out,pct,spp='amis',OUT,PCT,SPP")
SKY=dict(
 yield_=("[(0,(.42,.17,.12)),(.045,(.50,.20,.13)),(.13,(.26,.15,.17)),(.26,(.11,.10,.17)),(.55,(.035,.045,.10))]","(.24,.12,.11)",2.2,"(1,.52,.28)",.9,.62),
 share=("[(0,(.98,.66,.36)),(.045,(.95,.70,.44)),(.13,(.62,.62,.62)),(.26,(.33,.47,.66)),(.55,(.13,.26,.52))]","(.84,.60,.38)",10,"(1,.74,.44)",2.0,.42),
 take=("[(0,(.040,.060,.125)),(.045,(.036,.056,.125)),(.13,(.022,.038,.10)),(.26,(.012,.022,.065)),(.55,(.006,.012,.040))]","(.035,.050,.105)",.5,"(.55,.68,1)",.35,1.1),
 lose=("[(0,(.40,.20,.13)),(.045,(.34,.19,.15)),(.13,(.20,.15,.15)),(.26,(.11,.10,.12)),(.55,(.05,.055,.08))]","(.26,.17,.14)",1.6,"(1,.58,.36)",.8,.6))
sky,hz,se,sc_,fe,expo=SKY['yield_' if scene=='yield' else scene]
import re
head=re.sub(r"^st=\[.*\]$","st="+sky,head,flags=re.M).replace("HAZE=(.80,.42,.24)","HAZE="+hz).replace("e=9,col=(1,.60,.30)",f"e={se},col={sc_}").replace("e=1.5,col=",f"e={fe},col=").replace("exposure=.75",f"exposure={expo}")
head=head.replace("mx.inputs[7].default_value=(1.0,.40,.20,1)","mx.inputs[7].default_value=%s"%{'yield':'(.45,.17,.12,1)','share':'(1,.80,.60,1)','take':'(.05,.07,.13,1)','lose':'(.16,.12,.11,1)'}[scene])
head=head.replace("ridge=lambda x,y:-.10*np.maximum(y-2.2,0)**1.75+.03*np.sin(x*1.3)+.02*np.sin(y*2.1+x)","ridge=lambda x,y:.035*np.sin(x*1.3)+.03*np.sin(y*1.1+x)+0*x")
head=head.replace("land('near',-9,9,-5,11,90,90,ridge,near)","land('near',-70,70,-9,150,220,240,ridge,near); haze(near,45,330)")
head=head.replace("cam.location=(0,-4.9,1.72); cam.rotation_euler=(math.radians(88.2),0,0)","cam.location=%s; cam.rotation_euler=(math.radians(%s),0,0)"%{'yield':('(0,-8.6,2.0)','86.5'),'share':('(0,-9.4,2.35)','85.5'),'take':('(0,-8.0,2.15)','86'),'lose':('(0,-8.6,2.3)','85')}[scene]+"").replace("c.dof.focus_distance=4.9","c.dof.focus_distance=8.2").replace("aperture_fstop=2.2","aperture_fstop=2.8").replace("c.lens=44","c.lens=46")
head=head.replace("sun(sc,rot=(76,0,150)","sun(sc,rot=(%d,0,%d)"%{'yield':(80,205),'share':(72,215),'take':(48,150),'lose':(80,150)}[scene])
head=head.replace("near=mat('near',(.10,.105,.035)","near=mat('near',(.062,.070,.022)")
exec(head)
rg=np.random.default_rng(21); village.R=rg
def place(G,x,y,s=1,rz=0,tag='p',VMx=None):
    r=[]
    for o in G.build(sc,VMx or VM,tag): o.location=(x,y,ridge(np.array(x),np.array(y))); o.scale=(s,)*3; o.rotation_euler=(0,0,math.radians(rz)); r.append(o)
    return r
def grass(n,x0,x1,y0,y1,L=.2,keep=lambda x,y:np.ones(len(x),bool),cols=('#5f6d2c','#7d8038','#4c5a26','#8f8748')):
    G=Geo(); x=rg.uniform(x0,x1,n); y=y0+(y1-y0)*rg.random(n)**1.6; k=keep(x,y); x,y=x[k],y[k]; m=len(x); P=np.stack([x,y,ridge(x,y)-.01],1); D=np.stack([rg.normal(.1,.3,m),rg.normal(0,.3,m),np.ones(m)],1); D/=np.linalg.norm(D,axis=1,keepdims=True); G.straw(P,D,np.cross(D,rg.normal(0,1,(m,3))),rg.uniform(L*.3,L,m),.0055,[C2(c_) for c_ in cols])
    VG=dict(VM); VG['straw']=mat('tg',(.13,.15,.045),.7,vary=.5,scale=2,attr=True); G.build(sc,VG,'g')
def light(x,y,z,e,col=(1,.45,.14),r=.06): l=bpy.data.lights.new('f','POINT'); l.energy=e; l.color=col; l.shadow_soft_size=r; o=bpy.data.objects.new('f',l); o.location=(x,y,z); sc.collection.objects.link(o)
def man(look_,kind,x,y,ang,pose,hero=False,weapon=True):
    A=Actor(sc,look_,kind,M,hero); A.set(pose); A.root.location=(x,y,ridge(np.array(x),np.array(y))); A.root.rotation_euler=(0,0,math.radians(ang))
    if not weapon:
        for o in A.sp: o.hide_render=True
    return A
from poses import spine,feet,ANK
SP=poses.spearman(); idle=SP['idle'][0]
def stand(head_=(0,2),fwd=0,sp=.11): return dict(rot=spine(fwd,0,0,head_),root=[0,0,-.012],legs=feet((sp,-.03,ANK,0,12),(-sp,.04,ANK,0,-14)),curl={'L':.5,'R':.5},spear=(np.array([0,0,-5.]),np.array([0,0,1.])),arms={'R':dict(grip=[-.29,-.04,.80],pole=[-.6,1,0]),'L':dict(grip=[.29,-.04,.80],pole=[.6,1,0])})
def tussock(pts):
    for x,y,s in pts: G=Geo(); tree(G,'grass'); place(G,x,y,s,x*70)
def trees(n,y0,y1,x0=-60,x1=60):
    for i in range(n): G=Geo(); tree(G,['tree','palm','tree2'][i%3]); place(G,rg.uniform(x0,x1),rg.uniform(y0,y1),rg.uniform(1.1,1.7),rg.uniform(0,360))
if scene=='share':
    grass(90000,-11,11,-6.5,16,.17); trees(11,28,70)
    # 圍籬：右邊圍好了，中間正在抬最後一根橫木
    for x,rz in ((5.6,-24),(3.95,-6)): G=Geo(); b_fence(G,0); place(G,x,2.6+.1*x,1,rz)
    G=Geo()
    for k in range(4): post(G,-1.0+k*1.15,2.1,1.0,.055)
    for x in np.arange(-1.0,.6,.15): G.tube('bamboo',(x,2.1,0),(x,2.1,.85),.036,BAM*rg.uniform(.7,1.1),6,nodes=.25)
    G.tube('bamboo',(-1.1,2.03,.35),(2.6,2.03,.35),.032,BAM,7,nodes=.4); place(G,0,0)
    G=Geo(); G.tube('bamboo',(.05,.42,1.02),(4.05,.42,1.02),.045,BAM*1.1,9,nodes=.42); place(G,0,0)
    hold=lambda w:dict(rot=spine(9,0,0,(0,14)),root=[0,-.02,-.05],legs=feet((.17,-.16,ANK,0,14),(-.17,.16,ANK,0,-16)),curl={'L':1,'R':1},spear=(np.array([0,0,-5.]),np.array([0,0,1.])),arms={'R':dict(grip=[-.27,-.42,1.02],shaft=[1,0,0],pole=[-1,.4,-.7]),'L':dict(grip=[.27,-.42,1.02],shaft=[-1,0,0],pole=[1,.4,-.7])})
    man('amis','spear',1.05,0,180,hold(1),True); man('foe','spear',2.95,0,180,hold(1),True)
    man('foe','spear',4.75,1.2,214,stand((14,4))); man('amis','spear',-.55,3.6,20,stand((-10,4))); 
    for i,(x,y,rz,w,k,gz) in enumerate(((1.5,3.5,10,'#ddd5c4','#4a3b30',0),(2.9,4.1,195,'#54473d','#2a221d',0),(.3,4.6,-30,'#b58a61','#6a4a34',1),(3.9,4.9,160,'#ddd5c4','#4a3b30',1),(5.0,3.9,30,'#b58a61','#6a4a34',0),(-1.4,5.6,0,'#54473d','#2a221d',1),(2.1,5.9,60,'#ddd5c4','#4a3b30',1))): G=Geo(); sheep(G,w,k,0,gz); place(G,x,y,1.05,rz)
    G=Geo(); b_house(G,0); place(G,9.5,13,1.5,-20); G=Geo(); b_house(G,1); place(G,3.6,16,1.5,14); G=Geo(); b_main(G,0); place(G,-4.5,22,1.5,18)
    tussock([(-3.6,-2.2,1),(-2.9,-.6,.9),(5.2,-2.6,1.1),(-4.6,1.5,1)])
elif scene=='yield':
    grass(60000,-11,11,-6.5,14,.13,keep=lambda x,y:rg.random(len(x))<np.clip(np.hypot((x-2)/3.2,(y-.6)/2.0)-.45,.05,1)); trees(7,32,70)
    kneel=dict(SP['die'][1]); kneel['rot']={**spine(20,0,0,(0,30))}; kneel['spear']=(np.array([-.72,-.55,.03]),norm([.25,-1,0.])); kneel['arms']={'R':dict(grip=[-.26,-.46,.40],pole=[-1,.3,.2]),'L':dict(grip=[.22,-.42,.62],pole=[1,.2,.1])}
    man('foe','spear',1.35,.2,14,kneel,True)
    for x,y,a,hd in ((2.75,2.6,-12,(8,20)),(3.9,3.4,-24,(-6,16)),(.15,3.3,16,(6,18)),(1.75,4.3,0,(0,22))): man('foe','spear',x,y,a,stand(hd,6),weapon=False)
    G=Geo(); b_main(G,1); place(G,2.4,9.0,1.65,16); G=Geo(); b_house(G,1); place(G,9.2,10.5,1.6,-24); G=Geo(); b_house(G,1); place(G,-4.8,12.5,1.6,24)
    G=Geo(); b_pen(G,1,'back'); b_pen(G,1,'front'); place(G,6.0,4.4,1.25,-8)
    for x,y in ((-.9,4.3),(5.4,6.4)): G=Geo(); torch(G,0,0); place(G,x,y,1.35); light(x,y-.12,1.62,130)
    light(-2.5,-4.5,2.6,75,(1,.62,.34),.6); tussock([(-3.5,-2.0,1),(6.0,-1.8,1)])
elif scene=='take':
    grass(100000,-13,13,-6.5,24,.19,cols=('#56652f','#6d7538','#465326','#7e7b45')); trees(9,34,75)
    P=[]
    while len(P)<62:
        y=-2.6+30*rg.random()**1.25; x=rg.uniform(-.62,.62)*(y+9.5)
        if all(np.hypot(x-a,(y-b)*.7)>.75 for a,b in P) and np.hypot(x-2.15,y+.3)>1.1: P.append((x,y))
    for x,y in P: G=Geo(); lamp(G); place(G,x,y,1.45 if y<10 else 2.2,rg.uniform(0,360)); light(x,y-.05,.42 if y<10 else .6,5.5+max(0,y)*.9)
    man('amis','spear',1.95,-.3,166,{**idle,'rot':spine(3,4,0,(6,18))},True)
    G=Geo(); b_main(G,0); place(G,-9,30,1.7,18); light(-9,26.5,3,500)
    tussock([(-4.1,-1.6,1),(4.6,-1.9,1)]); light(1.2,-3.6,2.2,14,(.6,.72,1),.8)
elif scene=='lose':
    grass(46000,-11,11,-6.5,16,.12,keep=lambda x,y:rg.random(len(x))<np.clip(np.hypot((x-2)/3.6,(y-2.5)/3.2)-.5,.04,1),cols=('#5a5a30','#6b6238','#484523','#5a4b2c')); trees(6,30,70)
    G=Geo(); b_rubble(G,0,2.3); place(G,2.2,2.9,1,0); G=Geo(); b_rubble(G,0,1.2); place(G,6.3,5.5); G=Geo(); b_rubble(G,0,1.2); place(G,-2.6,7.5)
    G=Geo()
    for x,y,h,t in ((.55,2.2,1.55,.10),(3.9,2.2,1.0,-.2),(3.7,4.0,1.9,.05),(.8,4.1,.9,.12)): G.tube('wood',(x,y,0),(x+t,y,h),.085,DWOOD*.45,9,.075)
    G.tube('wood',(.3,2.3,1.35),(2.9,3.3,.28),.07,DWOOD*.4,8); G.tube('wood',(3.8,4.0,1.7),(1.9,2.7,.25),.06,DWOOD*.4,8); flag(G,1.25,1.15,-.28,0); place(G,0,0)
    G=Geo()
    for x,y in ((1.6,2.3),(2.9,3.0),(2.2,1.75),(6.1,5.3)):
        for k in range(6): p=np.array([x+rg.normal(0,.12),y+rg.normal(0,.08),.12]); h=rg.uniform(.12,.34); w=.05; G.add('flame',[p+[-w,0,0],p+[w,0,0],p+[w*.7,0,h*.4],p+[rg.normal(0,.03),0,h],p+[-w*.8,0,h*.45]],[[0,1,2,3,4]],[1,.4,.05])
        light(x,y-.1,.45,60)
    place(G,0,0); G=Geo(); b_pen(G,0,'back'); place(G,5.4,.4,1.2,-10)
    G=Geo(); jar(G,.2,.3,1.2); jar(G,3.6,.1,.9,'#8a5a38'); place(G,0,0); light(-3,-4.5,2.8,40,(1,.7,.5),.8); tussock([(-3.8,-1.8,1)])
sc.render.resolution_x,sc.render.resolution_y=1600,900
sc.render.filepath=OUT; bpy.ops.render.render(write_still=True)
