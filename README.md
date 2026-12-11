# Floating Phone Studio

**v1.0.3 — production candidate**

A local, browser-based 3D product animation and video production engine. No paid API, server-side rendering, or installation required.

![Editor UI](docs/editor-ui.png)

## Getting started

Open `index.html` in a current desktop Chrome or Edge browser. An internet connection is needed to load Three.js 0.170.0 from its pinned CDN URL. Use a WebGL-capable browser/GPU. Direct video encoding additionally requires supported WebCodecs codecs; PNG export is available as a fallback.

## Features

- Independent rotation, position, camera, background, alternative background, screen image, and overlay animation tracks.
- Continuous spline interpolation, independent easing, custom Bézier curves, velocity handles and angle unwrapping.
- Uploaded screen and background images with timed cuts and crossfades.
- Animated linear gradients and vignettes.
- Portable `.phoneproject.json` files containing settings, keyframes and uploaded images.
- Deterministic PNG frames, silent MP4/WebM video export, web presets and poster images.
- Improved rounded hardware geometry, smoothed normals and master-quality video export.

## Workflow

1. Set your scene, aspect ratio and timeline duration.
2. Create keyframes and add images or background overlays.
3. Save a project locally before closing the editor.
4. Export video or PNG frames. Use a web preset for lightweight looping website animations.

## Repository and development

`index.html` is based on the standalone v1.0.3 production candidate, with original, generic SVG demonstration imagery replacing the prior embedded reference assets. The screen remains 466 × 1010 pixels.

Keep `main` stable. Use feature/fix branches, test saved-project compatibility, and tag validated releases. Do not commit personal projects, user screenshots or exported videos. The current build contains only generic bundled demo imagery. User-uploaded assets and saved projects remain local unless explicitly shared. Review repository history separately before publishing. No public/open-source license is granted by this import.

## Validation status

User-confirmed: project save/reopen, editor startup and correction of the visible metallic faceting in exported video. Full cross-browser, GPU, codec and regression validation remains pending. Do not assume all features work on all browsers.
