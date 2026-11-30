// Fixed viewpoints for before/after review.  node tests/qa-shots.mjs before|after
import { mkdirSync } from 'node:fs';
import { serve, browser, PAGE } from './browser.mjs';
const OUT = `review-screenshots/qa/${process.argv[2] ?? 'after'}/`;
mkdirSync(OUT, { recursive: true });
const server = await serve(), b = await browser();
const ready = `QA.until(() => QA.view().clips().available.staff && !document.querySelector('.asset-status')?.textContent)`;
const stage = `(async () => { document.querySelector('.model-stage')?.scrollIntoView({ block: 'center' }); await QA.wait(700); })()`;
const view = name => `(async () => { QA.button('${name}')?.click(); await QA.wait(1500); })()`;
const nav = name => `(async () => { [...document.querySelectorAll('nav button')].find(x => x.getAttribute('aria-label') === '${name}').click(); await QA.wait(2000); scrollTo(0, 0); })()`;
try {
  await b.send('Page.addScriptToEvaluateOnNewDocument', { source: PAGE });
  await b.size(1440, 900); await b.goto(server.url + '?mode=general');
  await b.evaluate(`QA.until(() => !!document.querySelector('.model-stage'))`);
  await b.evaluate(`(async () => { QA.button('Pause day')?.click(); await QA.wait(1500); })()`);
  for (const [name, file] of [['Isometric', 'isometric'], ['2D Plan', '2d-plan']]) { await b.evaluate(view(name)); await b.evaluate(stage); await b.shot(`${OUT}${file}.png`); }
  await b.evaluate(nav('Guest Flow')); await b.shot(`${OUT}staff-guest-flow.png`);
  await b.size(1194, 834); await b.goto(server.url + '?mode=vr'); await b.evaluate(ready);
  await b.evaluate(`(async () => { await QA.wait(1500); QA.view().look(1.9, 8.0, 0.15, -0.2); })()`); await b.shot(`${OUT}eye-customer-from-door.png`);
  await b.evaluate(`QA.view().look(1.7, 2.3, -2.6, -0.15)`); await b.shot(`${OUT}eye-customer-from-chairs.png`);
  await b.evaluate(`QA.view().look(3.65, 7.3, 0.0, -0.3)`); await b.shot(`${OUT}eye-staff-passage.png`);
  console.log('shots', OUT, b.errors.slice(0, 3));
} finally { await b.close(); server.close(); }
