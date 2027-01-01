"""The opening shot, from Nexera-IC-Drawer-Motion.blend: closed system to open tray.
  python3 opening.py <Drawer-Motion.blend> path          → opening.json, op_v.f4, op_t.i4, op_p.i4
  python3 opening.py <Drawer-Motion.blend> render <near|wide> <outdir> <width> <samples>
Thirteen views evenly spaced along the move, framed like the System flight (5:4, and its surroundings)."""
import bpy, sys, json, math, os
import numpy as np
src, job = sys.argv[1], sys.argv[2]
bpy.ops.wm.open_mainfile(filepath=src)
sc = bpy.context.scene; O = bpy.data.objects; cam = sc.camera; drawer = O['SI   |   drawer']
SHOTS = 13
def state(f):
    sc.frame_set(int(f), subframe=f - int(f))
    m = cam.matrix_world; q = m.to_quaternion()
    return [*m.translation, *q, cam.data.lens, drawer.matrix_world.translation.y]
# How far the picture moves per frame: the camera's travel and the drawer's, over the distance looked across.
fr = np.linspace(1, 85, 337); S = np.array([state(f) for f in fr])
for i in range(1, len(S)):
    if S[i, 3:7] @ S[i-1, 3:7] < 0: S[i, 3:7] *= -1
step = np.linalg.norm(np.diff(S[:, :3], axis=0), axis=1) + .6*np.abs(np.diff(S[:, 8])) + 900*np.linalg.norm(np.diff(S[:, 3:7], axis=0), axis=1)
way = np.concatenate([[0], np.cumsum(step)]); way /= way[-1]
keys = [float(np.interp(k/(SHOTS-1), way, fr)) for k in range(SHOTS)]
if job == 'path':
    # Eight samples from each view to the next, evenly spaced in distance: position, rotation, lens, drawer.
    even = [float(np.interp(k/((SHOTS-1)*8), way, fr)) for k in range((SHOTS-1)*8+1)]
    P = np.array([state(f) for f in even])
    for i in range(1, len(P)):
        if P[i, 3:7] @ P[i-1, 3:7] < 0: P[i, 3:7] *= -1
    json.dump([[round(float(x), 6 if 3 <= j < 7 else 3) for j, x in enumerate(r)] for r in P], open('opening.json', 'w'))
    print('keys (frames)', [round(k-1, 1) for k in keys])
    sc.frame_set(1)
    for o in O:
        for m in o.modifiers:
            if m.type == 'BEVEL': m.segments = min(m.segments, 2)
    for c in bpy.data.curves:
        if hasattr(c, 'bevel_resolution') and c.bevel_resolution > 2: c.bevel_resolution = 2
    sc.view_layers[0].update(); dg = bpy.context.evaluated_depsgraph_get()
    moving = {o.name for o in [drawer]+list(drawer.children_recursive)}
    V, T, P, n = [], [], [], 0
    for o in O:
        if o.type not in ('MESH', 'CURVE') or not o.visible_camera or o.hide_render or o.name.startswith('Standby'): continue
        e = o.evaluated_get(dg); m = e.to_mesh()
        if not m or not m.vertices: continue
        m.calc_loop_triangles()
        v = np.empty(len(m.vertices)*3, 'f4'); m.vertices.foreach_get('co', v); M = np.array(e.matrix_world)
        V.append(v.reshape(-1, 3) @ M[:3, :3].T + M[:3, 3])
        t = np.empty(len(m.loop_triangles)*3, 'i4'); m.loop_triangles.foreach_get('vertices', t)
        T.append(t.reshape(-1, 3)+n); P.append(np.full(len(t)//3, int(o.name in moving), 'i4')); n += len(V[-1]); e.to_mesh_clear()
    np.concatenate(V).astype('f4').tofile('op_v.f4'); np.concatenate(T).astype('i4').tofile('op_t.i4'); np.concatenate(P).tofile('op_p.i4')
    print('tris', sum(map(len, T)), 'moving', int(np.concatenate(P).sum()))
else:
    field, out, width, samples = sys.argv[3], sys.argv[4], int(sys.argv[5]), int(sys.argv[6])
    wide = field == 'wide'; L, R, U = 2.4, 1.5, 1.5; span = (L+R)/2
    sc.timeline_markers.clear(); sc.camera = cam
    sc.render.resolution_x, sc.render.resolution_y, sc.render.resolution_percentage = width, round(width*4*U/(5*span)) if wide else width*4//5, 100
    sc.cycles.samples = samples; sc.render.image_settings.file_format = 'PNG'; os.makedirs(out, exist_ok=True)
    still = cam.copy(); still.data = cam.data.copy(); still.animation_data_clear(); still.data.animation_data_clear(); sc.collection.objects.link(still); sc.camera = still
    for k in [0, 12, 6, 3, 9, 1, 2, 4, 5, 7, 8, 10, 11]:
        path = f'{out}/k{k:02d}.png'
        if os.path.exists(path): continue
        f = keys[k]; sc.frame_set(int(f), subframe=f-int(f))
        still.matrix_world = cam.matrix_world.copy(); still.data.lens = cam.data.lens
        if wide: still.data.lens /= span; still.data.shift_x = (R-L)/2/(2*span)
        sc.render.filepath = path; bpy.ops.render.render(write_still=True)
