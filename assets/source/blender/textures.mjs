// Draws every texture from scratch (no photo pixels). Run: node assets/source/blender/textures.mjs
import { createCanvas } from '../node_modules/canvas/index.js';
import fs from 'node:fs';

const out = new URL('./textures/', import.meta.url);
fs.mkdirSync(out, { recursive: true });
const rnd = (i => () => ((i = (i * 16807) % 2147483647) / 2147483647))(7); // repeatable noise
function make(name, w, h, draw) {
  const c = createCanvas(w, h), g = c.getContext('2d');
  draw(g, w, h);
  fs.writeFileSync(new URL(name + '.png', out), c.toBuffer('image/png'));
}
const rect = (g, color, x, y, w, h) => { g.fillStyle = color; g.fillRect(x, y, w, h); };
const text = (g, s, x, y, px, color, weight = 'bold', align = 'center', max = 2000) => {
  g.fillStyle = color; g.font = `${weight} ${px}px "Comic Sans MS", "Nirmala UI", sans-serif`; g.textAlign = align; g.textBaseline = 'middle'; g.fillText(s, x, y, max);
};
function rounded(g, x, y, w, h, r, fill, stroke, line = 0) {
  g.beginPath(); g.roundRect(x, y, w, h, r); g.fillStyle = fill; g.fill();
  if (line) { g.strokeStyle = stroke; g.lineWidth = line; g.stroke(); }
}

// small red square floor tiles, 4 x 4 per repeat (photo PXL_20261130_102047438)
make('floor', 512, 512, (g, w) => {
  rect(g, '#5a1d18', 0, 0, w, w);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) rect(g, `hsl(${5 + rnd() * 4},58%,${35 + rnd() * 6}%)`, i * 128 + 4, j * 128 + 4, 120, 120);
});
// red and cream checker wall tile, 4 x 4 per repeat
make('checker', 256, 256, g => {
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) rect(g, (i + j) % 2 ? '#ede2d0' : '#b0392f', i * 64, j * 64, 64, 64);
  g.strokeStyle = '#cbbba8'; g.lineWidth = 2; for (let i = 0; i <= 4; i++) { g.strokeRect(i * 64, -2, 0.1, 260); g.strokeRect(-2, i * 64, 260, 0.1); }
});
make('steel', 256, 256, (g, w) => {
  rect(g, '#b9bec2', 0, 0, w, w);
  for (let i = 0; i < 900; i++) rect(g, `rgba(${rnd() > 0.5 ? '255,255,255' : '70,76,82'},0.10)`, rnd() * w - 40, rnd() * w, 30 + rnd() * 120, 1);
});
make('fascia', 1024, 256, (g, w, h) => {
  rect(g, '#9c2a2a', 0, 0, w, h);
  rounded(g, 12, 12, w - 24, h - 24, 34, '#f6e3ae', '#8c1f22', 8);
  text(g, 'एंग्री टोस्ट  ANGRY TOAST', w / 2, h / 2 + 6, 92, '#7e2226', 'bold', 'center', w - 90);
});
make('blade', 512, 576, (g, w, h) => {
  g.clearRect(0, 0, w, h);
  g.fillStyle = '#f6d983'; g.strokeStyle = '#8c1f22'; g.lineWidth = 14;
  g.beginPath(); g.moveTo(60, 190); g.bezierCurveTo(-10, 150, 20, 20, 150, 30); g.bezierCurveTo(200, 8, 240, 20, 256, 55); g.bezierCurveTo(272, 20, 312, 8, 362, 30); g.bezierCurveTo(492, 20, 522, 150, 452, 190);
  g.lineTo(452, 545); g.quadraticCurveTo(452, 565, 430, 565); g.lineTo(82, 565); g.quadraticCurveTo(60, 565, 60, 545); g.closePath(); g.fill(); g.stroke();
  const red = '#7e2226';
  text(g, 'COFFEE', 256, 170, 58, red); text(g, '&', 256, 225, 42, red); text(g, 'SANDWICHES', 256, 282, 52, red);
  rect(g, red, 160, 325, 192, 4); text(g, 'MICRO-ROASTERY', 256, 365, 30, red); text(g, 'HOUSE-BAKED BREAD', 256, 405, 30, red);
  rect(g, red, 160, 440, 192, 4); text(g, '9 AM ONWARDS', 256, 480, 26, red); text(g, 'OPEN DAILY | PET FRIENDLY', 256, 520, 24, red);
});
// menu boards, drawn from the same data/menu.json the app orders from, so the two never disagree
const menu = JSON.parse(fs.readFileSync(new URL('../../../data/menu.json', import.meta.url)));
const items = name => menu.groups.find(g => g.group === name).items;
const sizes = name => { const rows = new Map(); for (const [label, price] of items(name)) { const key = label.replace(/ \(\d pcs\)$/, ''); rows.set(key, [...(rows.get(key) ?? []), price]); } return [...rows].map(([k, p]) => [k, ...p]); };
const board = (name, draw) => make(name, 1024, 768, (g, w, h) => { rounded(g, 0, 0, w, h, 56, '#fdf0cc', '#e5421f', 24); draw(g); });
const rows = (g, list, x, y, step, px, prices) => list.forEach(([label, ...cost], i) => {
  text(g, label, x, y + i * step, px, '#d33a1c', 'normal', 'left', prices[0] - x - 70);
  cost.forEach((c, k) => text(g, String(c), prices[k], y + i * step, px, '#d33a1c', 'normal', 'right'));
});
const head = (g, s, x, y, px, align = 'center') => text(g, s, x, y, px, '#d33a1c', 'bold', align);
// a column of headed groups, one under another
const column = (g, groups, x, y, step, px, prices) => groups.forEach(([title, list]) => {
  head(g, title, x, y, px + 6, 'left'); rows(g, list, x, y + step + 6, step, px, prices); y += (list.length + 2) * step;
});
board('menu_food', g => {
  head(g, 'Veg Sandwich', 262, 66, 48); head(g, 'Non-Veg Sandwich', 762, 66, 44);
  for (const x of [435, 925]) { head(g, '2 PCS', x - 60, 122, 20); head(g, '4 PCS', x + 30, 122, 20); }
  column(g, [['MILK BREAD', sizes('Veg, milk bread (eggless)')], ['SOURDOUGH', sizes('Veg, sourdough')]], 40, 165, 38, 24, [395, 490]);
  column(g, [['MILK BREAD', sizes('Non-veg, milk bread (with egg)')], ['SOURDOUGH', sizes('Non-veg, sourdough')]], 530, 165, 38, 24, [885, 980]);
  head(g, 'DESSERT: HONEY BUTTER TOAST - ' + items('Dessert')[0][1], 512, 720, 30);
});
board('menu_coffee', g => {
  head(g, 'Coffee', 512, 56, 52);
  column(g, [['CLASSIC HOT', items('Classic hot')], ['CLASSIC COLD', items('Classic cold')], ['JAMUN DRINKS', items('Jamun drinks')]], 50, 112, 29, 22, [470]);
  column(g, [['MATCHA', items('Matcha')], ['COLD BREW', items('Cold brew')], ['CAFFEINE FREE', items('Caffeine free')]], 540, 112, 32, 23, [980]);
});
board('menu_iced', g => {
  head(g, 'Iced Specialty Coffee', 512, 90, 64);
  rows(g, items('Iced specialty'), 120, 185, 55, 36, [900]);
  head(g, 'Freshly Brewed In Our In-House Micro-Roastery.', 512, 710, 30);
});
make('quotes', 1024, 512, g => {
  g.clearRect(0, 0, 1024, 512);
  const white = '#fff4e6', col = 290; // one column per window pane, no line wider than its pane
  text(g, "Hey, I'm Ziko.", 170, 90, 44, white, 'bold', 'center', col); text(g, 'Welcome to my crib.', 170, 145, 30, white, 'bold', 'center', col);
  text(g, "let's taaalk sandwiches...", 512, 100, 28, white, 'bold', 'center', col); g.strokeStyle = white; g.lineWidth = 4; g.strokeRect(358, 65, 308, 70);
  text(g, 'Damn good sandwiches', 854, 105, 28, white, 'bold', 'center', col); text(g, '& coffee, served daily.', 854, 150, 26, white, 'bold', 'center', col);
  text(g, 'got my own micro-roastery.', 170, 300, 24, white, 'bold', 'center', col);
});
make('hungry', 512, 192, (g, w, h) => {
  rounded(g, 0, 0, w, h, 14, '#f6cf45', '#f6cf45');
  text(g, "NOBODY'S NICE WHEN", w / 2, 66, 40, '#8c2a22'); text(g, "THEY'RE HUNGRY.", w / 2, 128, 46, '#8c2a22');
});
make('logo_red', 256, 128, (g, w, h) => { rect(g, '#c8352b', 0, 0, w, h); text(g, 'ANGRY TOAST', w / 2, h / 2, 34, '#f8e7c8'); });
console.log('textures written');
