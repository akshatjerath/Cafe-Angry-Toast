# Floor plan (current, plan rev 5)

Source: the user's labelled layout drawing (2026-11-30) and the written corrections that followed. `data/plan.json` is the source of truth; every view and the simulation read it. **Nothing is measured on site; all sizes are provisional.** Room 5.1 × 8.2 m.

Directions: "kitchen end" is the top of the plan, "street end" the bottom; the bench is on the left.

| Item | In the model |
|---|---|
| Kitchen | across the far end, behind a framed red-tinted partition and curtain; visible, not enterable |
| Waiting chairs | 3 separate chairs on the left wall between the partition and the bench |
| Bench and tables | one long bench; Table 1 nearest the entrance, Table 2, Table 3 nearest the kitchen; 2 seats each (6) |
| Pillar | street end of the bench |
| Front run, kitchen to street | till (order point), sink gap, coffee prep counter (taster, pour-over, grinders, press, tap, tablet, 3 lever machines), running to the street wall |
| Staff side | passage, then back counter with espresso machines, cups, syrups |
| Micro-roastery | behind the counter at the street end |
| Street front | glazed: sidelight, glass door, wide window with hatch rail; checked strips (counter photo) |
| Entry | 0.85 m door, centred 1.9 m from the bench wall |

## Where the model differs from the drawing
- Espresso machines are on the staff-side counter (as drawn); the front "coffee prep" counter carries the other brewing equipment.
- The door leaf opens outwards so it does not block the aisle.
- Table 0.77 m across; the drawing suggests nearer 0.95 m.

## Behaviour
- A table seats 2. Parties of 3 or 4 cannot be given a table, so in the crowd simulation they wait and give up. Simulation figures are not comparable with earlier runs.
- The first three waiting dine-in people sit on the chairs; others stand.
- A browser that saved an older plan is upgraded; the old one is kept as "Previous layout". If an old build still shows (for example 12 seats), hard-refresh.
- Earlier code and models: `backup/` (not published).

## Walkthrough street view
Pavement, road, trees, a car and shopfronts are drawn outside the glass in VR Preview only. They are decoration, not the real Waterfield Road.
