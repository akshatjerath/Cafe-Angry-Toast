// Expands data/plan.json (the source of truth for the floor plan) into data/cafe-layout.json.
import { readFileSync, writeFileSync } from 'node:fs';
import { footprint, seatAnchors, size, SEAT_H, TABLE_H } from '../src/scene/nav.js';

export const readPlan = () => JSON.parse(readFileSync(new URL('../data/plan.json', import.meta.url)));

// the iPad build's own plan, kept to prove the patched app still simulates it identically
export function originalPlan(html = readFileSync(new URL('../src/recovered/app.original.html', import.meta.url), 'utf8')) {
  const m = html.match(/vn=\(e,t,n,r,i,a,o,s=0,c=!1\)=>\((\{[^}]*\})\),yn=(\{id:`original`[\s\S]*?role:`pickup`\}\]\})/);
  if (!m) throw new Error('floor plan not found in recovered build');
  return new Function(`const vn=(e,t,n,r,i,a,o,s=0,c=!1)=>(${m[1]});return ${m[2]}`)();
}

export function contract(plan) {
  const round = o => ({ x: +o.x.toFixed(3), y: +o.y.toFixed(3), w: +o.w.toFixed(3), h: +o.h.toFixed(3) });
  return {
    version: 1,
    generatedBy: 'scripts/extract-layout.mjs (do not edit by hand)',
    units: 'metres',
    axes: { plan: 'x = left to right seen from the street; y = far end to street', three: 'X = plan x, Z = plan y, Y = up (right-handed)', origin: 'floor level, far-left corner as seen from the street' },
    provenance: {
      'arrangement': 'user layout drawing (2026-11-30): walled kitchen, two counters, bench with three tables, three waiting chairs, pillar, off-centre door, delivery window',
      'dimensions': 'read off that drawing and rounded; room size 5.1 x 8.2 kept from the iPad build; not a physical survey',
      'seats': 'two bench places per table (user: one big bench; the only 3 separate chairs are the waiting chairs)',
      physicalMeasurements: 'none yet',
    },
    room: { width: plan.width, depth: plan.depth, height: plan.height, window: plan.window, entrance: { centreX: plan.entranceX, y: plan.depth, width: plan.entrance }, clearance: plan.clearance },
    heights: { seat: SEAT_H, table: TABLE_H, counter: 0.95, bench: SEAT_H, kitchen: 0.92 },
    pieces: plan.pieces.map(p => ({
      id: p.id, name: p.name, kind: p.kind, role: p.role ?? null,
      position: { x: p.x, y: p.y }, rotationDeg: p.rotation, size: size(p), collision: p.kind === 'zone' ? null : round(footprint(p)),
      seats: p.seats, modelNode: p.kind === 'zone' ? null : `piece_${p.id}`,
    })),
    seatAnchors: plan.pieces.filter(p => p.kind === 'table').flatMap(t => seatAnchors(plan, t).map(s => ({ ...s, modelNode: `seat_${s.id}` }))),
    walkable: 'room rectangle minus every piece.collision box; street wall passable only through the entrance',
    spawn: {
      walk: { x: plan.entranceX, y: plan.depth + 0.7, lookTowards: [0, -1], eyeHeight: 1.6 },
      vr: { x: plan.entranceX, y: plan.depth - 0.5, lookTowards: [0, -1], floor: 0 },
      staff: plan.staff,
    },
    operationalMapping: 'guest.table / agent.table = pieces[].id; party members fill seatAnchors of that table in order',
  };
}

if (process.argv[1]?.endsWith('extract-layout.mjs')) {
  writeFileSync(new URL('../data/cafe-layout.json', import.meta.url), JSON.stringify(contract(readPlan()), null, 2) + '\n');
  console.log('wrote data/cafe-layout.json');
}
