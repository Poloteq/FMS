// Panel pobranych plikow (Ctrl+J)
let list = [];

function size(b) {
  if (!b) return '0 B';
  const u = ['B', 'KB', 'MB', 'GB']; let i = 0;
  while (b >= 1024 && i < u.length - 1) { b /= 1024; i++; }
  return (i ? b.toFixed(1) : b) + ' ' + u[i];
}

function render() {
  const el = $('list');
  if (!list.length) { el.innerHTML = `<div class="empty">${icon('download')}${esc(T('dlEmpty'))}</div>`; return; }
  el.innerHTML = list.map((d) => {
    const ext = (d.name.split('.').pop() || '').slice(0, 4).toUpperCase();
    const pct = d.total ? Math.round((d.received / d.total) * 100) : 0;
    const going = d.state === 'progressing' || d.state === 'paused';
    const status = d.state === 'completed' ? size(d.total || d.received)
      : d.state === 'cancelled' ? `<span class="bad">${esc(T('dlCancelled'))}</span>`
      : d.state === 'interrupted' ? `<span class="bad">${esc(T('dlFailed'))}</span>`
      : d.state === 'paused' ? esc(T('dlPaused'))
      : `${size(d.received)}${d.total ? ' / ' + size(d.total) : ''}`;
    const acts = d.state === 'completed'
      ? `<button class="iconbtn" data-act="open" title="${esc(T('dlOpen'))}">${icon('external-link')}</button>
         <button class="iconbtn" data-act="folder" title="${esc(T('dlFolder'))}">${icon('folder-open')}</button>`
      : going ? `<button class="iconbtn" data-act="cancel" title="${esc(T('dlCancel'))}">${icon('x')}</button>` : '';
    return `<div class="item" data-id="${d.id}" style="--k:${d.color};--k-rgb:${rgb(d.color)}">
      <div class="ft">${esc(ext || 'FILE')}</div>
      <div class="info">
        <div class="name${d.state === 'completed' ? ' link' : ''}" data-act="${d.state === 'completed' ? 'open' : ''}" title="${esc(d.path)}">${esc(d.name)}</div>
        <div class="meta"><span>${status}</span>${d.konto ? `<span class="acc">· ${esc(d.konto)}</span>` : ''}</div>
        ${going ? `<div class="prog"><i style="width:${pct}%"></i></div>` : ''}
      </div>
      <div class="acts">${acts}</div>
    </div>`;
  }).join('');
}

$('list').addEventListener('click', (e) => {
  const a = e.target.closest('[data-act]');
  const item = e.target.closest('.item');
  if (!a || !item || !a.dataset.act) return;
  api.send('dl-' + a.dataset.act, item.dataset.id);
});
$('clear').onclick = () => api.send('dl-clear');
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') api.send('dl-close'); });
window.addEventListener('blur', () => api.send('dl-close'));   // klik poza panelem = zamknij

api.on('dl-state', (d) => { applyI18n(d.lang); list = d.list; render(); api.send('dl-size', document.querySelector('.head').offsetHeight + $('list').scrollHeight + 2 + 40); });
