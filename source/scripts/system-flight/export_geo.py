"""Raw triangles of the Studio model in world space at the closed pose, tagged by moving part."""
import sys
STUDIO=sys.argv[1]; HERE=__import__('os').path.dirname(__import__('os').path.abspath(__file__))
sys.argv=['flight.py',STUDIO,'/tmp/none','840','1']
exec(open(HERE+'/flight.py').read())
import numpy as np, json
for n,o in ic.items(): o.matrix_basis=base[n].copy()
for o in O:
    for m in o.modifiers:
        if m.type=='BEVEL': m.segments=min(m.segments,2)
for c in bpy.data.curves:
    if hasattr(c,'bevel_resolution') and c.bevel_resolution>2: c.bevel_resolution=2
for o in DUAL: o.hide_render=o.hide_viewport=False; o.hide_set(False)
sc.view_layers[0].update()
names=['SI   |   drawer','IC-150   |   left access panel','IC-150   |   oven door','IC-150D','IC-150D   |   left access panel','IC-150D   |   oven door']
part={}
for i in (0,1,2,3,4,5):       # the doors come after their cabinet, so they win
    for o in [ic[names[i]]]+list(ic[names[i]].children_recursive): part[o.name]=i+1
dg=bpy.context.evaluated_depsgraph_get()
V=[];T=[];P=[];nv=0
for o in O:
    if o.type not in('MESH','CURVE') or not o.visible_camera or o.name.startswith('Standby'): continue
    e=o.evaluated_get(dg); m=e.to_mesh()
    if not m or not m.vertices: continue
    m.calc_loop_triangles()
    v=np.empty(len(m.vertices)*3,'f4'); m.vertices.foreach_get('co',v); v=v.reshape(-1,3)
    M=np.array(o.matrix_world); v=v@M[:3,:3].T+M[:3,3]
    t=np.empty(len(m.loop_triangles)*3,'i4'); m.loop_triangles.foreach_get('vertices',t)
    V.append(v);T.append(t.reshape(-1,3)+nv);P.append(np.full(len(t)//3,part.get(o.name,0),'i4'));nv+=len(v)
    e.to_mesh_clear()
V=np.concatenate(V).astype('f4');T=np.concatenate(T);P=np.concatenate(P)
V.tofile('geo_v.f4');T.astype('i4').tofile('geo_t.i4');P.tofile('geo_p.i4')
print('verts',len(V),'tris',len(T),np.bincount(P))
flat=lambda m:[round(x,6) for r in m for x in r]
rig={'poses':[{'t':list(t),'q':list(q),'d':d,'lens':l} for t,q,d,l in poses],'sensor':36,'wide':WIDE,'square':SQUARE,
 'parent':{n:flat(ic[n].parent.matrix_world@ic[n].matrix_parent_inverse if ic[n].parent else ic[n].matrix_parent_inverse) for n in names}}
json.dump(rig,open('rig.json','w'),indent=1)
# Ground truth at a few g: camera and part matrices straight from Blender.
truth={}
rest={n:ic[n].matrix_world.copy() for n in names}
for g in (.5,1.4,3.3,5.5,6.4):
    camera_at(g);hardware(g);sc.view_layers[0].update()
    truth[g]={'cam':flat(flight.matrix_world),'lens':flight.data.lens,'parts':[flat(ic[n].matrix_world@rest[n].inverted()) for n in names]}
json.dump(truth,open('truth.json','w'))
