import bpy, numpy as np
from mathutils import Matrix
from stage import *; from outfit import *; import outfit
def lathe(prof,n=12):
    V=[];F=[]
    for z,r in prof: V+=[[np.cos(a)*r,np.sin(a)*r,z] for a in np.linspace(0,2*np.pi,n,endpoint=False)]
    for j in range(len(prof)-1): F+=[[j*n+i,j*n+(i+1)%n,(j+1)*n+(i+1)%n,(j+1)*n+i] for i in range(n)]
    return V,F
class Actor:
    def __init__(s,sc,outfit_name,kind,mats,hero=False):
        s.sc=sc; s.kind=kind; foe=outfit_name=='foe'
        s.H=Human(muscle=1.0 if hero else .85,thin=.45 if foe and not hero else 0,scale=1.07 if hero else 1); s.fig=Fig(s.H,outfit_name,hero); s.root=bpy.data.objects.new('root',None); sc.collection.objects.link(s.root); s.obs=[]
        for p in s.fig.parts:
            o=mesh(sc,p['name'],p['V'],p['F'],mats[p['mat']],p['col'],p['uv'],p['smooth']); o.parent=s.root; s.obs.append((o,p))
            if p['mat'] in ('cloth','weave','hemp') and p['name'] in ('top','leg','kilt','skirt','cape','waist','wrap'):
                m=o.modifiers.new('s','SOLIDIFY'); m.thickness=.006; m.offset=1
            if p['name'] in ('skin','top','leg','hair'): m=o.modifiers.new('u','SUBSURF'); m.levels=m.render_levels=1
        s.sp=[]; long=1.1 if hero else 1
        if kind!='archer':
            for nm,(V,F),m in (('shaft',lathe([(-1.05*long,.0),(-1.05*long,.012),(0,.0145),(1.0*long,.0125),(1.0*long,0)]),'wood'),('bind',lathe([(.84*long,.013),(.85*long,.021),(.97*long,.021),(.99*long,.014)]),'bind')): s.sp.append(mesh(sc,nm,V,F,mats[m]))
            L=.30*long; z0=.97*long; pr=[(0,.012),(.05,.016),(.10,.034),(.17,.030),(.25,.014),(.30,.0)]; V=[];F=[]
            for z,w in pr: V+=[[-w,0,z0+z*long],[0,-.006,z0+z*long],[w,0,z0+z*long],[0,.006,z0+z*long]]
            for j in range(5): F+=[[j*4+i,j*4+(i+1)%4,j*4+4+(i+1)%4,j*4+4+i] for i in range(4)]
            s.sp.append(mesh(sc,'head',V,F,mats['steel'],smooth=False))
            if hero and not foe: # 頭目的矛多一撮紅流蘇
                th=np.linspace(0,2*np.pi,26,endpoint=False); P=np.stack([np.cos(th)*.02,np.sin(th)*.02,0*th],1); V=[];F=[]
                for a in th:
                    b=len(V); d=np.array([np.cos(a),np.sin(a),0]); t=np.array([-d[1],d[0],0])
                    for k in range(4): q=k/3; o_=d*(.018+.03*np.sin(q*1.5))+np.array([0,0,.95*long-.17*q]); V+=[o_-t*.005,o_+t*.005,o_+d*.006]
                    for k in range(3): F+=[[b+k*3+j,b+k*3+(j+1)%3,b+k*3+3+(j+1)%3,b+k*3+3+j] for j in range(3)]
                s.sp.append(mesh(sc,'tuft',V,F,mats['bind']))
        else:
            s.bow=mesh(sc,'bow',*s.bowgeo(0)[0],mats['wood']); s.str=mesh(sc,'str',*s.bowgeo(0)[1],mats['string']); 
            s.arrow=[mesh(sc,'ash',*lathe([(-.72,0),(-.72,.005),(0,.005),(0,0)],6),mats['wood']),mesh(sc,'ahd',*lathe([(-.005,.012),(.05,0)],6),mats['steel']),mesh(sc,'afl',[[-.02,0,-.70],[.02,0,-.70],[.02,0,-.60],[-.02,0,-.60],[0,-.02,-.70],[0,.02,-.70],[0,.02,-.60],[0,-.02,-.60]],[[0,1,2,3],[4,5,6,7]],mats['bind'])]
        for o in s.sp+(s.arrow+[s.bow,s.str] if kind=='archer' else []): o.parent=s.root
    def bowgeo(s,pull):
        """弓在本地座標：弓身沿 Z，往 -Y 射；pull 是拉弦距離"""
        K=17; V=[];F=[]; tip=None
        for k in range(K):
            u=k/(K-1)*2-1; z=u*(.68-.10*pull); y=.0+(.17+.33*pull)*u*u; r=.014*(1-.55*abs(u)); V+=[[np.cos(a)*r,y+np.sin(a)*r,z] for a in np.linspace(0,2*np.pi,6,endpoint=False)]; tip=(y,abs(z)) 
        for k in range(K-1): F+=[[k*6+i,k*6+(i+1)%6,k*6+6+(i+1)%6,k*6+6+i] for i in range(6)]
        y,z=tip; P=[(0,y,-z),(0,max(y,.17+pull*.62),0),(0,y,z)]; v=[];f=[]
        for i,(a,b) in enumerate(zip(P,P[1:])):
            b0=len(v); w=.0045
            for p in (a,b): v+=[[p[0]-w,p[1]-w,p[2]],[p[0]+w,p[1]-w,p[2]],[p[0]+w,p[1]+w,p[2]],[p[0]-w,p[1]+w,p[2]]]
            f+=[[b0+j,b0+(j+1)%4,b0+4+(j+1)%4,b0+4+j] for j in range(4)]
        return (V,F),(v,f)
    def set(s,p):
        M=s.H.pose(p)
        for o,q in s.obs:
            if q['rigid']: o.matrix_parent_inverse=Matrix(); o.matrix_basis=Matrix(s.H.G[q['rigid']].tolist())
            else: o.data.vertices.foreach_set('co',s.H.skin(M,q['V'],q['W']).astype(np.float32).ravel()); o.data.update()
        def frame(P,D,Y): # 本地 +Z 對到 D，-Y 對到 Y
            z=norm(D); y=-norm(np.asarray(Y)-z*(np.asarray(Y)@z)); x=np.cross(y,z); m=np.eye(4); m[:3,0]=x;m[:3,1]=y;m[:3,2]=z;m[:3,3]=P; return Matrix(m.tolist())
        if 'spear' in p:
            m=frame(p['spear'][0],p['spear'][1],[.3,-1,.2])
            for o in s.sp: o.matrix_basis=m
        if 'bow' in p:
            P,D,Y,pull,nock=p['bow']; m=frame(P,D,Y)
            for o,g in zip((s.bow,s.str),s.bowgeo(pull)): o.data.vertices.foreach_set('co',np.array(g[0],np.float32).ravel()); o.data.update(); o.matrix_basis=m
            ny=.17+pull*.62; tail=np.array(m@__import__('mathutils').Vector((0,ny,0))); y=norm(Y)
            for o in s.arrow: o.hide_render=not nock; o.matrix_basis=frame(tail+y*.72,y,[0,0,1])
