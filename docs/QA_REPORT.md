# QA report and decision log (2026-11-30)

Headless Chrome on one Windows PC, site served from the `/angry-toast-flow/` subpath. Not a physical iPad, phone or headset.

## Results
| Check | Command | Result |
|---|---|---|
| Plan, simulation, walking, queue helpers | `npm test` | pass |
| Guest bodies against furniture, 6 bench places | `node tests/collide.mjs` | pass, 0 collisions, current build |
| Simulated routes stay off furniture, counters, kitchen | `node tests/paths.mjs` | pass, 6 routes |
| Guest and staff journeys: QR decodes, dine-in with full tables, drink, release, assign, takeaway, delivery, till, bands, queue position, takeaway switch, 375 px, Tab both ways | `node tests/flow.mjs` | pass |
| Tab and VR Preview journeys, slow frames, mode switch, subpath refresh | `node tests/e2e.mjs` | pass, 22/22 on the current build |
| Physical iPad | | **pending** |
| Phone scanning the QR | | **pending** (cannot reach this computer or the staff tab) |
| Quest 3 immersive VR | | **pending** |
| Live GitHub Pages | | **pending** (nothing committed or published) |

## Screenshots
`review-screenshots/qa/before/` and `review-screenshots/qa/after/` (isometric, 2D plan, eye level from door, chairs and staff passage, guest phone, staff screen). Top-down overlay: `review-screenshots/final/topdown-after.png`.

## Decisions
- Table 1 nearest the entrance; 3 tables, 6 seats; 3 waiting chairs at the kitchen end. Sizes are provisional.
- Front run is till, sink gap, coffee prep; espresso machines stay on the staff-side counter as drawn.
- Roof layer removed; paths are labelled simulated, not observed.
- Parties of 3–6 take 2–3 tables under one ticket. The crowd simulation still does not seat them.
- Takeaway switch only with 3 or more groups ahead; assumed reading of "number 4 or 5".
- Paper-ticket workflow follows the owner's brief; not verifiable from the interviews.
- Same-browser demo only; backend needs are in `docs/GUEST_FLOW.md`.

## Open
- Demo-day orders show "Items not recorded".
- Isometric labels are small; the waiting chairs are partly hidden behind the near wall in that view.
- Table width 0.77 m; the drawing suggests about 0.95 m.
- Site measurements, door swing.

## Update 2026-12-01 (glass front, one tap, Sales, drinks menu)
Current build: `node tests/e2e.mjs` 22/22, `npm test` 16/16, `node tests/flow.mjs` and `node tests/sales-ui.mjs` pass. iPad, phone, Quest 3 and live Pages are still pending.
