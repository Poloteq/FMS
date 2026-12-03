// Wlasne menu FMS (konto, karta, ustawienia, prawy klik na stronie) - zamiast systemowych menu Windowsa
const root = $('root');
let levels = [];          // [{ el, items, sel }] - otwarte poziomy (menu + podmenu)
let hoverTimer = null;
let openedAt = 0;         // puszczenie prawego przycisku zaraz po otwarciu nie wybiera pozycji

function build(items, x, y, parentRow) {
  const el = document.createElement('div');
  el.className = 'menu';
  el.innerHTML = items.map((it, i) => {
    if (it.type === 'separator') return '<div class="sep"></div>';
    const lead = it.type === 'radio'
      ? `<span class="rd">${it.checked ? ICONS.check : ''}</span>`
      : `<span class="ic">${it.icon && ICONS[it.icon] ? ICONS[it.icon] : ''}</span>`;
    const sw = it.color ? `<span class="sw" style="background:${it.color}"></span>` : '';
    const tail = it.submenu ? `<span class="ar">${ICONS['chevron-right']}</span>` : (it.accel ? `<span class="ac">${esc(it.accel)}</span>` : '');
    const cls = ['it', it.enabled ? '' : 'dis', it.danger ? 'danger' : '', it.warn ? 'warn' : '', it.muted ? 'muted' : ''].join(' ');
    return `<div class="${cls}" data-i="${i}">${it.muted ? '' : lead}${sw}<span class="lb">${esc(it.label)}</span>${tail}</div>`;
  }).join('');
  root.appendChild(el);
  // pozycja: nie wychodz poza okno (w razie potrzeby otworz w lewo / w gore)
  const W = window.innerWidth, H = window.innerHeight, r = el.getBoundingClientRect();
  let left = x, top = y;
  if (parentRow) {
    const pr = parentRow.getBoundingClientRect();
    left = pr.right + 4; top = pr.top - 6;
    if (left + r.width > W - 6) left = pr.left - r.width - 4;
  } else if (left + r.width > W - 6) left = Math.max(6, x - r.width);
  if (top + r.height > H - 6) top = Math.max(6, H - r.height - 6);
  el.style.left = left + 'px'; el.style.top = top + 'px';
  const level = { el, items, sel: -1 };
  levels.push(level);
  const depth = levels.length - 1;
  el.querySelectorAll('.it').forEach((row) => {
    const i = Number(row.dataset.i);
    row.addEventListener('mouseenter', () => { select(depth, i, true); });
    row.addEventListener('click', () => { if (Date.now() - openedAt > 180) activate(depth, i); });
  });
  return level;
}

function closeFrom(depth) { while (levels.length > depth) levels.pop().el.remove(); }

function select(depth, i, byMouse) {
  closeFrom(depth + 1);
  const lv = levels[depth];
  lv.sel = i;
  lv.el.querySelectorAll('.it').forEach((r) => r.classList.toggle('on', Number(r.dataset.i) === i));
  const it = lv.items[i];
  clearTimeout(hoverTimer);
  if (it && it.submenu && it.enabled) {
    const open = () => {
      closeFrom(depth + 1);
      const row = lv.el.querySelector(`.it[data-i="${i}"]`);
      row.classList.add('open');
      build(it.submenu, 0, 0, row);
    };
    if (byMouse) hoverTimer = setTimeout(open, 120); else open();
  }
}

function activate(depth, i) {
  const it = levels[depth] && levels[depth].items[i];
  if (!it || !it.enabled || it.type === 'separator' || it.muted) return;
  if (it.submenu) { select(depth, i, false); return; }
  api.send('menu-pick', it.id);
}

function navigable(lv, from, dir) {
  const n = lv.items.length;
  for (let s = 1; s <= n; s++) {
    const j = (from + dir * s + n * 2) % n;
    const it = lv.items[j];
    if (it.type !== 'separator' && it.enabled && !it.muted) return j;
  }
  return from;
}

document.addEventListener('keydown', (e) => {
  const depth = levels.length - 1;
  const lv = levels[depth];
  if (!lv) return;
  if (e.key === 'Escape') { if (depth > 0) closeFrom(depth); else api.send('menu-close'); }
  else if (e.key === 'ArrowDown') select(depth, navigable(lv, lv.sel < 0 ? -1 : lv.sel, 1));
  else if (e.key === 'ArrowUp') select(depth, navigable(lv, lv.sel < 0 ? lv.items.length : lv.sel, -1));
  else if (e.key === 'ArrowRight') { const it = lv.items[lv.sel]; if (it && it.submenu) { select(depth, lv.sel, false); const sub = levels[depth + 1]; if (sub) select(depth + 1, navigable(sub, -1, 1)); } }
  else if (e.key === 'ArrowLeft') { if (depth > 0) closeFrom(depth); }
  else if (e.key === 'Enter') { if (lv.sel >= 0) activate(depth, lv.sel); }
  else return;
  e.preventDefault();
});
document.addEventListener('mousedown', (e) => { if (!e.target.closest('.menu')) api.send('menu-close'); });   // klik obok = zamknij
document.addEventListener('contextmenu', (e) => { e.preventDefault(); if (!e.target.closest('.menu')) api.send('menu-close'); });
window.addEventListener('blur', () => api.send('menu-close'));

api.on('menu-data', (d) => {
  applyI18n(d.lang);
  setAccent(d.accent || '#ff6b2c');
  closeFrom(0);
  openedAt = Date.now();
  build(d.items, d.x, d.y, null);
});
