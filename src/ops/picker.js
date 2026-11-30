// Short ordering list shared by the guest page and the staff till: one category at a time, "+" to add, a cart to send.
// The caller keeps `state` ({ tab, cart }) and re-draws after tap() returns true.
import { GROUPS, PRICE, MAX_QTY } from './model.js';

const TABS = [
  ['Coffee', ['Classic hot', 'Classic cold', 'Iced specialty']],
  ['Brews & more', ['Cold brew', 'Matcha', 'Jamun drinks', 'Caffeine free']],
  ['Veg', ['Veg, milk bread (eggless)', 'Veg, sourdough']],
  ['Non-veg', ['Non-veg, milk bread (with egg)', 'Non-veg, sourdough']],
  ['Dessert', ['Dessert']],
];
const esc = v => String(v).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
export const newCart = () => ({ tab: 'Coffee', cart: new Map() });
export const cartText = cart => [...cart].map(([name, n]) => (n > 1 ? `${name} x${n}` : name)).join('; ');

const add = (name, label) => `<button type="button" class="add" data-add="${esc(name)}" aria-label="Add ${esc(name)}">${label}</button>`;

// "X (2 pcs)" and "X (4 pcs)" share one row
function rows(items) {
  const out = new Map();
  for (const [name, price] of items) {
    const m = name.match(/^(.*) \((\d) pcs\)$/);
    const key = m ? m[1] : name;
    (out.get(key) ?? out.set(key, []).get(key)).push({ name, price, size: m?.[2] });
  }
  return [...out].map(([label, options]) => `<li><span>${esc(label)}</span><div>${options.map(o => add(o.name, o.size ? `${o.size} pcs · ₹${o.price}` : `₹${o.price} +`)).join('')}</div></li>`).join('');
}

export function picker({ tab, cart }, action) {
  const groups = TABS.find(t => t[0] === tab)[1].map(title => GROUPS.find(g => g.group === title)).filter(Boolean);
  const total = [...cart].reduce((n, [name, q]) => n + PRICE.get(name) * q, 0);
  const count = [...cart.values()].reduce((n, q) => n + q, 0);
  return `<div class="picker">
    <div class="tabs" role="group" aria-label="Menu section">${TABS.map(([t]) => `<button type="button" data-tab="${t}" aria-pressed="${t === tab}">${t}</button>`).join('')}</div>
    ${groups.map(g => `${groups.length > 1 ? `<h4>${esc(g.group.replace(/^(Veg|Non-veg), /, ''))}</h4>` : ''}<ul class="menu">${rows(g.items)}</ul>`).join('')}
    <div class="cart" aria-live="polite">${count ? `<ul>${[...cart].map(([name, q]) => `<li><span>${q} × ${esc(name)}</span><button type="button" data-less="${esc(name)}" aria-label="Remove one ${esc(name)}">−</button></li>`).join('')}</ul>
      <button type="button" class="send" data-send>${action} · ₹${total.toLocaleString('en-IN')}</button>` : '<p>Tap + to add. Your list shows here.</p>'}</div></div>`;
}

export function tap(event, state) {
  const el = event.target.closest('[data-tab], [data-add], [data-less]');
  if (!el) return false;
  const { cart } = state, { tab, add: more, less } = el.dataset;
  if (tab) state.tab = tab;
  if (more) cart.set(more, Math.min(MAX_QTY, (cart.get(more) ?? 0) + 1));
  if (less) (cart.get(less) > 1 ? cart.set(less, cart.get(less) - 1) : cart.delete(less));
  return true;
}
