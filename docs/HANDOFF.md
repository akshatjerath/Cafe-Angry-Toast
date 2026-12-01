# Handoff (last updated 2026-12-01, after commit d59db60 "major update")

Read this first, then `README.md` and `docs/VIEWS.md`. Update this file when a session changes anything below.

## Where things stand
- Live: https://akshatjerath.github.io/Cafe-Angry-Toast/ (headset: add `?mode=vr` or use `/vr/`). GitHub Pages deploys on push to `main`.
- On 2026-12-01 the live Tab, General, Guest and VR walkthrough pages loaded with no page errors and no failed requests.
- All tests passed on the pushed code (`npm test` 26, collision for all nine people, journey 22/22).
- **Never tried on a real Quest.** Fake headset (Meta `iwer`) and PC walkthrough only.

## How the owner works
- Short, plain answers ("caveman" style when asked).
- The owner commits and pushes. Do not commit or push for them.
- Ask before downloading anything, with file name, source and size.
- Reference photos are for improving meshes; do not change the layout or design without being asked.

## Done in the 2026-12-01 sessions
**VR**
- Fixed turn, A-button and trigger teleport: pose is read from the camera on the rig, never `renderer.xr.getCamera()` (`tests/xr.mjs` guards it).
- Trigger jump refuses spots beside a person. "High" detail is kept when entering VR if chosen.
- Walkthrough merges static furniture by material (394 → 266 draw calls from the door, measured before sipping was added).

**People**
- Nine Microsoft Rocketbox avatars (MIT, licence in `assets/models/people/`), recoloured, walkthrough/VR only. Dashboard keeps coloured figures because colour means service type.
- Meshopt-compressed, about 6.9 MB. Seated guests sip every 14 s; takeaway and delivery leave with a bag and cup; table food shows only on occupied tables.
- A party looks different; children are only the third or later member. Drawn at 0.915 scale; waiting sitters are offset 8 cm from the partition.
- Bystanders step aside for walkers (0 brushing frames in the rush test).

**Café and street**
- Closer interior from reference stills: lever machines, grinders, taster jars, pour-over stands, roaster, bright steel, small floor tiles, toast-shaped window, checked band, speaker, camera, folded chairs.
- Menu boards are drawn from `data/menu.json` (owner's menu graphics of 2026-12-01), so boards and ordering agree.
- Street: yellow sign, Subway next door by name (owner's call, real location), scooters, carpet, pavement tables with realistic people, two traffic lanes that never collide.

## Open
- Real Quest check: frame rate, comfort, load time, cups in hands, menu readability.
- QR check-in works only between tabs of one browser. **Parked by the owner.** Options discussed: Trystero (free, no account), Supabase free tier. `docs/VIEWS.md` records an earlier "no shared database" decision.
- No sandwich-eating movement (no such clip found). While drinking, one cup is in the hand and one stays on the table.
- Hair cards can look spiky on some people. Fixed for Male_Adult_08 by dropping his card (`NO_CARDS` in `assets/source/people/fit2.py`).
- No "follow a guest" camera: the owner said not to add it.

## Tools and gotchas
- Local Node is 26; CI uses 24. Browser tests need Node 22+. The journey test takes about 15 minutes.
- Run browser tests after `npm run build`, and do not rebuild while they run (they read `site/`).
- Blender 4.0: `blender -b --factory-startup --python assets/source/blender/build.py -- <names>`, then copy `assets/source/blender/out/...` over `assets/models/...`.
- Menu textures: `assets/source/blender/textures.mjs` imports the `canvas` package, which is not installed. Sessions drew the PNGs by running its code in headless Chrome (`tests/browser.mjs`).
- People rebuild: see `assets/source/people/README.md`. Raw downloads are not in the repository.
