# Who each view is for (owner's direction, 2026-12-01)

Tab and General show the same pages and controls, at full size; Tab only enlarges touch targets (owner's call, 2026-12-01).

| View | User | Where | State today |
|---|---|---|---|
| **Tab** (main) | staff, daily operations | in the café | works on one device |
| **General** | manager or owner watching live | anywhere in the world | opens anywhere once published, but shows its own demo, **not** the café's tablet |
| **VR** | anyone wanting the look and feel | Meta Quest 2 or 3 | `<site>/vr/`; not tested on a headset |

## What "live from anywhere" needs
A shared online database (for example Supabase or Firebase) that the tablet writes to and the General and VR views read, with staff sign-in for writing and read-only access for viewers. GitHub Pages cannot do this. Not built.

## VR link
`<site>/vr/` is a short address that opens the same site in walkthrough mode, so models and the built-in layout always match. A separate VR site is not needed. VR always shows the real current layout; rearrangements tried in the app are not shown there.

**Owner's decision (2026-12-01):** no shared database for now; keep it a one-device demo.

## Street view (VR Preview)
Drawn in `src/scene/street.js` from the owner's street photo: red front, yellow sign, bread-shaped board, bamboo balcony with white bougainvillea. Cars, rickshaws, two passers-by and swaying leaves; all stop when the real-time cafe is closed. Neighbouring shops are generic except the real Subway next door (plain lettering, no logo; owner's call). To spare the headset, the walkthrough draws at most 8 guests; counts elsewhere are unchanged.

## Moving in VR
Left stick glides (collides with walls, counters and furniture), right stick turns smoothly, A or X steps through A outside, B door, C till, D seated on the bench; trigger still teleports; stick click returns to the door; B or Y exits. The same four spots are buttons on the flat walkthrough.
