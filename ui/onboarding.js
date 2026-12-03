// Pierwsze uruchomienie: jezyk + wyszukiwarka
let chosen = null;
let lang = 'en';
const opts = [...document.querySelectorAll('.opt')];

function setLang(l) {
  lang = l;
  applyI18n(l);
  document.querySelectorAll('#seg button').forEach((b) => b.classList.toggle('on', b.dataset.lang === l));
}
function pick(id) {
  chosen = id;
  opts.forEach((o) => o.classList.toggle('sel', o.dataset.id === id));
  $('go').disabled = !chosen;
}
function go() { if (chosen) api.send('onboard-done', lang, chosen); }

document.querySelectorAll('#seg button').forEach((b) => b.addEventListener('click', () => setLang(b.dataset.lang)));
opts.forEach((o) => {
  o.addEventListener('click', () => pick(o.dataset.id));
  o.addEventListener('dblclick', () => { pick(o.dataset.id); go(); });
});
$('go').addEventListener('click', go);
document.addEventListener('keydown', (e) => {
  const i = opts.findIndex((o) => o.dataset.id === chosen);
  if (e.key === 'ArrowDown') { e.preventDefault(); const n = opts[Math.min(opts.length - 1, i + 1)]; pick(n.dataset.id); n.focus(); }
  if (e.key === 'ArrowUp') { e.preventDefault(); const n = opts[Math.max(0, i - 1)]; pick(n.dataset.id); n.focus(); }
  if (e.key === 'Enter' && chosen && document.activeElement !== $('go')) { e.preventDefault(); go(); }
});

api.on('ob-init', (d) => { setLang(d.lang || 'en'); if (d.engine) pick(d.engine); });
setLang('en');
