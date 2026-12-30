"""Continuous camera flight through the nine Nexera IC Studio compositions.
Usage: python3 flight.py <Studio.blend> <outdir> <width> <samples> n1 n2 ...
n runs 0..84, twelve keys to a move. In the flight position g (0..7), station k is the Studio timeline frame k+1 (views 1-8). Between stations the
camera glides, the drawer slides, the doors swing on their hinges and the IC-150D slides in."""
import bpy, sys, math, mathutils, os
from mathutils import Vector, Matrix, Quaternion
src, out, width, samples = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4])
def progress(e):
    # Inverse of ease(): keys are evenly spaced along the camera path, not in time.
    lo, hi = 0.0, 1.0
    for _ in range(60):
        m = (lo + hi)/2
        if m*m*m*(m*(m*6-15)+10) < e: lo = m
        else: hi = m
    return (lo + hi)/2
# Each argument is a key number n: move n // PER, path fraction (n % PER) / PER.
PER = 12
NAMES = [f'k{int(x):03d}' for x in sys.argv[5:]]
G = [int(x)//PER + progress(int(x)%PER/PER) if int(x) < 7*PER else 7.0 for x in sys.argv[5:]]
os.makedirs(out, exist_ok=True)
bpy.ops.wm.open_mainfile(filepath=src)
sc = bpy.context.scene
O = bpy.data.objects
cams = [O[m.camera.name] for m in sorted(sc.timeline_markers, key=lambda m: m.frame)][:8]

# Freeze the per-frame visibility and drawer keys: everything is posed by hand below.
sc.frame_set(1)
for o in O:
    if o.animation_data: o.animation_data_clear()
DUAL = [o for o in bpy.data.collections['03   /   IC-150D    ·    Cations'].all_objects if o is not None]

ease = lambda u: u*u*u*(u*(u*6-15)+10)
seg = lambda a, b, u: ease(min(1, max(0, (u-a)/(b-a))))

# ---- camera: interpolate the point looked at, the viewing direction and the distance ----
def pose(c):
    m = c.matrix_world
    f = (m.to_quaternion() @ Vector((0, 0, -1))).normalized()
    p = m.translation.copy()
    d = (0 - p.y) / f.y if f.y > 1e-3 else 800      # distance to the instrument front (y = 0)
    return p + f*d, m.to_quaternion(), d, c.data.lens
poses = [pose(c) for c in cams]
flight = bpy.data.objects.new('Flight', bpy.data.cameras.new('Flight'))
sc.collection.objects.link(flight)
flight.data.sensor_width = cams[0].data.sensor_width
flight.data.sensor_fit = cams[0].data.sensor_fit
flight.data.clip_start, flight.data.clip_end = cams[0].data.clip_start, cams[0].data.clip_end
sc.timeline_markers.clear()
sc.camera = flight

def camera_at(g):
    k = min(6, int(g)); u = ease(g - k)
    (t0, q0, d0, l0), (t1, q1, d1, l1) = poses[k], poses[k+1]
    t = t0.lerp(t1, u); q = q0.slerp(q1, u); d = math.exp(math.log(d0)*(1-u) + math.log(d1)*u)
    # Pull back while travelling, more for longer moves, so each move reads as a move and not a zoom.
    d *= 1 + min(.7, 1.1*(t1 - t0).length/(d0 + d1)) * math.sin(math.pi*u)
    f = q @ Vector((0, 0, -1))
    flight.matrix_world = Matrix.Translation(t - f*d) @ q.to_matrix().to_4x4()
    flight.data.lens = l0 + (l1 - l0)*u

# ---- hardware ----
# Every door turns about its own outer edge: x = -125 for the left panel, x = +125 for the oven door,
# in the space of its cabinet. Neighbouring doors stop at 88 degrees so they clear each other.
WIDE, SQUARE = math.radians(105), math.radians(88)
LEFT, RIGHT = (-125, 3, 0), (125, 4, 0)
ic = {n: O[n] for n in ['IC-150   |   left access panel','IC-150   |   oven door','IC-150D   |   left access panel','IC-150D   |   oven door','IC-150D','SI   |   drawer']}
base = {n: o.matrix_basis.copy() for n, o in ic.items()}
def swing(name, hinge, sign, a):
    # Rotate a door's parent empty about a vertical hinge line through `hinge` (in its parent's space).
    h = Matrix.Translation(Vector(hinge))
    ic[name].matrix_basis = h @ Matrix.Rotation(sign*a, 4, 'Z') @ h.inverted() @ base[name]
def hardware(g):
    drawer = seg(.15, .95, g) * (1 - seg(1.02, 1.5, g))                 # out on the way to the tray, back in after
    ic['SI   |   drawer'].matrix_basis = Matrix.Translation((0, -182*drawer, 0)) @ base['SI   |   drawer']
    a = seg(1.12, 1.72, g) * (1 - seg(6.05, 6.85, g))         # IC-150 doors open for the interior views
    swing('IC-150   |   left access panel', LEFT, -1, WIDE*a)
    swing('IC-150   |   oven door', RIGHT, 1, SQUARE*a)
    slide = 1 - seg(5.05, 5.78, g)                                # IC-150D docks during the pull back
    ic['IC-150D'].matrix_basis = Matrix.Translation((460*slide, 0, 0)) @ base['IC-150D']
    hide = g < 5.04
    for o in DUAL: o.hide_render = hide
    b = (1 - seg(6.05, 6.85, g))
    swing('IC-150D   |   left access panel', LEFT, -1, SQUARE*b)
    swing('IC-150D   |   oven door', RIGHT, 1, WIDE*b)

# FIELD=wide renders the surroundings for the full-screen view: the same camera, with a frame that
# reaches 2.4 half-widths left, 1.5 right and 1.5 half-heights up and down of the normal 5:4 frame.
WIDE_FIELD = os.environ.get('FIELD') == 'wide'
L, R, V = 2.4, 1.5, 1.5
span = (L + R)/2
height = round(width*4*V/(5*span)) if WIDE_FIELD else width*4//5
sc.render.resolution_x, sc.render.resolution_y, sc.render.resolution_percentage = width, height, 100
sc.cycles.samples = samples
sc.render.image_settings.file_format = 'PNG'
for name, g in zip(NAMES, G):
    path = f'{out}/{name}.png'
    if os.path.exists(path): continue
    camera_at(g); hardware(g)
    if WIDE_FIELD:
        flight.data.lens /= span
        flight.data.shift_x = (R - L)/2/(2*span)
    sc.render.filepath = path
    bpy.ops.render.render(write_still=True)
