# Development — v1.0.3 baseline

This is a behavior-preserving extraction, not an ES module rewrite. Source fragments retain the original shared module scope and initialization order. The browser entry point remains `index.html`; no hosting or npm build is required.

- `src/shell-start.html`, `src/shell-end.html`: UI markup and script boundaries
- `src/assets.js`: embedded reference images
- `src/startup.html`: startup diagnostics and Three.js loader
- `src/scene.js`: hardware, materials, lighting and shared state
- `src/screen.js`, `src/background.js`: images, gradients and overlays
- `src/playback.js`, `src/timeline.js`, `src/preview.js`: animation and UI
- `src/project.js`: project validation, save/load
- `src/frame-export.js`, `src/video-export.js`: render and encode

Edit the appropriate fragment, run `python build.py`, and commit the rebuilt `index.html` with its sources. `python build.py --check` verifies the generated file. Do not open fragments directly.

## Tests

Install Python dependencies with `python -m pip install -r requirements-test.txt`. Set `CHROMIUM_PATH` to a Chromium/Chrome executable (defaults to `/usr/bin/chromium`), then run `python tests/regression.py`. This uses real Chromium DOM and Canvas2D with Three.js scene and GPU upload stubs: it does not validate GPU rendering. The test exercises production timeline and persistence code, not a duplicate algorithm.

Open `index.html` in Chrome with internet access for the pinned Three.js CDN. Before merging, manually test live preview, a saved project round-trip, MP4 and WebM exports, and compare hardware reflections to v1.0.3. No Vercel deployment is required.

For numerical geometry and video container checks, install Node.js, FFmpeg and FFprobe (including `libx264` and `libvpx-vp9`), then run `python tests/render-regression.py`. The test exercises the production geometry generator with a minimal BufferGeometry stub, feeds real encoded frames to the production muxers, and verifies both outputs decode. It does not test WebCodecs or GPU shading.

## Baseline results

- Exact source rebuild and JavaScript parse: passed.
- Chromium DOM/Canvas2D suite (stubbed 3D renderer): passed.
- Geometry bounds, normal lengths, and winding: passed.
- MP4 and WebM muxers: 12 frames each, decoded by FFmpeg: passed.
- Full standalone browser launch: blocked by test environment navigation policy; CDN DNS also unavailable. Full WebGL, native save picker, and browser video encoding must still be tested locally.
