// Guest page robustness: confirmation, staff reload, second staff tab, cancel.  node tests/qr.mjs
import { serve, browser, PAGE } from './browser.mjs';
const site = await serve(), b = await browser();
let failed = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'PASS' : 'FAIL'} ${name} ${ok ? '' : JSON.stringify(detail)}`); failed += !ok; };
await b.send('Page.addScriptToEvaluateOnNewDocument', { source: `if (window.top === window) { ${PAGE} }` });
await b.size(1194, 834); await b.goto(site.url + '?mode=tab');
await b.evaluate(`QA.until(() => !!window.CafeShell?.data).then(Boolean)`);
// frames in the staff page: "g" is a guest phone, "s2" a second staff tab
const frame = (id, src) => b.evaluate(`(async () => { document.getElementById('${id}')?.remove(); const f = document.createElement('iframe'); f.id = '${id}'; f.src = '${src}';
  f.style.cssText = 'position:fixed;left:-1500px;width:${id === 'g' ? 375 : 1194}px;height:760px'; document.body.append(f); await new Promise(r => f.onload = r); })()`);
const D = `document.getElementById('g').contentDocument`;
const text = () => b.evaluate(`${D}.body.innerText`);
const until = re => b.evaluate(`QA.until(() => ${re}.test(${D}.body.innerText), 20000).then(Boolean)`);
const click = sel => b.evaluate(`(async () => { const x = await QA.until(() => ${D}.querySelector('${sel}'), 12000); x.click(); await QA.wait(250); })()`);
const newGuest = async () => { await b.evaluate(`sessionStorage.removeItem('toast-ticket'); sessionStorage.removeItem('toast-desk')`); await frame('g', 'guest/'); };
const order = async () => { await click('[data-choose="Takeaway"]'); await click('[data-add="Latte"]'); await click('[data-send]'); };

await newGuest(); await order();
check('guest is told the order reached the cafe', await until('/Order #\\d+ is on the café screen/'), await text());
check('staff screen announces it', await b.evaluate(`QA.until(() => /order #\\d+, Latte/.test(document.querySelector('.guest-toast')?.textContent ?? ''), 4000).then(Boolean)`));
check('takeaway is not asked to order again', !(await b.evaluate(`!!${D}.querySelector('.picker, [data-menu]')`)), await text());
await click('[data-cancel]');
check('cancel goes back to the start', await until('/Eating here or taking away/'), await text());
check('cancelled guest left the queue', await b.evaluate(`window.CafeShell.data.guests.filter(g => g.type === 'Takeaway' && window.CafeShell.data.orders.some(o => o.guest === g.id && o.items === 'Latte')).length === 0`));

// a second staff tab opened later takes new guests; this tab must not
await frame('s2', '?mode=tab');
await b.evaluate(`QA.until(() => !!document.getElementById('s2').contentWindow.CafeShell?.data).then(Boolean)`);
const count = w => b.evaluate(`${w}.CafeShell.data.orders.filter(o => o.items === 'Latte').length`);
const mine = await count('window'), theirs = await count(`document.getElementById('s2').contentWindow`);
await newGuest(); await order(); await until('/is on the café screen/');
check('new order goes to the staff tab used last, once', await count(`document.getElementById('s2').contentWindow`) === theirs + 1 && await count('window') === mine);
// that tab closes: the guest must not hang
await b.evaluate(`document.getElementById('s2').remove(); window.dispatchEvent(new Event('focus'))`);
check('after its staff tab closes the guest is told the ticket is gone', await until('/no longer on the café screen/'), await text());
check('and is not told the visit is complete', !/Visit complete/.test(await text()));
await click('[data-reset]'); await order();
check('can order again on the remaining screen', await until('/is on the café screen/'), await text());
check('no page errors', !b.errors.length, b.errors);
await b.close(); site.close();
console.log(failed ? `${failed} failed` : 'all passed'); process.exitCode = failed ? 1 : 0;
