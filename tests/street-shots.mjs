// Eye-level views of the glazed street front.  node tests/street-shots.mjs
import { serve, browser, PAGE } from './browser.mjs';
const OUT = 'review-screenshots/qa/after/', server = await serve(), b = await browser();
try {
  await b.send('Page.addScriptToEvaluateOnNewDocument', { source: PAGE });
  await b.size(1440, 800); await b.goto(server.url + '?mode=vr');
  await b.evaluate(`QA.until(() => QA.view().clips().available.staff && !document.querySelector('.asset-status')?.textContent)`);
  await b.evaluate(`QA.wait(2500)`);
  await b.evaluate(`QA.view().look(0.9, 4.2, -2.45, -0.08)`); await b.shot(OUT + 'street-counter-window.png');
  await b.evaluate(`QA.view().look(2.0, 5.2, 3.14, -0.05)`); await b.shot(OUT + 'street-door.png');
  await b.evaluate(`QA.view().look(3.1, 12.4, 0.06, 0.17)`); await b.evaluate(`QA.wait(1500)`); await b.shot(OUT + 'street-front.png');
  await b.evaluate(`QA.view().look(1.9, 10.3, -1.35, 0.02)`); await b.evaluate(`QA.wait(1500)`); await b.shot(OUT + 'street-road.png');
  const moved = await b.evaluate(`(async () => { const a = QA.view().street(); await QA.wait(2500); const c = QA.view().street(); return { a, c }; })()`);
  console.log('traffic moves', JSON.stringify(moved));
  console.log('draw', JSON.stringify(await b.evaluate(`QA.view().debug().info`)));
  console.log('errors', b.errors.slice(0, 3));
} finally { await b.close(); server.close(); }
