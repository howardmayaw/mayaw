import sys, math, os
from village import *; import village
only=sys.argv[1].split(',') if len(sys.argv)>1 else None; out='./props'; os.makedirs(out,exist_ok=True); PPM=75
items={}; BOT=dict(main=1.4,house=.95,range=.9,tower=1.0,frame=.95,pen=.8,penfront=.8,rubble=.8)
for t in (0,1):
    items.update({f'main{t}':(lambda g,t=t:b_main(g,t),6.6,5.0),f'house{t}':(lambda g,t=t:b_house(g,t),4.6,3.3),f'range{t}':(lambda g,t=t:b_range(g,t),4.4,3.2),f'tower{t}':(lambda g,t=t:b_tower(g,t),6.2,5.6),f'pen{t}':(lambda g,t=t:b_pen(g,t,'back'),3.2,2.6),f'penfront{t}':(lambda g,t=t:b_pen(g,t,'front'),3.2,2.6),f'rubble{t}':(lambda g,t=t:b_rubble(g,t),2.8,2.2),f'frame{t}':(lambda g,t=t:b_frame(g,t),3.2,2.8)})
# 竹圍依旁邊有沒有相連，分成 11 種接法。沒有相連時預設南北向，因為敵人從左右兩邊來
for t in (0,1):
    for a in ('ns','ew','ne','nw','es','sw','nes','nsw','new','esw','nesw'): items[f'fence-{a}{t}']=(lambda g,t=t,a=a:b_fence(g,t,a),3.4,4.6)
W=(('#ddd5c4','#4a3b30'),('#54473d','#2a221d'),('#b58a61','#6a4a34'))
for i,(w,k) in enumerate(W):
    for s in range(3): items[f'sheep{i}w{s}']=(lambda g,w=w,k=k,s=s:sheep(g,w,k,s),2.8,1.7)
    items[f'sheep{i}g']=(lambda g,w=w,k=k:sheep(g,w,k,0,1),2.8,1.7)
for k,(a,b) in dict(palm=(7.2,6.2),tree=(6.4,4.6),tree2=(4.4,3.2),bush=(2,1.6),grass=(2.2,2.4),rock=(1.8,1.4)).items(): items[k]=(lambda g,k=k:tree(g,k),a,b)
items['lamp']=(lamp,.8,.8)
for n,(f,w,h) in items.items():
    if only and n not in only: continue
    if not only and os.path.exists(f'{out}/{n}.png'): continue
    village.R=np.random.default_rng(sum(map(ord,n.rstrip('01')))); sc=reset(); setup(sc,(round(w*PPM),round(h*PPM)),32); sun(sc,rot=(36,0,-28)); world(sc); M=vmats(); g=Geo(); f(g); obs=g.build(sc,M); turn=(dict(main=24,house=28,range=22,tower=22,frame=28).get(n.rstrip('01'),0)*(-1 if n[-1]=='1' else 1)) if n[-1] in '01' else 0; BM=1.9 if n.startswith('fence') else BOT.get(n.rstrip('01'),.55)  # 正門朝向戰場：我方朝右、對方朝左
    for o in obs: o.rotation_euler=(0,0,math.radians(turn))
    e=math.radians(35); zc=(h/2-BM)/math.cos(e); camera(sc,max(w,h),35,(0,0,zc)); p=mesh(sc,'g',[[-19,-19,0],[19,-19,0],[19,19,0],[-19,19,0]],[[0,1,2,3]]); p.is_shadow_catcher=True
    sc.render.filepath=f'{out}/{n}.png'; bpy.ops.render.render(write_still=True); print('OK',n,flush=True)
