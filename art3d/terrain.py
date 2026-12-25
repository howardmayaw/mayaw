import sys, math, time
import village; from village import *
from scipy.ndimage import gaussian_filter, map_coordinates
scale=float(sys.argv[1]); out=sys.argv[2]; crop=[float(a) for a in sys.argv[3].split(',')] if len(sys.argv)>3 else [0,0,1,1]
rg=np.random.default_rng(3); village.R=rg; S=math.sin(math.radians(35)); W,H=2560,1080
X=lambda x:(np.asarray(x)-1280)/50; Y=lambda y:-(np.asarray(y)-540)/50/S
def fbm(h,w,base,oct=5):
    a=np.zeros((h,w));am=1;t=0
    for o in range(oct): a+=am*gaussian_filter(rg.normal(size=(h,w)),base/2**o,mode='wrap')*(base/2**o); t+=am; am*=.55
    return (a-a.mean())/a.std()
h,w=540,1280; yy,xx=np.mgrid[0:h,0:w]*2.0; n1=fbm(h,w,26); n2=fbm(h,w,60,4)
def seg(px,wd):
    d=np.full((h,w),1e9)
    for (x0,y0),(x1,y1) in zip(px,px[1:]):
        t=np.clip(((xx-x0)*(x1-x0)+(yy-y0)*(y1-y0))/((x1-x0)**2+(y1-y0)**2+1e-9),0,1); d=np.minimum(d,np.hypot(xx-x0-t*(x1-x0),yy-y0-t*(y1-y0)))
    return d-wd
curve=[(x,540+46*math.sin((x-300)/235)+18*math.sin(x/90)) for x in range(300,2261,40)]
D=seg(curve,25)
for m in (0,1):
    f=(lambda x:W-x) if m else (lambda x:x)
    D=np.minimum(D,np.hypot((xx-f(330))/1.35,(yy-575))-112); 
    for p in ([(330,560),(420,380),(560,250),(620,215)],[(330,560),(440,720),(570,800),(625,775)],[(330,560),(240,330),(260,220)],[(330,580),(230,760),(255,860)]): D=np.minimum(D,seg([(f(a),b) for a,b in p],12))
D=np.minimum(D,np.hypot((xx-1290)/1.7,yy-545)-62)
n3=fbm(h,w,5,3); dirt=1/(1+np.exp((D+n1*8+n3*7)/3.2)); dry=np.clip(.5+n2*.33,0,1); thin=1/(1+np.exp((D+n1*8+n3*7+5)/9))
np.save('/tmp/dirt.npy',dirt)
sc=reset(); full=(round(W*1.5*scale),round(H*1.5*scale)); setup(sc,full,int(sys.argv[4]) if len(sys.argv)>4 else 24,transparent=False); sun(sc,rot=(36,0,-28)); world(sc); M=vmats()
camera(sc,51.2,35,(0,0,0),80)
im=bpy.data.images.new('mask',w,h,float_buffer=True); im.colorspace_settings.name='Non-Color'; im.pixels.foreach_set(np.flipud(np.dstack([dirt,dry,np.clip(.5+n1*.25,0,1),np.ones((h,w))])).astype(np.float32).ravel())
g=bpy.data.materials.new('ground'); g.use_nodes=True; N=g.node_tree.nodes;L=g.node_tree.links; b=N['Principled BSDF']; b.inputs['Roughness'].default_value=.95; b.inputs['Specular IOR Level'].default_value=.12
t=N.new('ShaderNodeTexImage'); t.image=im; u=N.new('ShaderNodeUVMap'); u.uv_map='uv'; L.new(u.outputs[0],t.inputs[0]); s=N.new('ShaderNodeSeparateColor'); L.new(t.outputs[0],s.inputs[0]); co=N.new('ShaderNodeTexCoord')
def noise(sc_,det=6): q=N.new('ShaderNodeTexNoise'); q.inputs['Scale'].default_value=sc_; q.inputs['Detail'].default_value=det; L.new(co.outputs['Object'],q.inputs['Vector']); return q.outputs[0]
def ramp(src,*st):
    r=N.new('ShaderNodeValToRGB'); L.new(src,r.inputs[0]); e=r.color_ramp.elements
    while len(e)<len(st): e.new(.5)
    for q,(p,c) in zip(e,st): q.position=p; q.color=(*C2(c),1)
    return r.outputs[0]
def mix(f,a,b_):
    m=N.new('ShaderNodeMix'); m.data_type='RGBA'; L.new(f,m.inputs[0]); L.new(a,m.inputs[6]); L.new(b_,m.inputs[7]); return m.outputs[2]
grass=ramp(noise(2.2),(.3,'#3d4824'),(.5,'#55602f'),(.7,'#6d6d3c')); soil=ramp(noise(9,14),(.30,'#4f412d'),(.47,'#6d5b40'),(.56,'#7d6a4c'),(.70,'#94805e')); soil=mix(ramp(noise(1.1,4),(.4,'#000000'),(.62,'#8a8a8a')),soil,ramp(noise(30,12),(.35,'#55452f'),(.5,'#77654a'),(.68,'#a08c68'))); L.new(mix(s.outputs[0],grass,soil),b.inputs['Base Color'])
bp=N.new('ShaderNodeBump'); bp.inputs['Strength'].default_value=.9; bp.inputs['Distance'].default_value=.05; L.new(noise(16,14),bp.inputs['Height']); L.new(bp.outputs[0],b.inputs['Normal'])
Lx,Ly=25.6,H/50/S/2; pl=mesh(sc,'ground',[[-Lx-4,-Ly-4,0],[Lx+4,-Ly-4,0],[Lx+4,Ly+4,0],[-Lx-4,Ly+4,0]],[[0,1,2,3]],g,uv=[[-4/51.2,-4/(2*Ly)],[1+4/51.2,-4/(2*Ly)],[1+4/51.2,1+4/(2*Ly)],[-4/51.2,1+4/(2*Ly)]])
# 草：做幾叢，再撒到整片地上
def gmat(name,cols):
    m=bpy.data.materials.new(name); m.use_nodes=True; n=m.node_tree; b=n.nodes['Principled BSDF']; b.inputs['Roughness'].default_value=.65; b.inputs['Specular IOR Level'].default_value=.2
    oi=n.nodes.new('ShaderNodeObjectInfo'); at=n.nodes.new('ShaderNodeAttribute'); at.attribute_name='col'; ge=n.nodes.new('ShaderNodeNewGeometry'); q=n.nodes.new('ShaderNodeTexNoise'); q.inputs['Scale'].default_value=.16; q.inputs['Detail'].default_value=3; n.links.new(ge.outputs['Position'],q.inputs['Vector'])
    ad=n.nodes.new('ShaderNodeMath'); ad.operation='MULTIPLY_ADD'; ad.inputs[1].default_value=.34; n.links.new(oi.outputs['Random'],ad.inputs[0]); sb=n.nodes.new('ShaderNodeMath'); sb.operation='SUBTRACT'; sb.inputs[1].default_value=.17; n.links.new(q.outputs[0],sb.inputs[0]); n.links.new(sb.outputs[0],ad.inputs[2])
    r=n.nodes.new('ShaderNodeValToRGB'); n.links.new(ad.outputs[0],r.inputs[0]); e=r.color_ramp.elements
    while len(e)<len(cols): e.new(.5)
    for q_,(p,c) in zip(e,cols): q_.position=p; q_.color=(*C2(c),1)
    mu=n.nodes.new('ShaderNodeMix'); mu.data_type='RGBA'; mu.blend_type='MULTIPLY'; mu.inputs[0].default_value=1; n.links.new(r.outputs[0],mu.inputs[6]); n.links.new(at.outputs['Color'],mu.inputs[7]); n.links.new(mu.outputs[2],b.inputs['Base Color'])
    t=n.nodes.new('ShaderNodeBsdfTranslucent'); n.links.new(mu.outputs[2],t.inputs[0]); mx=n.nodes.new('ShaderNodeMixShader'); mx.inputs[0].default_value=.3; n.links.new(b.outputs[0],mx.inputs[1]); n.links.new(t.outputs[0],mx.inputs[2]); n.links.new(mx.outputs[0],n.nodes['Material Output'].inputs[0]); return m
GM=gmat('grass',[(.25,'#5f7a33'),(.42,'#7d9140'),(.58,'#96a04c'),(.78,'#b3a960')])
def clump(n,L0,spread,wd,name,mat_=GM):
    a=rg.random(n)*6.28; r=rg.random(n)**.6*spread; P=np.stack([np.cos(a)*r,np.sin(a)*r,0*a],1); D=np.stack([np.cos(a)*rg.uniform(.1,.9,n),np.sin(a)*rg.uniform(.1,.9,n),np.ones(n)],1)+rg.normal(0,.18,(n,3)); D/=np.linalg.norm(D,axis=1,keepdims=True); G=Geo(); G.straw(P,D,np.cross(D,rg.normal(0,1,(n,3))),rg.uniform(L0*.5,L0,n),wd,[np.array([1.,1,1]),np.array([.8,.85,.75])])
    v,f,c,_=G.b['straw']; return mesh(sc,name,np.concatenate(v),f,mat_,np.concatenate(c),smooth=False)
def scatter(child,P,sz):
    n=len(P); a=rg.random(n)*6.28; V=np.zeros((n*3,3)); s=sz*1.52/2
    for k in range(3): V[k::3]=P+np.stack([np.cos(a+k*2.0944)*s,np.sin(a+k*2.0944)*s,0*a],1)
    o=mesh(sc,'sc',V,[[i*3,i*3+1,i*3+2] for i in range(n)],rest=False); o.instance_type='FACES'; o.use_instance_faces_scale=True; o.show_instancer_for_render=False; child.parent=o
def pts(n,keep):
    x=rg.random(n)*W; y=rg.random(n)*H; k=rg.random(n)<keep(map_coordinates(thin,[y/2,x/2],order=1,mode='nearest'),map_coordinates(n1,[y/2,x/2],order=1,mode='nearest')); return np.stack([X(x[k]),Y(y[k]),0*x[k]],1)
for i in range(7): P=pts(26000,lambda d,n:np.clip(1-d*1.15,0.02,1)); scatter(clump(34,.105,.11,.0065,f'c{i}'),P,rg.uniform(.75,1.35,len(P)))
for i in range(3): P=pts(2400,lambda d,n:np.clip(1-d*1.6,0,1)*(n>.35)); scatter(clump(46,.23,.10,.0075,f't{i}'),P,rg.uniform(.7,1.2,len(P)))
def bits(name,col,n,r,keep):
    G=Geo(); blob(G,'rock',(0,0,r*.4),r,C2(col),(1,.8,.6)); v,f,c,_=G.b['rock']; ch=mesh(sc,name,np.concatenate(v),f,M['rock'],np.concatenate(c)); P=pts(n,keep); scatter(ch,P,rg.uniform(.4,1.5,len(P)))
bits('s0','#8b7d63',22000,.016,lambda d,n:np.clip(d,.0,1)); bits('s1','#857c6c',2600,.035,lambda d,n:np.clip(d,.03,.8)); bits('s2','#6f675a',900,.06,lambda d,n:np.clip(d*.3,.05,.3))
for col in ('#e9e4d2','#d8b53a','#b7a2c8'):
    G=Geo(); 
    for k in range(5): p=np.array([rg.normal(0,.07),rg.normal(0,.07),rg.uniform(.06,.13)]); G.add('leafs',[p+[.017*np.cos(a),.017*np.sin(a),.004*(j%2)] for j,a in enumerate(np.linspace(0,6.28,7)[:-1])],[[0,1,2,3,4,5]],C2(col))
    v,f,c,_=G.b['leafs']; ch=mesh(sc,'fl',np.concatenate(v),f,M['leafs'],np.concatenate(c)); P=pts(1500,lambda d,n:np.clip(1-d*2,0,1)*(n>.9)); scatter(ch,P,rg.uniform(.7,1.2,len(P)))
r=sc.render; 
if crop!=[0,0,1,1]: r.use_border=True; r.use_crop_to_border=True; r.border_min_x,r.border_max_x=crop[0],crop[2]; r.border_min_y,r.border_max_y=1-crop[3],1-crop[1]
t0=time.time(); r.filepath=out; bpy.ops.render.render(write_still=True); print('TERRAIN',time.time()-t0)
