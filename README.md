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
- The short camera move uses the existing 840 pixel frame sequence. It returns to a detailed still at either end. Each of the 12 motion packs contains seven consecutive WebP images. Each RIFF file ends eight bytes after its declared size. If any pack fails, the two stills still work. Reduced motion and data saving skip the packs.
- The six-port valve uses the existing orthographic image. The cyan path shows eluent and the pink path shows sample.
- After the tray, the camera pushes into the valve and then follows one continuous flow path. `opening/world.js` places the column, suppressor and cell cutaways side by side in their shared 160 × 90 field and joins their tube stubs with drawn tubing. One damped camera moves along that path. The sample plug separates into seven bands in the column, and each band reaches the middle of the cell at its Part A retention time. Eluent keeps flowing while the page is still. At the results, the camera pulls back to show the whole path under the chromatogram. Reduced motion cuts between the same shots.
- The seven anion positions, peak times and trace follow the Part A example in `source/src/data/nexera.ts`. The trace is an illustrative reconstruction. The original interactive data section retains its own controls, references and method notes.
- The System section loads the nine rendered views from the Nexera IC Water study on demand. These are pre-rendered images. The site does not need a Blender installation.

### Maintenance

Keep `source/public/opening/` and the static copy in `opening/` identical. Vite copies the public directory when building. Both HTML entry points load the stylesheet and the module. The original React scene remains available if the image set fails to load.

Run `node source/tests/studio.mjs` from the repository root with Node 22.12+ to verify the two copies, frame boundaries and signal timing. For a visual review, serve the repository root with `python -m http.server 8000 --bind 127.0.0.1` and open `http://127.0.0.1:8000/`. Check the title at phone and desktop widths, scrub the valve in both directions, follow the seven peaks, switch between System views and try reduced motion.
