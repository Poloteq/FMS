// Ramka okna: gorny pasek + poswiata wokol strony
let S = null;
api.on('state', (s) => {
  S = s;
  const k = s.konta.find((x) => x.id === s.activeKonto);
  if (k) { setAccent(k.color); $('kname').textContent = k.name; }
  const p = s.page;
  Object.assign($('ring').style, { left: p.x + 'px', top: p.y + 'px', width: p.width + 'px', height: p.height + 'px' });
  $('top').style.left = p.x + 'px';
  document.documentElement.style.setProperty('--gx', (p.x + p.width / 2) + 'px');
  const h = host(s.nav.url);
  $('title').innerHTML = `<b>${esc(h)}</b>${s.nav.title && s.nav.title !== h ? ' &nbsp;' + esc(s.nav.title) : ''}`;
  document.title = (s.nav.title || 'FMS') + ' - FMS';
});
let tt;
api.on('toast', (msg) => {
  const el = $('toast'); el.textContent = msg; el.classList.add('show');
  clearTimeout(tt); tt = setTimeout(() => el.classList.remove('show'), 2600);
});
$('clear').onclick = () => api.send('clear-data');
$('devtools').onclick = () => api.send('devtools');
api.send('ui-ready');
