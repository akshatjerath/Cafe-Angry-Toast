// Table Rearrangement: a focused item must not draw a giant ring.  node tests/plan-focus.mjs
import { serve, browser, PAGE } from './browser.mjs';
const site = await serve(), b = await browser();
let failed = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'PASS' : 'FAIL'} ${name} ${ok ? '' : JSON.stringify(detail)}`); failed += !ok; };
await b.send('Page.addScriptToEvaluateOnNewDocument', { source: PAGE });
await b.size(1440, 900); await b.goto(site.url + '?mode=general');
await b.evaluate(`QA.until(() => !!document.querySelector('nav button[aria-label="Table Rearrangement"]')).then(Boolean)`);
await b.evaluate(`(async () => { document.querySelector('nav button[aria-label="Table Rearrangement"]').click(); await QA.wait(1500); })()`);
for (let i = 0; i < 40; i++) {
  await b.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 });
  await b.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 });
  if (await b.evaluate(`!!document.activeElement.closest('svg')`)) break;
}
const f = await b.evaluate(`({ inSvg: !!document.activeElement.closest('svg'), tag: document.activeElement.tagName, outline: getComputedStyle(document.activeElement).outlineStyle })`);
check('keyboard focus reaches a plan item with no CSS outline', f.inSvg && f.outline === 'none', f);
await b.shot('review-screenshots/qa/after/table-rearrangement-focus.png');
await b.close(); site.close();
console.log(failed ? `${failed} failed` : 'all passed'); process.exitCode = failed ? 1 : 0;
