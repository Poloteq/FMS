// Pasek boczny: konta, karty, przypiete strony, adres, nowe konto, aktualizacje
let S = null;
let renaming = null;     // id konta, ktoremu wlasnie zmieniamy nazwe
let urlEditing = false;
let lastListKey = '';
let drag = null;         // { type: 'tab'|'konto', k, t }

$('back').innerHTML = icon('arrow-left');
$('forward').innerHTML = icon('arrow-right');
$('settings').innerHTML = icon('settings');
$('brand').onclick = () => api.send('open-welcome');
$('settings').onclick = () => { const r = $('settings').getBoundingClientRect(); api.send('settings-menu', { x: r.left, y: r.bottom + 4 }); };

function render() {
  if (!S) return;
  if (S.lang !== LANG || !render.done) { applyI18n(S.lang); render.done = true; lastListKey = ''; }
  const k = S.konta.find((x) => x.id === S.activeKonto);
  if (k) setAccent(k.color);

  // nawigacja
  $('back').disabled = !S.nav.canBack;
  $('forward').disabled = !S.nav.canForward;
  $('reload').innerHTML = icon(S.nav.loading ? 'x' : 'rotate-cw');
  $('reload').title = T(S.nav.loading ? 'stop' : 'reload');
  if (!urlEditing) $('url').value = S.nav.url === 'fms://nowa' ? '' : S.nav.url;
  $('url').placeholder = T('searchIn', { engine: S.engineName });
  const secure = /^https:/.test(S.nav.url);
  $('urlbox').classList.toggle('secure', secure);
  $('urlico').innerHTML = ICONS[secure ? 'lock' : 'globe'];
  $('kcount').textContent = S.konta.length;
  const zoomed = S.zoom !== S.zoomDefault;
  $('zchip').classList.toggle('show', zoomed);
  $('zval').textContent = S.zoom + '%';
  $('zchip').title = T('zoomResetTip', { p: S.zoom, d: S.zoomDefault });

  renderUpdate();
  renderList();
}

function renderUpdate() {
  const u = S.update, box = $('update');
  box.classList.toggle('show', !!u);
  if (!u) return;
  box.classList.toggle('busy', u.status === 'downloading' || u.status === 'installing');
  $('uptxt').textContent = u.status === 'downloading' ? T('updateDl', { p: Math.round(u.progress * 100) })
    : u.status === 'installing' ? T('updateRun') : u.status === 'error' ? T('updateErr') : T('updateAvail', { v: u.version });
  $('upbtn').textContent = u.status === 'error' ? T('updateRetry') : T('updateBtn');
  $('upbar').style.width = Math.round((u.progress || 0) * 100) + '%';
}
$('upbtn').onclick = () => api.send('update-install');
$('zchip').onclick = (e) => { e.preventDefault(); e.stopPropagation(); api.send('zoom-reset'); };

function favHtml(t) {
  return t.loading ? '<div class="spin"></div>'
    : t.favicon ? `<img class="fav" src="${esc(t.favicon)}" data-fallback="1">`
    : `<div class="fav ph">${ICONS.globe}</div>`;
}

function renderList() {
  if (renaming || drag) return;
  const key = JSON.stringify([S.konta, S.activeKonto, S.lang]);
  if (key === lastListKey) return;
  lastListKey = key;

  $('list').innerHTML = S.konta.map((k, i) => {
    const tabs = k.tabs.map((t) => {
      const active = k.id === S.activeKonto && t.id === k.activeTab;
      const snd = t.muted || t.audible
        ? `<button class="iconbtn mini snd${t.muted ? ' muted' : ''}" data-mute="1" title="${esc(T(t.muted ? 'unmute' : 'mute'))}">${icon(t.muted ? 'volume-x' : 'volume-2')}</button>` : '';
      const sp = t.split ? `<span class="iconbtn mini splitmark">${icon('columns-2')}</span>` : '';
      return `<div class="tab${active ? ' active' : ''}${t.split ? ' insplit' : ''}" draggable="true" data-k="${k.id}" data-t="${t.id}" title="${esc(t.title || t.url)}\n${esc(t.url)}">
        ${favHtml(t)}<div class="ttitle">${esc(t.title || (t.url === 'fms://nowa' || !t.url ? T('newTab') : host(t.url)))}</div>${sp}${snd}
        <button class="iconbtn close" data-close="1" title="${esc(T('closeTab'))}">${icon('x')}</button></div>`;
    }).join('');
    const pins = (k.pins || []).length ? `<div class="pins">${k.pins.map((p, pi) => `<div class="pin" data-k="${k.id}" data-pin="${pi}" title="${esc(p.title)}\n${esc(T('pinHint'))}">${
      p.favicon ? `<img src="${esc(p.favicon)}" data-pinfb="${esc((host(p.url)[0] || '?').toUpperCase())}">` : `<b>${esc((host(p.url)[0] || '?').toUpperCase())}</b>`}</div>`).join('')}</div>` : '';
    const avatar = k.temp ? icon('timer') : esc((k.name.trim()[0] || '?').toUpperCase());
    return `<div class="konto${k.id === S.activeKonto ? ' active' : ''}${k.collapsed ? ' collapsed' : ''}${k.temp ? ' temp' : ''}" data-konto="${k.id}" style="--k:${k.color};--k-rgb:${rgb(k.color)}">
      <div class="khead" draggable="true" data-k="${k.id}" title="${esc(k.temp ? T('tempHint') : T('accountHint', { n: i + 1 }))}">
        <div class="avatar">${avatar}</div>
        <div class="kname"><span>${esc(k.name)}</span></div>
        <div class="count">${k.tabs.length}</div>
        <button class="iconbtn more" data-more="1" title="${esc(T('accountOptions'))}">${icon('ellipsis')}</button>
        <button class="iconbtn chev" data-chev="1" title="${esc(T('collapse'))}">${icon('chevron-right')}</button>
      </div>
      ${pins}
      <div class="tabs">${tabs}
        <div class="newtab" data-new="${k.id}">${icon('plus')}${esc(T('newTab'))}</div>
      </div>
    </div>`;
  }).join('');

  $('list').querySelectorAll('img[data-fallback]').forEach((img) => {
    img.onerror = () => { const d = document.createElement('div'); d.className = 'fav ph'; d.innerHTML = ICONS.globe; img.replaceWith(d); };
  });
  $('list').querySelectorAll('img[data-pinfb]').forEach((img) => {
    img.onerror = () => { const b = document.createElement('b'); b.textContent = img.dataset.pinfb; img.replaceWith(b); };
  });
}

// ---------- klikniecia na liscie ----------
$('list').addEventListener('click', (e) => {
  const tab = e.target.closest('.tab');
  if (tab) {
    if (e.target.closest('[data-close]')) api.send('close-tab', tab.dataset.k, tab.dataset.t);
    else if (e.target.closest('[data-mute]')) api.send('toggle-mute', tab.dataset.k, tab.dataset.t);
    else api.send('activate', tab.dataset.k, tab.dataset.t);
    return;
  }
  const pin = e.target.closest('.pin');
  if (pin) { api.send('open-pin', pin.dataset.k, Number(pin.dataset.pin)); return; }
  const nt = e.target.closest('[data-new]');
  if (nt) { api.send('new-tab', nt.dataset.new); return; }
  const head = e.target.closest('.khead');
  if (head) {
    if (e.target.closest('[data-chev]')) api.send('toggle-collapse', head.dataset.k);
    else if (e.target.closest('[data-more]')) { const r = e.target.closest('[data-more]').getBoundingClientRect(); api.send('konto-menu', head.dataset.k, { x: r.left, y: r.bottom + 4 }); }
    else if (!e.target.closest('input')) api.send('activate', head.dataset.k);
  }
});
$('list').addEventListener('auxclick', (e) => {   // srodkowy przycisk myszy zamyka karte
  const tab = e.target.closest('.tab');
  if (tab && e.button === 1) api.send('close-tab', tab.dataset.k, tab.dataset.t);
});
$('list').addEventListener('dblclick', (e) => {
  const head = e.target.closest('.khead');
  if (head && !e.target.closest('button')) startRename(head.dataset.k);
});
$('list').addEventListener('contextmenu', (e) => {
  e.preventDefault();
  const at = { x: e.clientX, y: e.clientY };
  const tab = e.target.closest('.tab');
  if (tab) { api.send('tab-menu', tab.dataset.k, tab.dataset.t, at); return; }
  const pin = e.target.closest('.pin');
  if (pin) { api.send('pin-menu', pin.dataset.k, Number(pin.dataset.pin), at); return; }
  const el = e.target.closest('[data-k]');
  if (el) api.send('konto-menu', el.dataset.k, at);
});

// ---------- przeciaganie kart (w obrebie konta) i kont ----------
function clearMarks() { document.querySelectorAll('.drop-before,.drop-after').forEach((el) => el.classList.remove('drop-before', 'drop-after')); }
$('list').addEventListener('dragstart', (e) => {
  const tab = e.target.closest('.tab');
  const head = e.target.closest('.khead');
  if (tab) { drag = { type: 'tab', k: tab.dataset.k, t: tab.dataset.t }; tab.classList.add('dragging'); }
  else if (head) { drag = { type: 'konto', k: head.dataset.k }; head.closest('.konto').classList.add('dragging'); }
  else return;
  e.dataTransfer.effectAllowed = 'move';
  e.dataTransfer.setData('text/plain', '');
});
$('list').addEventListener('dragover', (e) => {
  if (!drag) return;
  const el = drag.type === 'tab' ? e.target.closest(`.tab[data-k="${drag.k}"]`) : e.target.closest('.konto');
  if (!el) return;
  e.preventDefault();
  clearMarks();
  const r = el.getBoundingClientRect();
  el.classList.add(e.clientY < r.top + r.height / 2 ? 'drop-before' : 'drop-after');
});
$('list').addEventListener('drop', (e) => {
  if (!drag) return;
  e.preventDefault();
  const mark = document.querySelector('.drop-before,.drop-after');
  if (mark) {
    const after = mark.classList.contains('drop-after');
    if (drag.type === 'tab') {
      const k = S.konta.find((x) => x.id === drag.k);
      const idx = k.tabs.findIndex((x) => x.id === mark.dataset.t) + (after ? 1 : 0);
      api.send('move-tab', drag.k, drag.t, idx);
    } else {
      const idx = S.konta.findIndex((x) => x.id === mark.dataset.konto) + (after ? 1 : 0);
      api.send('move-konto', drag.k, idx);
    }
  }
  endDrag();
});
$('list').addEventListener('dragend', endDrag);
function endDrag() { drag = null; clearMarks(); document.querySelectorAll('.dragging').forEach((el) => el.classList.remove('dragging')); lastListKey = ''; if (S) renderList(); }

// ---------- zmiana nazwy ----------
function startRename(id) {
  lastListKey = '';
  renaming = null;
  renderList();
  const head = document.querySelector(`.khead[data-k="${id}"]`);
  if (!head) return;
  renaming = id;
  const k = S.konta.find((x) => x.id === id);
  const box = head.querySelector('.kname');
  box.innerHTML = '<input maxlength="32" spellcheck="false">';
  const inp = box.querySelector('input');
  inp.value = k.name;
  inp.focus(); inp.select();
  let done = false;
  const finish = (ok) => {
    if (done) return; done = true;
    renaming = null; lastListKey = '';
    api.send('rename-konto', id, ok ? inp.value : k.name);
  };
  inp.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') finish(true);
    if (e.key === 'Escape') finish(false);
  });
  inp.addEventListener('blur', () => finish(true));
}

// ---------- adres ----------
const url = $('url');
url.addEventListener('focus', () => { urlEditing = true; setTimeout(() => url.select(), 0); });
url.addEventListener('blur', () => { urlEditing = false; render(); });
url.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') { api.send('navigate', url.value); url.blur(); }
  if (e.key === 'Escape') { url.blur(); }
});

$('back').onclick = () => api.send('back');
$('forward').onclick = () => api.send('forward');
$('reload').onclick = () => api.send(S && S.nav.loading ? 'stop' : 'reload');

// ---------- nowe konto: zwykle / tymczasowe ----------
const foot = $('foot');
$('newkonto').onclick = (e) => { e.stopPropagation(); foot.classList.add('choose'); };
$('mkNormal').onclick = () => { foot.classList.remove('choose'); api.send('new-konto', false); };
$('mkTemp').onclick = () => { foot.classList.remove('choose'); api.send('new-konto', true); };
document.addEventListener('mousedown', (e) => { if (foot.classList.contains('choose') && !e.target.closest('#chooser')) foot.classList.remove('choose'); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') foot.classList.remove('choose'); });
window.addEventListener('blur', () => foot.classList.remove('choose'));

// ---------- wiadomosci z glownego procesu ----------
api.on('state', (s) => { S = s; render(); });
api.on('focus-url', () => { url.focus(); });
api.on('start-rename', (id) => { setTimeout(() => startRename(id), 50); });
api.send('ui-ready');
