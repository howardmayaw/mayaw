import bpy, numpy as np, math
from PIL import Image, ImageDraw
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True); return bpy.context.scene
def setup(sc,res,samples=32,transparent=True,gpu=False):
    sc.render.engine='CYCLES'; c=sc.cycles; c.device='CPU'; c.samples=samples; c.use_denoising=True; c.denoiser='OPENIMAGEDENOISE'; c.max_bounces=5; c.diffuse_bounces=2; c.glossy_bounces=2; c.transparent_max_bounces=12; c.use_adaptive_sampling=True; c.adaptive_threshold=.03
    sc.render.film_transparent=transparent; sc.render.resolution_x,sc.render.resolution_y=res; sc.render.resolution_percentage=100; sc.render.use_persistent_data=True; sc.render.threads_mode='FIXED'; sc.render.threads=2
    sc.view_settings.view_transform='AgX'; sc.view_settings.look='AgX - Medium High Contrast'; sc.render.image_settings.file_format='PNG'; sc.render.image_settings.color_mode='RGBA'
def sun(sc,rot=(34,0,-30),e=4.4,col=(1,.93,.82),angle=3):
    l=bpy.data.lights.new('sun','SUN'); l.energy=e; l.color=col; l.angle=math.radians(angle); o=bpy.data.objects.new('sun',l); o.rotation_euler=[math.radians(a) for a in rot]; sc.collection.objects.link(o); return o
def world(sc,col=(.62,.74,.9),s=.75):
    w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; b=w.node_tree.nodes['Background']; b.inputs[0].default_value=(*col,1); b.inputs[1].default_value=s
def camera(sc,scale,elev=38,target=(0,0,.6),dist=30):
    c=bpy.data.cameras.new('c'); c.type='ORTHO'; c.ortho_scale=scale; c.clip_end=500; o=bpy.data.objects.new('c',c); sc.collection.objects.link(o); e=math.radians(elev)
    o.location=(target[0],target[1]-dist*math.cos(e),target[2]+dist*math.sin(e)); o.rotation_euler=(math.pi/2-e,0,0); sc.camera=o; return o
def mesh(sc,name,V,F,mat=None,col=None,uv=None,smooth=True,rest=True):
    me=bpy.data.meshes.new(name); me.from_pydata([tuple(map(float,v)) for v in V],[],[list(map(int,f)) for f in F]); 
    if smooth: me.polygons.foreach_set('use_smooth',[True]*len(me.polygons))
    if col is not None: a=me.attributes.new('col','FLOAT_COLOR','POINT'); a.data.foreach_set('color',np.c_[np.asarray(col,float),np.ones(len(V))].ravel())
    if rest: a=me.attributes.new('rest','FLOAT_VECTOR','POINT'); a.data.foreach_set('vector',np.asarray(V,float).ravel())
    if uv is not None:
        l=me.uv_layers.new(name='uv'); idx=np.zeros(len(me.loops),int); me.loops.foreach_get('vertex_index',idx); l.data.foreach_set('uv',np.asarray(uv,float)[idx].ravel())
    if mat: me.materials.append(mat)
    me.update(); o=bpy.data.objects.new(name,me); sc.collection.objects.link(o); return o
def mat(name,base=None,rough=.7,noise=None,bump=0,scale=60,attr=False,sheen=0,sss=0,spec=.3,img=None,vary=.0,stretch=None,backface=None,emit=None,coord='rest'):
    m=bpy.data.materials.new(name); m.use_nodes=True; N=m.node_tree.nodes; L=m.node_tree.links; b=N['Principled BSDF']; I=b.inputs
    I['Roughness'].default_value=rough; I['Specular IOR Level'].default_value=spec
    if sheen: I['Sheen Weight'].default_value=sheen; I['Sheen Roughness'].default_value=.5
    if sss: I['Subsurface Weight'].default_value=sss; I['Subsurface Radius'].default_value=(.9,.35,.2); I['Subsurface Scale'].default_value=.012
    if coord=='rest': t=N.new('ShaderNodeAttribute'); t.attribute_name='rest'; co=t.outputs['Vector']
    else: t=N.new('ShaderNodeTexCoord'); co=t.outputs['Object']
    if stretch: mp=N.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value=stretch; L.new(co,mp.inputs[0]); co=mp.outputs[0]
    n=N.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=scale; n.inputs['Detail'].default_value=5; L.new(co,n.inputs['Vector'])
    if img is not None: x=N.new('ShaderNodeTexImage'); x.image=img; u=N.new('ShaderNodeUVMap'); u.uv_map='uv'; L.new(u.outputs[0],x.inputs[0]); src=x.outputs[0]
    elif attr: a=N.new('ShaderNodeAttribute'); a.attribute_name='col'; src=a.outputs['Color']
    else: r=N.new('ShaderNodeRGB'); r.outputs[0].default_value=(*base,1); src=r.outputs[0]
    if vary:
        h=N.new('ShaderNodeHueSaturation'); mr=N.new('ShaderNodeMapRange'); mr.inputs['From Min'].default_value=.3; mr.inputs['From Max'].default_value=.7; mr.inputs['To Min'].default_value=1-vary; mr.inputs['To Max'].default_value=1+vary; L.new(n.outputs[0],mr.inputs[0]); L.new(mr.outputs[0],h.inputs['Value']); L.new(src,h.inputs['Color']); src=h.outputs[0]
    L.new(src,I['Base Color'])
    if bump: bp=N.new('ShaderNodeBump'); bp.inputs['Strength'].default_value=bump; bp.inputs['Distance'].default_value=.01; L.new(n.outputs[0],bp.inputs['Height']); L.new(bp.outputs[0],I['Normal'])
    if emit: I['Emission Color'].default_value=(*emit[0],1); I['Emission Strength'].default_value=emit[1]
    return m
def pil(img,name):
    a=np.asarray(img.convert('RGBA'),float)/255; a=np.flipud(a); im=bpy.data.images.new(name,img.width,img.height,alpha=True); im.colorspace_settings.name='sRGB'; im.pixels.foreach_set(a.astype(np.float32).ravel()); im.pack(); return im
def person_mats():
    s=Image.new('RGB',(256,128),'#a8181d'); d=ImageDraw.Draw(s) # 斜背帶：紅底、兩側白方片、中間白圓扣
    d.rectangle((0,0,256,7),fill='#141214'); d.rectangle((0,120,256,127),fill='#141214')
    for x in range(0,256,64): d.rectangle((x+8,14,x+44,34),fill='#eee8dc'); d.rectangle((x+8,94,x+44,114),fill='#eee8dc')
    for x in range(0,256,128): d.ellipse((x+34,44,x+74,84),fill='#f5f1e8',outline='#8a8378',width=3); d.rectangle((x+90,58,x+118,70),fill='#24703f')
    b=Image.new('RGB',(128,96),'#ae1a1f'); d=ImageDraw.Draw(b); d.rectangle((26,22,102,74),fill='#f0ebe0')
    return dict(skin=mat('skin',(.235,.108,.056),.52,bump=.12,scale=45,sss=.12,spec=.4,vary=.10),eye=mat('eye',(.55,.5,.45),.2),cloth=mat('cloth',attr=True,rough=.85,bump=.5,scale=16,sheen=.15,vary=.16),
      weave=mat('weave',attr=True,rough=.85,bump=.6,scale=60,vary=.22,stretch=(1,1,3)),hemp=mat('hemp',attr=True,rough=.95,bump=.7,scale=30,vary=.25),hide=mat('hide',attr=True,rough=.6,bump=.5,scale=40,vary=.3),
      yarn=mat('yarn',attr=True,rough=.9,bump=.3,scale=90,vary=.2),hair=mat('hair',attr=True,rough=.42,bump=1.0,scale=90,stretch=(1,1,.08),vary=.5,spec=.5),feather=mat('feather',attr=True,rough=.6,vary=.2,scale=80),bead=mat('bead',attr=True,rough=.25),
      sash=mat('sash',img=pil(s,'sash'),rough=.75,bump=.25,scale=60),band=mat('band',img=pil(b,'band'),rough=.8,bump=.25,scale=60),
      wood=mat('wood',(.21,.115,.055),.6,bump=.4,scale=20,stretch=(1,1,.1),vary=.35),steel=mat('steel',(.5,.52,.54),.32,spec=.8,bump=.2,scale=30),bind=mat('bind',(.35,.03,.03),.9,bump=.5,scale=80),string=mat('string',(.8,.74,.6),.8))
