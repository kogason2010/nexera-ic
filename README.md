# Nexera IC: unofficial interactive showcase

**Live site:** https://kogason2010.github.io/nexera-ic/

A cinematic, interactive explainer of ion chromatography built around the Shimadzu Nexera IC.

> Independent, unofficial project. Not affiliated with, sponsored or endorsed by Shimadzu Corporation.
> Nexera, Shim-pack and Shim-vial are trademarks of Shimadzu Corporation or its affiliated companies.

- **Repository root:** the built static site. Publishing to the Pages branch is a separate step.
- **`source/`:** the full React, three.js and GSAP project. See `source/README.md`.

## Blender tour

Scroll from the sample tray through the injection valve, column, membrane and conductivity cell. Reverse scrolling retraces the animation. In **System**, choose a module to see its installed view. Use **Inside** or **Cutaway** where available to inspect the interior. The instrument views and magnified sections are independent illustrations. Dimensions, fluid timing, particle sizes and plumbing in the visuals are schematic.

### Rendering and data

- The opening uses a 3840 × 3072 Blender Cycles master with 2000 and 1100 pixel variants. The open tray uses a separate 1800 × 1440 master. The column, suppressor and cell use 1728 × 972 transparent renders with 960 pixel variants. These five masters used adaptive sampling with a 32 sample ceiling.
- The opening shot, from the closed system to the open tray, is drawn live over the whole screen by `opening/flight.js`, like the System flight. It uses thirteen Blender renders from `Nexera-IC-Drawer-Motion.blend`, each with its surroundings (`opening-01.bin` to `opening-03.bin`), and `opening-mesh.bin` holds the geometry and the camera path. Until it has loaded, without WebGL 2, or with reduced motion or data saving, two stills fade into each other.
- **Suppression** (`opening/suppress.js`) shows ions crossing the membranes of the suppressor cutaway above the signal the conductivity cell would see. Both follow the scroll position. Retention times and peak proportions come from EPA 300.1 Part A and ASTM D6919-17. Ion counts, speeds and signal levels are illustrative, and the page says so.
- The six-port valve uses the existing orthographic image. The cyan path shows eluent and the pink path shows sample.
- After the tray, the camera pushes into the valve and then follows one continuous flow path. `opening/world.js` places the column, suppressor and cell cutaways side by side in their shared 160 × 90 field and joins their tube stubs with drawn tubing. One damped camera moves along that path. The sample plug separates into seven bands in the column, and each band reaches the middle of the cell at its Part A retention time. Eluent keeps flowing while the page is still. At the results, the camera pulls back to show the whole path under the chromatogram. Reduced motion cuts between the same shots.
- The seven anion positions, peak times and trace follow the Part A example in `source/src/data/nexera.ts`. The trace is an illustrative reconstruction. The original interactive data section retains its own controls, references and method notes.
- The System section is one continuous camera flight through `Nexera-IC-Studio.blend`, drawn live in WebGL by `opening/flight.js`. It visits the eight views in module order. Between views, the drawer slides out and back, the doors swing open on their hinges, the IC-150D slides in beside the IC-150, and the doors close again for the dual exterior.
- The flight is not a frame sequence. It projects 67 Blender renders, each with a wider one of its surroundings (`opening/flight-01.bin` to `flight-12.bin`), onto the instrument's geometry (`flight-mesh.bin`) and blends the two nearest for every pixel, so it moves at the display's refresh rate. Without WebGL 2, or with reduced motion, the section cuts between the eight stills (`art/tour-0` to `tour-7`). `Inside` and `Cutaway` still show the original IC views and cutaways. `source/scripts/system-flight/` rebuilds the data. The site does not need a Blender installation.
- The scene fills the screen behind the text, leans slightly with the pointer, and has labels pinned to the parts. Eluent runs through the model's own tubing, and a sample separates in the column in the order and spacing of the Part A retention times. The flow is schematic: speeds are chosen for the screen, and the tubing is simplified. On a slow device, the page draws fewer pixels to keep the motion smooth.

### Maintenance

Keep `source/public/opening/` and the static copy in `opening/` identical. Vite copies the public directory when building. Both HTML entry points load the stylesheet and the module. The original React scene remains available if the image set fails to load.

Run `node source/tests/studio.mjs` from the repository root with Node 22.12+ to verify the two copies, frame boundaries and signal timing. For a visual review, serve the repository root with `python -m http.server 8000 --bind 127.0.0.1` and open `http://127.0.0.1:8000/`. Check the title at phone and desktop widths, scrub the valve in both directions, follow the seven peaks, switch between System views and try reduced motion.
