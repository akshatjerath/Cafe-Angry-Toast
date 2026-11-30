// Straight-down render of the built scene with the canonical plan drawn over it.
//   node tests/topdown.mjs <name>      -> review-screenshots/final/topdown-<name>.png
import { readFileSync, mkdirSync } from 'node:fs';
import { serve, browser, PAGE } from './browser.mjs';

const name = process.argv[2] ?? 'now';
const layout = JSON.parse(readFileSync(new URL('../data/cafe-layout.json', import.meta.url)));
mkdirSync('review-screenshots/final', { recursive: true });
const server = await serve(), b = await browser();
try {
  await b.send('Page.addScriptToEvaluateOnNewDocument', { source: PAGE });
  await b.size(900, 1300);
  await b.goto(server.url + '?mode=general');
  await b.evaluate(`QA.until(() => QA.view().clips().available.staff && !document.querySelector('.asset-status')?.textContent)`);
  await b.evaluate(`(async () => {
    QA.button('Pause day')?.click(); await QA.wait(500);
    // full-window stage so the whole room fits
    const stage = document.querySelector('#root .orbit');
    Object.assign(stage.style, { position: 'fixed', inset: '0', zIndex: 200, background: '#eee' }); document.body.append(Object.assign(document.createElement('style'), { textContent: '.mode-switch{display:none}' }));
    await QA.wait(800);
    const c = stage.cafe, layout = ${JSON.stringify(layout)};
    c.look(${layout.room.width / 2}, ${layout.room.depth / 2 + 0.2}, 0, 0, 1.18);
    const ns = 'http://www.w3.org/2000/svg', svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('style', 'position:fixed;inset:0;width:100vw;height:100vh;z-index:300;pointer-events:none;font:600 13px system-ui');
    const add = (tag, attrs, text) => { const e = document.createElementNS(ns, tag); for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); if (text) e.textContent = text; svg.append(e); };
    const rect = (x, y, w, h, colour, label) => {
      const [x0, y0] = c.project(x - w / 2, y - h / 2), [x1, y1] = c.project(x + w / 2, y + h / 2);
      add('rect', { x: Math.min(x0, x1), y: Math.min(y0, y1), width: Math.abs(x1 - x0), height: Math.abs(y1 - y0), fill: 'none', stroke: colour, 'stroke-width': 2, 'stroke-dasharray': label.includes('sketch') ? '6 4' : '' });
      add('text', { x: Math.min(x0, x1) + 3, y: Math.min(y0, y1) + 15, fill: '#000', stroke: '#fff', 'stroke-width': 3, 'paint-order': 'stroke' }, label);
    };
    for (const p of layout.pieces) if (p.kind !== 'zone') rect(p.position.x, p.position.y, p.size.w, p.size.h, '#0057ff', p.name);
    for (const f of layout.sketchFixtures ?? []) rect(f.x, f.y, f.w, f.h, '#008a2e', f.id + ' (sketch)');
    rect(${layout.room.entrance.centreX}, ${layout.room.depth}, ${layout.room.entrance.width}, 0.16, '#ff00aa', 'Entrance ${layout.room.entrance.width} m');
    rect(${layout.room.width / 2}, ${layout.room.depth / 2}, ${layout.room.width}, ${layout.room.depth}, '#000', ''); for (const p of layout.pieces) if (p.kind === 'zone' && p.role === 'staff') rect(p.position.x, p.position.y, p.size.w, p.size.h, '#008a2e', p.name);
    for (const s of layout.seatAnchors) { const [x, y] = c.project(s.x, s.y); add('circle', { cx: x, cy: y, r: 6, fill: s.type === 'chair' ? '#ffd400' : '#00e5ff', stroke: '#000' }); add('text', { x: x + 8, y: y + 4, fill: '#000', stroke: '#fff', 'stroke-width': 3, 'paint-order': 'stroke' }, s.id); }
    add('text', { x: 12, y: 22, fill: '#000' }, 'Far end (kitchen) at top, street at bottom. Blue = plan from your drawing, green = no-walk areas, cyan dots = 6 bench places. ${name}');
    document.body.append(svg);
  })()`);
  await b.shot(`review-screenshots/final/topdown-${name}.png`);
} finally { await b.close(); server.close(); }
