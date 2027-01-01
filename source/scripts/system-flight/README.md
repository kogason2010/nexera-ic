# System flight

The System section draws its camera flight live (`opening/flight.js`). It projects 67 Blender renders back onto the instrument's own geometry and blends the two nearest, so the camera can stop anywhere between them.

These scripts make its data from `Nexera-IC-Studio.blend`, which is in the Blender Collection and not in this repo. Run them with Blender 5.3 as a Python module (`pip install bpy numpy pillow`), from this folder:

    python3 flight.py <path>/Nexera-IC-Studio.blend keys 1100 32 $(seq 0 23) $(seq 24 2 60) $(seq 61 84)   # the renders, about 75 s each on two CPU cores
    FIELD=wide python3 flight.py <path>/Nexera-IC-Studio.blend wide 1170 32 $(seq 0 23) $(seq 24 2 60) $(seq 61 84)   # the same views, wider
    python3 export_geo.py <path>/Nexera-IC-Studio.blend                         # triangles, and the camera path (rig.json)
    gcc -O3 -ffast-math -shared -fPIC vis.c -o vis.so -lm && python3 cull.py    # keep only the triangles the flight ever sees
    python3 pack_mesh.py <repo root>/opening/flight-mesh.bin
    python3 pack.py <repo root>

`python3 tubes.py <path>/Nexera-IC-Studio.blend` writes the centre lines of the tubing (`tubes.json`). `LEGS` in `opening/flight.js` is the flow path made from them, simplified and put in order.

Then copy `opening/flight-*.bin` and `opening/art/tour-*.webp` to `source/public/opening/`.

The path and the moving parts are written twice: in `flight.py` for Blender and in `opening/flight.js` for the page. Change both together. `python3 rig.py` compares the same maths (a Python copy, used by `cull.py`) with Blender's own matrices. The cameras in `flight.js` are the list that `pack_mesh.py` prints.

## The opening

    python3 opening.py <path>/Nexera-IC-Drawer-Motion.blend path               # triangles and camera path
    python3 opening_mesh.py <repo root>/opening/opening-mesh.bin              # after building vis.so, above
    python3 opening.py <path>/Nexera-IC-Drawer-Motion.blend render near op_near 1100 32
    python3 opening.py <path>/Nexera-IC-Drawer-Motion.blend render wide op_wide 1170 32
    python3 pack_opening.py <repo root>
