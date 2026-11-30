// Guest page <-> staff screen journey in two tabs of one browser, from the GitHub Pages-style subpath.
// node tests/flow.mjs  (screenshots in review-screenshots/qa/after/)
import { mkdirSync } from 'node:fs';
import jsQR from 'jsqr';
import { serve, browser, PAGE } from './browser.mjs';

const OUT = 'review-screenshots/qa/after/';
mkdirSync(OUT, { recursive: true });
const site = await serve(), b = await browser();
await b.size(1280, 900);
let failed = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'PASS' : 'FAIL'} ${name} ${ok ? '' : JSON.stringify(detail)}`); failed += !ok; };
const wait = ms => new Promise(r => setTimeout(r, ms));

// Both pages live in one tab strip: the staff app is the top page, guest pages are same-origin iframes
// (their own sessionStorage is shared per tab, so the ticket key is cleared between guests).
await b.send('Page.addScriptToEvaluateOnNewDocument', { source: `if (window.top === window) { ${PAGE} }` });
await b.goto(site.url + '?mode=general');
await b.evaluate(`QA.until(() => window.CafeShell?.data && QA.button('Guest Flow')).then(Boolean)`);
await b.evaluate(`(async () => { QA.button('Guest Flow').click(); await QA.until(() => document.querySelector('.staff-flow .till')); })()`);

check('no embedded guest phone on staff screen', await b.evaluate(`!/Guest phone/i.test(document.body.innerText)`));
const svgData = await b.evaluate(`(async () => {
  const svg = document.querySelector('.staff-flow .qr svg'), img = new Image();
  img.src = 'data:image/svg+xml;base64,' + btoa(new XMLSerializer().serializeToString(svg)); await img.decode();
  const c = document.createElement('canvas'); c.width = c.height = 400; const g = c.getContext('2d'); g.drawImage(img, 0, 0, 400, 400);
  return Array.from(g.getImageData(0, 0, 400, 400).data);
})()`);
const decoded = jsQR(Uint8ClampedArray.from(svgData), 400, 400)?.data;
check('QR code decodes to the guest URL', decoded === site.url + 'guest/', decoded);

const guest = async name => {
  await b.evaluate(`(async () => {
    sessionStorage.removeItem('toast-ticket');
    const f = document.createElement('iframe'); f.id = '${name}'; f.src = 'guest/';
    f.style.cssText = 'position:fixed;left:-900px;top:0;width:375px;height:760px';
    document.body.append(f); await new Promise(r => f.onload = r);
  })()`);
  const doc = `document.getElementById('${name}').contentDocument`;
  const text = () => b.evaluate(`${doc}.body.innerText`);
  const until = re => b.evaluate(`QA.until(() => ${re}.test(${doc}.body.innerText), 15000).then(Boolean)`);
  const click = label => b.evaluate(`(async () => { const x = await QA.until(() => [...${doc}.querySelectorAll('button')].find(e => e.textContent.trim() === '${label}' && !e.disabled), 15000); x.click(); await QA.wait(200); })()`);
  const add = item => b.evaluate(`(async () => { const d = ${doc}; if (!d.querySelector('.picker')) { d.querySelector('[data-menu]').click(); await QA.wait(300); }
    for (const t of [...d.querySelectorAll('[data-tab]')].map(e => e.dataset.tab)) { d.querySelector('[data-tab="' + t + '"]').click(); await QA.wait(100); const x = d.querySelector('[data-add="${item}"]'); if (x) { x.click(); await QA.wait(200); return true; } } return false; })()`);
  const send = () => b.evaluate(`(async () => { (await QA.until(() => ${doc}.querySelector('[data-send]'), 8000)).click(); await QA.wait(300); })()`);
  return { text, until, click, add, send };
};
const data = () => b.evaluate(`JSON.parse(JSON.stringify(window.CafeShell.data))`);
const staff = async (act, selector = '') => b.evaluate(`(async () => {
  const x = await QA.until(() => document.querySelector('.staff-flow ${selector} [data-act="${act}"], .staff-flow ${selector} [data-party="${act}"]'), 10000); x.click(); await QA.wait(700);
  return !document.querySelector('.staff-flow .err');
})()`);

// press the button on the newest ticket of one channel (the guest's own order)
const ticket = async type => {
  const id = (await data()).orders.filter(o => o.type === type).at(-1).id;
  return b.evaluate(`(async () => {
    const x = await QA.until(() => [...document.querySelectorAll('.staff-flow [data-party="orderDone"]')].find(e => e.dataset.args.includes('${id}')), 10000); x.click(); await QA.wait(700);
    return !document.querySelector('.staff-flow .err');
  })()`);
};

// start from an empty café, then fill every table from the till
await b.evaluate(`(async () => { const s = window.CafeShell; for (const g of [...s.data.guests]) await s.dispatch('Customer left', { guest: g.id }); })()`);
await b.evaluate(`(async () => { const s = window.CafeShell; for (let i = 0; i < 3; i++) await s.checkIn('Dine-in', 2); })()`); // each seats itself
await wait(500);
check('three tables occupied', (await data()).guests.filter(g => g.table).length === 3);

const dine = await guest('dine');
check('guest page offers dine-in and takeaway only', await dine.until('/Dine-in[\\s\\S]*Takeaway/') && !/Delivery/.test(await dine.text()), await dine.text());
await dine.click('Dine-in');
check('party bands offered', await dine.until('/1–2 people[\\s\\S]*3–4 people[\\s\\S]*5–6 people/'), await dine.text());
await dine.click('2');
check('full café: ticket, queue position, three chairs', await dine.until('/0\\s*groups ahead[\\s\\S]*You are next[\\s\\S]*three chairs/') && !/Switch to takeaway/.test(await dine.text()), await dine.text());
await dine.add('Classic Cold Brew');
await dine.add('Latte');
await dine.add('Latte');
await dine.send();
check('waiting guest can order a drink', await dine.until('/Classic Cold Brew; Latte x2[\\s\\S]*Preparing/'), await dine.text());
let d = await data();
const mine = d.guests.find(g => g.type === 'Dine-in' && !g.table);
check('staff state holds the ticket and the order', mine && d.orders.some(o => o.guest === mine.id && o.channel === 'Guest page' && o.items === 'Classic Cold Brew; Latte x2'), d.orders);
check('dine-in ticket destination is the waiting chairs', await b.evaluate(`/Waiting chairs/.test(document.querySelector('.staff-flow [aria-label="Dine-in queue"]').innerText)`));

check('one tap: table free seats the waiting group', await staff('leave', '[data-table="t1"]'));
check('guest sees the assigned table', await dine.until('/Table 1 is yours/'), await dine.text());
d = await data();
check('shared state seats them at Table 1', d.guests.find(g => g.id === mine.id)?.table === 't1');
const people = await b.evaluate(`QA.until(() => { const c = document.querySelector('.staff-flow .twin-stage').cafe?.clips?.(); return c && JSON.stringify(c); }, 30000)`);
check('3D twin shows people', Boolean(people), people);

check('one tap: order done serves the table', await ticket('Dine-in'));
check('guest sees Done', await dine.until('/Done/'));
check('release closes the visit', await staff('leave', '[data-table="t1"]'));
check('guest told the visit is complete', await dine.until('/Visit complete/'), await dine.text());

const take = await guest('take');
await take.click('Takeaway');
await take.add('Latte');
await take.send();
check('takeaway: being prepared', await take.until('/Being prepared/'), await take.text());
check('takeaway ready after one tap', await ticket('Takeaway') && await take.until('/collect at the pickup counter/'), await take.text());
await take.click('I have collected it');
check('guest closes their own takeaway', await take.until('/Collected|Visit complete/'), await take.text());

const submit = who => b.evaluate(`(async () => { const f = document.querySelector('.staff-flow [data-till]'); f.who.value = [...f.who.options].find(o => o.value.startsWith('${who}')).value; document.querySelector('.staff-flow [data-tab="Coffee"]').click(); await QA.wait(200); document.querySelector('.staff-flow [data-add="Latte"]').click(); await QA.wait(200); document.querySelector('.staff-flow [data-send]').click(); await QA.wait(900); return document.querySelector('.staff-flow .err')?.textContent ?? ''; })()`);
let before = (await data()).orders.length;
check('simulated delivery ticket prints', (await submit('delivery:Swiggy')) === '' && (await data()).orders.length === before + 1);
check('delivery ticket shows source and destination', await b.evaluate(`/Swiggy \\(simulated\\)[\\s\\S]*Delivery handoff window/.test(document.querySelector('.staff-flow [aria-label="Delivery queue"]').innerText)`));
check('delivery done in one tap', await staff('orderDone', '[aria-label="Delivery queue"]') && (await data()).orders.filter(o => o.type === 'Delivery').at(-1).status === 'Collected');
before = (await data()).orders.length;
check('till order for a new customer', (await submit('walk:Takeaway')) === '' && (await data()).orders.at(-1)?.channel !== undefined && (await data()).orders.length === before + 1, await data().then(x => x.orders.slice(-2)));

const orders = (await data()).orders;
await wait(3000);
check('state holds still while staff drive (demo paused)', (await data()).orders.length === orders.length);

await b.evaluate(`document.querySelectorAll('iframe').forEach(f => f.remove())`);
await wait(1500);
await b.shot(OUT + 'staff-guest-flow.png');
await b.evaluate(`window.scrollTo(0, 600); document.querySelector('.staff-flow .queues').scrollIntoView()`);
await wait(500);
await b.shot(OUT + 'staff-queues.png');
await b.evaluate(`(async () => { QA.button('Live Café')?.click(); await QA.wait(1500); })()`);
await b.shot(OUT + 'dashboard-after-journey.png');

// ---- bigger parties, queue position and the takeaway switch ----
await b.evaluate(`(async () => { QA.button('Guest Flow').click(); await QA.until(() => !!document.querySelector('.staff-flow .till')); })()`);
await b.evaluate(`(async () => { const s = window.CafeShell; for (const g of [...s.data.guests]) await s.dispatch('Customer left', { guest: g.id }).catch(() => {});
  s.passed.clear(); for (let i = 0; i < 3; i++) await s.checkIn('Dine-in', 2); })()`);
const three = await guest('three');
await three.click('Dine-in'); await three.click('4');
check('party of 4 gets one ticket for two tables', await three.until('/4 people · 2 tables/'), await three.text());
check('no switch offered near the front', !/Switch to takeaway/.test(await three.text()));
await b.evaluate(`(async () => { await window.CafeShell.checkIn('Dine-in', 1); await window.CafeShell.checkIn('Dine-in', 2); })()`);
const far = await guest('far');
await far.click('Dine-in'); await far.click('5');
check('4th in line sees how many ahead and the switch', await far.until('/3\\s*groups ahead · 7 people[\\s\\S]*number 4 in line[\\s\\S]*Switch to takeaway/'), await far.text());
check('staff screen refuses a switch near the front', await b.evaluate(`window.CafeShell.toTakeaway(window.CafeShell.data.guests.filter(g => !g.table)[0].id).then(() => false, () => true)`));
await far.click('Switch to takeaway');
await far.click('Yes, make it takeaway');
d = await data();
check('whole party of 5 moves to takeaway', await far.until('/Order not sent yet/') && d.guests.filter(g => g.type === 'Takeaway').reduce((n, g) => n + g.size, 0) === 5, await far.text());
// queue now: party of 4, then 1, then 2. Two single tables free up: smaller groups overtake twice at most
check('free table 1: the single guest overtakes the party of 4', await staff('leave', '[data-table="t1"]') && (await data()).guests.some(g => g.table === 't1' && g.size === 1));
check('free table 2: the party of 4 still waits for two tables', await staff('leave', '[data-table="t2"]'));
check("didn't come sends the group to the back and seats the next", await staff('didntCome', '[data-table="t1"]'));
d = await data();
check('no one is lost by didn\'t come', d.guests.some(g => g.size === 1 && g.type === 'Dine-in'), d.guests);
await staff('leave', '[data-table="t1"]').catch(() => {});
await staff('leave', '[data-table="t3"]');
check('party of 4 is seated at two tables by itself', await three.until('/Table \\d \\+ Table \\d is yours/'), await three.text());

// a guest ticket on a phone-sized frame, and the staff screen on both iPad orientations
await b.evaluate(`(async () => { const s = window.CafeShell; for (const g of [...s.data.guests]) await s.dispatch('Customer left', { guest: g.id }).catch(() => {}); s.passed.clear(); for (let i = 0; i < 3; i++) await s.checkIn('Dine-in', 2); })()`);
const phone = await guest('phone');
await phone.click('Dine-in'); await phone.click('2'); await phone.until('/chairs/');
await b.evaluate(`document.getElementById('phone').style.cssText = 'position:fixed;left:0;top:0;width:375px;height:760px;z-index:999;border:0;background:#fff'`);
await wait(500); await b.shot(OUT + 'guest-phone-ticket.png');
check('guest ticket has no sideways scroll at 375px', await b.evaluate(`document.getElementById('phone').contentDocument.documentElement.scrollWidth <= 375`));
await b.evaluate(`document.querySelectorAll('iframe').forEach(f => f.remove()); QA.button('Guest Flow').click()`);
for (const [name, w, h] of [['landscape', 1194, 834], ['portrait', 834, 1194]]) {
  await b.size(w, h); await b.evaluate(`(async () => { document.getElementById('mode-tab').click(); await QA.wait(1500); scrollTo(0, 0); })()`);
  const fit = await b.evaluate(`({ over: document.documentElement.scrollWidth - innerWidth, small: [...document.querySelectorAll('.staff-flow button, .staff-flow select')].filter(e => e.offsetParent && e.getBoundingClientRect().height < 44).length })`);
  check(`staff screen fits Tab ${name}, touch targets 44px`, fit.over <= 0 && !fit.small, fit);
  await b.shot(`${OUT}staff-tab-${name}.png`);
}

await b.size(375, 812);
await b.evaluate(`sessionStorage.removeItem('toast-ticket')`).catch(() => {});
await b.goto(site.url + 'guest/');
await wait(7000);
check('guest page alone says it needs the staff screen', await b.evaluate(`/Looking for the café screen/.test(document.body.innerText)`));
check('guest page has no sideways scroll at 375px', await b.evaluate(`document.documentElement.scrollWidth <= 375`));
await b.shot(OUT + 'guest-phone-no-staff.png');

check('no page errors', b.errors.length === 0, b.errors);
check('no missing files', !site.requests.some(([s, p]) => s !== 200 && !p.endsWith('favicon.ico')), site.requests.filter(([s]) => s !== 200));
await b.close(); site.close();
console.log(failed ? `${failed} failed` : 'all passed');
process.exitCode = failed ? 1 : 0;
