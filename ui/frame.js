// Ramka okna: gorny pasek, poswiata wokol stron (1 albo 2 w podzielonym widoku), pobrane, przyciski okna
let S = null;
api.on('state', (s) => {
  S = s;
  if (s.lang !== LANG || !applyI18n.done) { applyI18n(s.lang); applyI18n.done = true; }
  const k = s.konta.find((x) => x.id === s.activeKonto);
  if (k) { setAccent(k.color); $('kname').textContent = k.name; }

  // poswiaty: po jednej na kazda widoczna strone, w kolorze jej konta
  const rings = $('rings');
  while (rings.children.length < s.panes.length) rings.appendChild(document.createElement('div'));
  while (rings.children.length > s.panes.length) rings.lastChild.remove();
  s.panes.forEach((p, i) => {
    const el = rings.children[i];
    el.className = 'ring' + (s.panes.length > 1 && !p.active ? ' dim' : '');
    el.style.setProperty('--r-rgb', rgb(p.color));
    Object.assign(el.style, { left: p.rect.x + 'px', top: p.rect.y + 'px', width: p.rect.width + 'px', height: p.rect.height + 'px' });
  });
  const a = s.panes.find((p) => p.active) || s.panes[0];
  const left = s.panes[0].rect.x;
  $('top').style.left = left + 'px';
  document.documentElement.style.setProperty('--gx', (a.rect.x + a.rect.width / 2) + 'px');

  const h = host(s.nav.url);
  $('title').innerHTML = `<b>${esc(h)}</b>${s.nav.title && s.nav.title !== h ? ' &nbsp;' + esc(s.nav.title) : ''}`;
  document.title = (s.nav.title || 'FMS') + ' - FMS';
  $('wmax').innerHTML = icon(s.maximized ? 'copy' : 'square');
  $('wmax').title = T(s.maximized ? 'restore' : 'maximize');
  $('endsplit').classList.toggle('show', !!s.split);
  $('fsbtn').classList.toggle('show', !!s.fs && !s.fsScreen);
  // przyciski rozszerzen: dla sesji aktywnego konta i jego aktywnej karty
  $('extbtn').classList.toggle('on', !!s.extOpen);
  if (window.browserAction && s.ext) {
    const slot = $('actslot');
    let list = slot.querySelector('browser-action-list');
    if (!s.ext.available) { if (list) list.remove(); }
    else {
      if (!list || list.getAttribute('partition') !== s.ext.partition) {
        if (list) list.remove();
        list = document.createElement('browser-action-list');
        list.setAttribute('partition', s.ext.partition);
        list.setAttribute('alignment', 'bottom left');
        slot.appendChild(list);
      }
      if (s.ext.tabId >= 0 && list.getAttribute('tab') !== String(s.ext.tabId)) list.setAttribute('tab', String(s.ext.tabId));
    }
  }
  $('zoompill').style.left = Math.round(a.rect.x + a.rect.width / 2 - 70) + 'px';
  if (pillShown) $('zoomtxt').textContent = T('zoomPill', { p: s.zoom });

  // pobrane
  const dl = $('dl');
  dl.classList.toggle('on', !!s.dlOpen);
  dl.classList.toggle('busy', s.dl.active > 0);
  dl.classList.toggle('has', s.dl.active > 0);
  $('dlcount').textContent = s.dl.active || '';
  $('dlarc').setAttribute('stroke-dashoffset', String(37.7 * (1 - (s.dl.progress || 0))));
});
let tt;
// dymek zoomu: pokazuje sie przy kazdej zmianie, znika po chwili (dluzej, gdy myszka jest nad nim)
let pillShown = false, pt;
const pill = $('zoompill');
function hidePillLater(ms) { clearTimeout(pt); pt = setTimeout(() => { if (!pill.matches(':hover')) { pill.classList.remove('show'); pillShown = false; } else hidePillLater(800); }, ms); }
api.on('zoom-pill', (p) => { $('zoomtxt').textContent = T('zoomPill', { p }); pill.classList.add('show'); pillShown = true; hidePillLater(1800); });
$('zminus').onclick = () => { api.send('zoom-step', -1); hidePillLater(1800); };
$('zplus').onclick = () => { api.send('zoom-step', 1); hidePillLater(1800); };
$('fsbtn').onclick = () => api.send('fs-screen');
$('extbtn').onclick = () => api.send('ext-toggle');
api.on('toast', (msg) => {
  const el = $('toast'); el.textContent = msg; el.classList.add('show');
  clearTimeout(tt); tt = setTimeout(() => el.classList.remove('show'), 2600);
});
$('clear').onclick = () => api.send('clear-data');
$('devtools').onclick = () => api.send('devtools');
$('dl').onclick = () => api.send('dl-toggle');
$('endsplit').onclick = () => api.send('end-split');
$('wmin').onclick = () => api.send('win-min');
$('wmax').onclick = () => api.send('win-max');
$('wclose').onclick = () => api.send('win-close');
api.send('ui-ready');
