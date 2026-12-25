import sys, os, math, time, json
from figure import *; import poses
PPM=75; RW,RH=390,330; out='./units'; os.makedirs(out,exist_ok=True)
DIRS=[0,45,90,135,180,225,270,315]
from bpy_extras.object_utils import world_to_camera_view as w2c
from mathutils import Vector
def border(sc,A):
    # 只算人物和影子會出現的範圍，省時間
    bpy.context.view_layer.update(); P=[]
    obs=[o for o,_ in A.obs if o.name.split('.')[0] in ('skin','top','feather','skirt','kilt','cape','hair')]+A.sp+(A.arrow+[A.bow,A.str] if A.kind=='archer' else [])
    for o in obs:
        c=np.zeros(len(o.data.vertices)*3,np.float32); o.data.vertices.foreach_get('co',c); c=c.reshape(-1,3); m=np.array(o.matrix_world); c=c[::max(1,len(c)//400)]; P.append(c@m[:3,:3].T+m[:3,3])
    P=np.concatenate(P); sh=P.copy(); d=np.array([np.sin(math.radians(15))*math.tan(math.radians(34)),np.cos(math.radians(15))*math.tan(math.radians(34))]); sh[:,:2]+=sh[:,2:3]*d; sh[:,2]=0
    q=np.array([w2c(sc,sc.camera,Vector(p))[:2] for p in np.concatenate([P[::3],sh[::3],P[P[:,2].argmax()][None],P[P[:,0].argmax()][None],P[P[:,0].argmin()][None]])]); lo=np.clip(q.min(0)-.05,0,1); hi=np.clip(q.max(0)+.05,0,1)
    r=sc.render; r.use_border=True; r.use_crop_to_border=False; r.border_min_x,r.border_min_y=map(float,lo); r.border_max_x,r.border_max_y=map(float,hi)
for look in sys.argv[1:]:
    of,kind=look.split('-'); hero=kind=='hero'; k='archer' if kind=='archer' else 'spear'
    sc=reset(); setup(sc,(RW,RH),12); sun(sc,rot=(34,0,-15)); world(sc); M=person_mats(); A=Actor(sc,of,k,M,hero); P=poses.archer() if k=='archer' else poses.spearman()
    camera(sc,RW/PPM,35,(0,0,1.0)); g=mesh(sc,'g',[[-9,-9,0],[9,-9,0],[9,9,0],[-9,9,0]],[[0,1,2,3]]); g.is_shadow_catcher=True
    t=time.time(); n=0
    for an,fr in P.items():
        dd=[45,315] if an=='die' else ([45,90,270,315] if an=='cry' and not hero else DIRS)
        for i,p in enumerate(fr):
            A.set(p)
            for d in dd:
                fn=f'{out}/{look}_{an}{i}_{d}.png'; n+=1
                if os.path.exists(fn): continue
                A.root.rotation_euler=(0,0,math.radians(d)); border(sc,A); sc.render.filepath=fn; bpy.ops.render.render(write_still=True)
    print('DONE',look,n,round(time.time()-t),flush=True)
