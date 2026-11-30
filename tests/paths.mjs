// Simulated guest routes must stay on walkable floor.  node tests/paths.mjs
import * as nav from '../src/scene/nav.js';
import { readPlan } from '../scripts/extract-layout.mjs';
import { serve, browser, PAGE } from './browser.mjs';
const plan = readPlan(), solids = nav.solids(plan), server = await serve(), b = await browser();
try {
  await b.send('Page.addScriptToEvaluateOnNewDocument', { source: PAGE });
  await b.size(1194, 834); await b.goto(server.url + '?mode=general');
  await b.evaluate(`QA.until(() => !!QA.view().routes().length)`);
  const routes = await b.evaluate(`QA.view().routes().map(r => r.map(p => ({ x: p.x, y: p.y })))`);
  const bad = [];
  // the last leg of a table route steps from the aisle to the bench entry, so it is checked against the table only by collide.mjs
  const walking = routes.filter(r => r.length > 2);
  for (const r of walking) for (let i = 1; i < r.length; i++) for (let k = 0; k <= 20; k++) {
    const x = r[i - 1].x + (r[i].x - r[i - 1].x) * k / 20, y = r[i - 1].y + (r[i].y - r[i - 1].y) * k / 20;
    if (y < plan.depth && nav.blocked(plan, x, y, 0.1, solids)) bad.push([+x.toFixed(2), +y.toFixed(2)]);
  }
  console.log(`${walking.length} routes;`, bad.length ? `FAIL blocked points ${JSON.stringify(bad.slice(0, 12))}` : 'PASS none cross furniture, counters or the kitchen');
  process.exitCode = bad.length ? 1 : 0;
} finally { await b.close(); server.close(); }
