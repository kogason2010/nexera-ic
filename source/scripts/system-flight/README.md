# System flight

Renders the System section's camera flight from `Nexera-IC-Studio.blend`. The .blend file is in the Blender Collection, not in this repo. Run with Blender 5.3 as a Python module (`pip install bpy`), from this folder:

    python3 flight.py <path>/Nexera-IC-Studio.blend stills 1100 32 0 1 2 3 4 5 6 7
    python3 flight.py <path>/Nexera-IC-Studio.blend frames 840 32 $(python3 -c "print(' '.join(f'{i/18:.6f}' for i in range(127)))")
    python3 pack.py <repo root>

Then copy `opening/tour-*.bin` and `opening/art/tour-*.webp` to `source/public/opening/`. Each 840 px frame takes about 45 s on two CPU cores.
