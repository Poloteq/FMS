// Panel rozszerzen: lista, wlacz/wylacz, opcje, usuwanie, sklep, rozpakowane
let list = [];
let asking = null;   // klucz rozszerzenia, ktore czeka na drugie klikniecie "Usun"

function render(temp) {
  $('count').textContent = list.length ? String(list.length) : '';
  const note = $('note');
  note.textContent = temp ? T('extTempNote') : T('extNote');
  note.classList.toggle('temp', !!temp);
  const el = $('list');
  if (!list.length) {
    el.innerHTML = `<div class="empty">${icon('puzzle')}${esc(T('extEmpty'))}</div>`;
  } else {
    el.innerHTML = list.map((e) => `
      <div class="item${e.enabled ? '' : ' off'}" data-k="${esc(e.id)}">
        <div class="ic">${e.icon ? `<img src="${e.icon}" alt="">` : icon('puzzle')}</div>
        <div class="info">
          <div class="name"><span>${esc(e.name)}</span><em class="ver">${esc(e.version)}</em>${e.store ? '' : `<em class="tag">${esc(T('extUnpackedTag'))}</em>`}</div>
          <div class="desc" title="${esc(e.description)}">${esc(e.description)}</div>
        </div>
        <div class="acts">
          ${e.options && e.enabled ? `<button class="iconbtn" data-act="options" title="${esc(T('extOptions'))}">${icon('settings')}</button>` : ''}
          <button class="iconbtn del${asking === e.id ? ' ask' : ''}" data-act="remove" title="${esc(T('extRemove'))}">${asking === e.id ? esc(T('extRemoveQ')) : icon('trash-2')}</button>
          <div class="sw${e.enabled ? ' on' : ''}" data-act="toggle" title="${esc(e.enabled ? 'ON' : 'OFF')}"></div>
        </div>
      </div>`).join('');
  }
  requestAnimationFrame(() => {   // naturalna wysokosc panelu (lista bez ograniczenia)
    let h = 2;
    for (const c of $('panel').children) h += c.id === 'list' ? c.scrollHeight : c.offsetHeight;
    api.send('ext-size', h + 40);
  });
}

$('list').addEventListener('click', (e) => {
  const a = e.target.closest('[data-act]'); const item = e.target.closest('.item');
  if (!a || !item) return;
  const key = item.dataset.k, entry = list.find((x) => x.id === key);
  if (a.dataset.act === 'toggle') api.send('ext-enable', key, !entry.enabled);
  if (a.dataset.act === 'options') api.send('ext-options', entry.options);
  if (a.dataset.act === 'remove') {
    if (asking === key) { asking = null; api.send('ext-remove', key); }
    else { asking = key; render(lastTemp); setTimeout(() => { if (asking === key) { asking = null; render(lastTemp); } }, 3000); }
  }
});
$('store').onclick = () => api.send('ext-store');
$('unpacked').onclick = () => api.send('ext-unpacked');
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') api.send('ext-close'); });
window.addEventListener('blur', () => api.send('ext-close'));

let lastTemp = false;
api.on('ext-state', (d) => { applyI18n(d.lang); list = d.list || []; lastTemp = !!d.temp; render(lastTemp); });
