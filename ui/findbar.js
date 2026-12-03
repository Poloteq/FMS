// Pasek szukania na stronie (Ctrl+F)
const q = $('q');
let last = '';

function search(opts = {}) {
  const v = q.value;
  if (v !== last) { last = v; api.send('find', v, {}); return; }
  if (v) api.send('find', v, { next: true, back: !!opts.back });
}

q.addEventListener('input', () => search());
q.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') { e.preventDefault(); search({ back: e.shiftKey }); }
  if (e.key === 'Escape') { e.preventDefault(); api.send('find-close'); }
});
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') api.send('find-close'); });
$('prev').onclick = () => { search({ back: true }); q.focus(); };
$('next').onclick = () => { search(); q.focus(); };
$('close').onclick = () => api.send('find-close');

api.on('find-open', (d) => {
  applyI18n(d.lang);
  q.placeholder = T('findPh');
  q.focus(); q.select();
  if (q.value) { last = ''; search(); }
});
api.on('find-result', (r) => {
  const c = $('count');
  if (!q.value) { c.textContent = ''; c.classList.remove('none'); return; }
  c.textContent = r.total ? `${r.active}/${r.total}` : T('findNone');
  c.classList.toggle('none', !r.total);
});
