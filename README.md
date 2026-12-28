# Nexera IC: unofficial interactive showcase

**Live site:** https://kogason2010.github.io/nexera-ic/

A cinematic, interactive explainer of ion chromatography built around the Shimadzu Nexera IC.

> Independent, unofficial project. Not affiliated with, sponsored or endorsed by Shimadzu Corporation.
> Nexera, Shim-pack and Shim-vial are trademarks of Shimadzu Corporation or its affiliated companies.

- **Repository root:** the built static site, served by GitHub Pages.
- **`source/`:** the full React, three.js and GSAP project. See `source/README.md`.

## Blender opening

The first 18% of the sticky hero uses a reversible system, tray and six-port injection sequence. The main site still owns the navigation, intro copy, scroll progress, tour and WebGL separation scene. Scroll up to replay the opening. The valve and its channels illustrate the switching principle. They are not manufacturer CAD or plumbing instructions.

The canonical files are in `source/public/opening/`. The matching `opening/` directory is the static Pages copy. Keep the two synchronized when deploying manually. Vite copies the public directory on build.

- `film.js` mounts a scoped visual layer after the hero appears. It falls back to the site's own hero on failure. With reduced motion or data saving enabled it uses a still and skips the moving frame packs.
- `system.webp` is frame 0. Each of the twelve numbered packs is seven consecutive WebP files concatenated in order, with no additional headers. Frame 1 starts pack 01. Read the little-endian RIFF length at byte 4 and add 8 for the complete file size. The loader validates all 84 boundaries.
- `valve.webp` is an orthographic Blender render. Its animated SVG paths share the camera's 100 by 90 field. The cyan trace is eluent and pink is sample.

For review, check the first screen, open tray, load and inject positions, then scroll past the guard column into ion exchange. Check reverse scrolling, the guided tour, narrow screens, and the reduced-motion fallback.
