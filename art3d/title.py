import sys, math
from figure import *; import poses, village; from village import *
look,out,pct,spp=sys.argv[1],sys.argv[2],int(sys.argv[3]),int(sys.argv[4]); rg=np.random.default_rng(5); village.R=rg
sc=reset(); setup(sc,(1920,1080),spp,transparent=False); sc.render.resolution_percentage=pct; sc.view_settings.look='AgX - Medium High Contrast'; sc.view_settings.exposure=.75; M=person_mats(); VM=vmats(); HAZE=(.80,.42,.24)
# 天空
w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; N=w.node_tree.nodes;L=w.node_tree.links; bg=N['Background']; tc=N.new('ShaderNodeTexCoord'); sp=N.new('ShaderNodeSeparateXYZ'); L.new(tc.outputs['Generated'],sp.inputs[0])
r=N.new('ShaderNodeValToRGB'); L.new(sp.outputs[2],r.inputs[0]); e=r.color_ramp.elements
st=[(0,(.95,.42,.16)),(.045,(1.0,.44,.15)),(.13,(.80,.34,.20)),(.26,(.30,.24,.33)),(.55,(.085,.11,.22))]
while len(e)<len(st): e.new(.5)
for q,(p,c) in zip(e,st): q.position=p; q.color=(*c,1)
mp=N.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value=(1.6,1.6,9); L.new(tc.outputs['Generated'],mp.inputs[0]); n=N.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=2.3; n.inputs['Detail'].default_value=9; n.inputs['Roughness'].default_value=.6; L.new(mp.outputs[0],n.inputs['Vector'])
cr=N.new('ShaderNodeValToRGB'); L.new(n.outputs[0],cr.inputs[0]); cr.color_ramp.elements[0].position=.5; cr.color_ramp.elements[1].position=.72; cr.color_ramp.elements[1].color=(.8,.8,.8,1)
mx=N.new('ShaderNodeMix'); mx.data_type='RGBA'; L.new(cr.outputs[0],mx.inputs[0]); L.new(r.outputs[0],mx.inputs[6]); mx.inputs[7].default_value=(1.0,.40,.20,1); L.new(mx.outputs[2],bg.inputs[0]); bg.inputs[1].default_value=.85
sun(sc,rot=(76,0,150),e=9,col=(1,.60,.30),angle=2.5) # 夕陽從正前方偏左照過來，勾出輪廓光
sun(sc,rot=(52,0,-30),e=1.5,col=(.70,.76,1),angle=40)
c=bpy.data.cameras.new('c'); c.lens=44; cam=bpy.data.objects.new('c',c); sc.collection.objects.link(cam); cam.location=(0,-4.9,1.72); cam.rotation_euler=(math.radians(88.2),0,0); sc.camera=cam; c.clip_end=3000; c.dof.use_dof=True; c.dof.focus_distance=4.9; c.dof.aperture_fstop=2.2
def haze(m,near,k,strength=1.0):
    nt=m.node_tree; o=nt.nodes['Material Output']; s=o.inputs[0].links[0].from_socket; cd=nt.nodes.new('ShaderNodeCameraData'); f=nt.nodes.new('ShaderNodeMath'); f.operation='MULTIPLY_ADD'; f.inputs[1].default_value=-1/k; f.inputs[2].default_value=near/k; ex=nt.nodes.new('ShaderNodeMath'); ex.operation='EXPONENT'; su=nt.nodes.new('ShaderNodeMath'); su.operation='SUBTRACT'; su.inputs[0].default_value=1; su.use_clamp=True
    nt.links.new(cd.outputs['View Distance'],f.inputs[0]); nt.links.new(f.outputs[0],ex.inputs[0]); nt.links.new(ex.outputs[0],su.inputs[1]); em=nt.nodes.new('ShaderNodeEmission'); em.inputs[0].default_value=(*HAZE,1); em.inputs[1].default_value=.62*strength; mi=nt.nodes.new('ShaderNodeMixShader'); nt.links.new(su.outputs[0],mi.inputs[0]); nt.links.new(s,mi.inputs[1]); nt.links.new(em.outputs[0],mi.inputs[2]); nt.links.new(mi.outputs[0],o.inputs[0])
from scipy.ndimage import gaussian_filter
def fb(h,w,b,oc=6):
    a=np.zeros((h,w));am=1
    for o in range(oc): g=gaussian_filter(rg.normal(size=(h,w)),max(b/2**o,.6)); a+=am*g/g.std(); am*=.5
    return a/a.std()
def land(name,x0,x1,y0,y1,nx,ny,f,m): 
    X_,Y_=np.meshgrid(np.linspace(x0,x1,nx),np.linspace(y0,y1,ny)); Z_=f(X_,Y_); V=np.stack([X_,Y_,Z_],2).reshape(-1,3); return mesh(sc,name,V,[[j*nx+i,j*nx+i+1,(j+1)*nx+i+1,(j+1)*nx+i] for j in range(ny-1) for i in range(nx-1)],m)
near=mat('near',(.10,.105,.035),1,bump=1,scale=9,vary=.4); val=mat('val',(.085,.125,.035),1,vary=.5,scale=.045); hill=mat('hill',(.055,.085,.045),1,vary=.5,scale=.02,bump=.4)
haze(val,45,420); haze(hill,120,620)
ridge=lambda x,y:-.10*np.maximum(y-2.2,0)**1.75+.03*np.sin(x*1.3)+.02*np.sin(y*2.1+x)
land('near',-9,9,-5,11,90,90,ridge,near)
hn=fb(60,120,9); land('valley',-420,420,14,700,120,60,lambda x,y:-15+hn*.5,val)
for k,(y,h,b) in enumerate(((330,13,10),(520,34,14),(760,66,20),(1050,104,26))):
    H=np.abs(fb(24,220,b)); H=H[12]*.55+fb(24,220,3)[12]*.10+.55; prof=np.clip(H,.15,None); 
    def f(x,y_,prof=prof,h=h,y=y): t=np.clip((y_-y)/120,0,1); return -15+h*prof[np.clip(((x+900)/1800*219).astype(int),0,219)]*np.sin(t*np.pi/2)
    land(f'h{k}',-900,900,y,y+120,440,14,f,hill).visible_shadow=False
# 前景的草
gm=mat('tg',(.13,.15,.045),.7,vary=.5,scale=2,attr=True)
G=Geo(); m=52000; x=rg.uniform(-5,5,m); y=rg.uniform(-3.4,6,m)**1; P=np.stack([x,y,ridge(x,y)-.01],1); D=np.stack([rg.normal(.12,.3,m),rg.normal(0,.3,m),np.ones(m)],1); D/=np.linalg.norm(D,axis=1,keepdims=True); G.straw(P,D,np.cross(D,rg.normal(0,1,(m,3))),rg.uniform(.05,.24,m)*(1+.8*(rg.random(m)<.05)),.0045,[C2('#5f6d2c'),C2('#7d8038'),C2('#4c5a26'),C2('#8f8748')]); VM['straw']=gm; G.build(sc,VM,'g')
for (x,y,s) in ((-1.75,-1.4,1),(-1.35,-.9,.9),(2.35,-1.2,1.05),(-2.3,-.3,1.1),(2.75,-.2,1.1),):
    G=Geo(); tree(G,'grass'); 
    for o in G.build(sc,VM,'mg'): o.location=(x,y,ridge(x,y)); o.scale=(s,s,s); o.rotation_euler=(0,0,x*3)
# 山谷裡的部落
for m_ in ('straw','bamboo','wood','under'): pass
VV=vmats(); [haze(VV[k],45,420,1) for k in ('straw','bamboo','wood','under','plank','clay','cloth','leaf','leafs','bark')]
hs=[]
for foe,cx,cy in ((0,-17,100),):
    for i in range(15):
        a=rg.random()*6.28; q=6+rg.random()*20; px,py=cx+np.cos(a)*q*1.35,cy+np.sin(a)*q; 
        if any(np.hypot(px-u,py-v)<5.6 for u,v in hs): continue
        hs.append((px,py)); G=Geo(); (b_main if i==0 else b_tower if i in (3,7) else b_house)(G,foe)
        for o in G.build(sc,VV,'v'): o.location=(px,py,-14.8); o.scale=(2.1,)*3; o.rotation_euler=(0,0,rg.uniform(-.7,.7))
        l=bpy.data.lights.new('f','POINT'); l.energy=1100; l.color=(1,.42,.12); l.shadow_soft_size=.3; o=bpy.data.objects.new('f',l); o.location=(px+1.5,py-4,-12.6); sc.collection.objects.link(o)
        G=Geo(); fire(G,0,0)
        for o in G.build(sc,VV,'fi'): o.location=(px+1.2,py-4,-14.8); o.scale=(2.6,)*3
kinds=['tree','tree2','palm']; protos=[]
for i in range(150):
    k=kinds[rg.integers(0,3)]; px=rg.uniform(-85,95); py=rg.uniform(34,190)
    if any(np.hypot(px-u,py-v)<4.5 for u,v in hs): continue
    if len(protos)<6: G=Geo(); tree(G,kinds[len(protos)%3]); protos.append(G.build(sc,VV,'t'))
    for o in protos[rg.integers(0,6) if len(protos)==6 else -1]:
        q=o.copy(); q.location=(px,py,-14.9); s=rg.uniform(1.3,2.3); q.scale=(s,)*3; q.rotation_euler=(0,0,rg.random()*6); sc.collection.objects.link(q)
for pr in protos:
    for o in pr: o.location=(0,-60,0)
# 人
def put(kind,x,y,ang,pose,hero=False,look=look):
    A=Actor(sc,look,kind,M,hero); P=poses.archer() if kind=='archer' else poses.spearman(); p=dict(P[pose[0]][pose[1]]); A.set(p); A.root.location=(x,y,ridge(np.array(x),np.array(y))); A.root.rotation_euler=(0,0,math.radians(ang)); return A
put('spear',.80,-.55,146,('idle',0),True); put('archer',.30,2.7,196,('idle',0)); put('spear',1.92,1.1,168,('idle',0)); put('archer',2.55,3.0,160,('idle',0)); put('spear',.95,4.6,186,('idle',0))
sc.render.filepath=out; bpy.ops.render.render(write_still=True)
