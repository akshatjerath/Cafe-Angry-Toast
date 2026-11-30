// The coffee side and the waiting aisle at eye level; no two people closer than a body apart.  node tests/inside-shots.mjs
import { serve, browser, PAGE } from './browser.mjs';
const site = await serve(), b = await browser(), OUT = 'review-screenshots/qa/after/';
(await import('node:fs')).mkdirSync(OUT, { recursive: true });
await b.send('Page.addScriptToEvaluateOnNewDocument', { source: PAGE });
await b.size(1440, 800); await b.goto(site.url + '?mode=general');
await b.evaluate(`QA.until(() => !!window.CafeShell?.data).then(Boolean)`);
// a crowd at the counter, as in the owner's screenshot
await b.evaluate(`(async () => { for (let i = 0; i < 4; i++) await window.CafeShell.checkIn('Takeaway', 2); document.getElementById('mode-vr').click(); await QA.wait(1000); })()`);
await b.evaluate(`QA.until(() => document.querySelector('.vr-stage')?.cafe && !document.querySelector('.vr-stage .asset-status')?.textContent, 30000).then(Boolean)`);
await b.evaluate(`QA.wait(30000)`);
const close = await b.evaluate(`(() => { const a = document.querySelector('.vr-stage').cafe.debug().actors.filter(x => !x.queued && x.sit === 0); let min = 9; for (const p of a) for (const q of a) if (p !== q) min = Math.min(min, Math.hypot(p.x - q.x, p.y - q.y)); return { people: a.length, closest: +min.toFixed(2) }; })()`);
console.log(close.people <= 8 ? 'PASS' : 'FAIL', 'VR draws at most 8 guests', close.people, 'of', await b.evaluate(`window.CafeShell.data.guests.reduce((n, g) => n + g.size, 0)`));
console.log('draw', JSON.stringify(await b.evaluate(`document.querySelector('.vr-stage').cafe.debug().info`)));
console.log(close.closest >= 0.36 ? 'PASS' : 'FAIL', 'nobody stands inside anybody', JSON.stringify(close));
await b.evaluate(`document.querySelector('.vr-stage').cafe.look(2.0, 7.6, -0.75, -0.22)`); await b.evaluate(`QA.wait(1200)`); await b.shot(OUT + 'inside-roaster.png');
await b.evaluate(`document.querySelector('.vr-stage').cafe.look(2.1, 6.6, 0.15, -0.1)`); await b.evaluate(`QA.wait(1200)`); await b.shot(OUT + 'inside-aisle.png');
for (const id of ['A', 'B', 'C', 'D']) {
  await b.evaluate(`[...document.querySelectorAll('.vr-jumps button')].find(x => x.textContent.startsWith('${id} ')).click()`);
  await b.evaluate(`QA.wait(1200)`);
  console.log(id, JSON.stringify(await b.evaluate(`document.querySelector('.vr-stage').cafe.where()`)));
  await b.shot(`${OUT}spot-${id}.png`);
}
console.log('errors', b.errors.slice(0, 3));
await b.close(); site.close();
