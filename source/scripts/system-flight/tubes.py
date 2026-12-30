"""Centre lines of the flow path tubing, in flow order, in world space at the docked pose → tubes.json"""
import bpy,sys,json
bpy.ops.wm.open_mainfile(filepath=sys.argv[1]); sc=bpy.context.scene; sc.frame_set(7); dg=bpy.context.evaluated_depsgraph_get()
Dn=set(o.name for o in bpy.data.collections['03   /   IC-150D    ·    Cations'].all_objects if o)
A={};D={}
for o in bpy.data.objects:
    if o.type!='CURVE' or o.name.startswith(('Standby','Tray')): continue
    M=o.evaluated_get(dg).matrix_world; P=[list(M@q.co.to_3d()) for q in o.data.splines[0].points]
    (D if o.name in Dn else A)[o.name]=P
import math
near=lambda P,Q:max(math.dist([p[0]-266,p[1],p[2]],q) for p,q in zip(P,Q))
for n,P in A.items():
    m=[(near(Q,P),k) for k,Q in D.items() if len(Q)==len(P)]; print(n,len(P),'twin',min(m) if m else None, [round(x) for x in P[0]],'→',[round(x) for x in P[-1]])
json.dump(A,open('tubes.json','w'))
