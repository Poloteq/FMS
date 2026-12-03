// Pasek boczny: konta, karty, adres, przypinanie
let S = null;
let renaming = null;     // id konta, ktoremu wlasnie zmieniamy nazwe
let urlEditing = false;
let lastListKey = '';

$('back').innerHTML = icon('arrow-left');
$('forward').innerHTML = icon('arrow-right');
$('settings').innerHTML = icon('settings');
$('settings').onclick = () => api.send('settings-menu');

function render() {
  if (!S) return;
  const k = S.konta.find((x) => x.id === S.activeKonto);
  if (k) setAccent(k.color);

  // nawigacja
  $('back').disabled = !S.nav.canBack;
  $('forward').disabled = !S.nav.canForward;
  $('reload').innerHTML = icon(S.nav.loading ? 'x' : 'rotate-cw');
  if (!urlEditing) $('url').value = S.nav.url === 'fms://nowa' ? '' : S.nav.url;
  $('url').placeholder = `Szukaj w ${S.engineName} lub adres`;
  const secure = /^https:/.test(S.nav.url);
  $('urlbox').classList.toggle('secure', secure);
  $('urlico').innerHTML = (ICONS[secure ? 'lock' : 'globe']);
  $('kcount').textContent = S.konta.length;

  renderList();
}

function renderList() {
  if (renaming) return;
  const key = JSON.stringify([S.konta, S.activeKonto]);
  if (key === lastListKey) return;
  lastListKey = key;

  $('list').innerHTML = S.konta.map((k, i) => {
    const tabs = k.tabs.map((t) => {
      const active = k.id === S.activeKonto && t.id === k.activeTab;
      const fav = t.loading ? '<div class="spin"></div>'
        : t.favicon ? `<img class="fav" src="${esc(t.favicon)}" data-fallback="1">`
        : `<div class="fav ph">${ICONS.globe}</div>`;
      return `<div class="tab${active ? ' active' : ''}" data-k="${k.id}" data-t="${t.id}" title="${esc(t.title || t.url)}\n${esc(t.url)}">
        ${fav}<div class="ttitle">${esc(t.title || host(t.url) || 'Nowa karta')}</div>
        <button class="iconbtn close" data-close="1" title="Zamknij kartę (Ctrl+W)">${icon('x')}</button></div>`;
    }).join('');
    return `<div class="konto${k.id === S.activeKonto ? ' active' : ''}${k.collapsed ? ' collapsed' : ''}" style="--k:${k.color};--k-rgb:${rgb(k.color)}">
      <div class="khead" data-k="${k.id}" title="Ctrl+${i + 1} · dwuklik = zmiana nazwy · prawy klik = opcje">
        <div class="avatar">${esc((k.name.trim()[0] || '?').toUpperCase())}</div>
        <div class="kname">${esc(k.name)}</div>
        <div class="count">${k.tabs.length}</div>
        <button class="iconbtn more" data-more="1" title="Opcje konta">${icon('ellipsis')}</button>
        <button class="iconbtn chev" data-chev="1" title="Zwiń / rozwiń">${icon('chevron-right')}</button>
      </div>
      <div class="tabs">${tabs}
        <div class="newtab" data-new="${k.id}">${icon('plus')}Nowa karta</div>
      </div>
    </div>`;
  }).join('');

  $('list').querySelectorAll('img[data-fallback]').forEach((img) => {
    img.onerror = () => { const d = document.createElement('div'); d.className = 'fav ph'; d.innerHTML = ICONS.globe; img.replaceWith(d); };
  });
}

// ---------- klikniecia na liscie ----------
$('list').addEventListener('click', (e) => {
  const tab = e.target.closest('.tab');
  if (tab) {
    if (e.target.closest('[data-close]')) api.send('close-tab', tab.dataset.k, tab.dataset.t);
    else api.send('activate', tab.dataset.k, tab.dataset.t);
    return;
  }
  const nt = e.target.closest('[data-new]');
  if (nt) { api.send('new-tab', nt.dataset.new); return; }
  const head = e.target.closest('.khead');
  if (head) {
    if (e.target.closest('[data-chev]')) api.send('toggle-collapse', head.dataset.k);
    else if (e.target.closest('[data-more]')) api.send('konto-menu', head.dataset.k);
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
  const el = e.target.closest('[data-k]');
  if (el) { e.preventDefault(); api.send('konto-menu', el.dataset.k); }
});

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
$('newkonto').onclick = () => api.send('new-konto');

// ---------- wiadomosci z glownego procesu ----------
api.on('state', (s) => { S = s; render(); });
api.on('focus-url', () => { url.focus(); });
api.on('start-rename', (id) => { setTimeout(() => startRename(id), 50); });
api.send('ui-ready');
