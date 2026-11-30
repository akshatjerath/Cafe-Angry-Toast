# Angry Toast Flow

One website, three modes (General, Tab, VR Preview), plus a guest page. Entry point after building: `site/index.html`; guest page `site/guest/`.

```
npm install
npm run build            # src/ + data/ + assets/models -> site/
npm test
node tests/flow.mjs      # guest and staff journeys
node tests/collide.mjs   # body-versus-furniture check
node tests/paths.mjs     # simulated routes stay on open floor
node tests/e2e.mjs       # headless Chrome journeys, layouts, subpath, recording (about 15 min)
python -m http.server 8765 --bind 127.0.0.1   # then open http://localhost:8765/site/
```

| Folder | Contents |
|---|---|
| `src/scene/` | 3D renderer, walking, mode switch, WebXR |
| `src/ops/` | Guest page, staff screen, queue logic |
| `src/recovered/app.original.html` | Copy of the iPad build, the untouched build input |
| `scripts/` | `build.mjs` (checked patches), `extract-layout.mjs` |
| `data/` | Floor plan and asset manifest |
| `assets/models/` | Models that ship; `assets/source/blender/` builds them |
| `tests/` | The checks above and screenshot helpers |
| `docs/` | Layout, guest flow, views, QA reports, load walkthrough |
| `site/` | Generated. The only thing to publish |
| `research/` | Photos and interviews. Private |
| `reference/` | The two original HTML files and Hydrogen's handoff (`gemini/`). Not used by the build, but keep them |
| `_archive/` | Unused files, to be deleted at the end. Private |

`research/`, `reference/` and `_archive/` are excluded by `.gitignore`.

## Publishing (you do this)
Create a GitHub repository from this folder, check `git status` lists no photos, interviews or keys, push to `main`, then set Settings > Pages > Source to "GitHub Actions".

## What the build changes in the recovered app
It patches a copy: the 3D views, floor plan, Guest Flow screen and a few queue actions are ours. The simulation code is unchanged (the test compares its output). The old bundled Three.js is still inside the file, so the console warns about two instances.
