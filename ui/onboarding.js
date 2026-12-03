// Ekran pierwszego uruchomienia: wybor wyszukiwarki
let chosen = null;
const opts = [...document.querySelectorAll('.opt')];

function pick(id) {
  chosen = id;
  opts.forEach((o) => o.classList.toggle('sel', o.dataset.id === id));
  $('go').disabled = false;
}
function go() { if (chosen) api.send('set-engine', chosen); }

opts.forEach((o) => {
  o.addEventListener('click', () => pick(o.dataset.id));
  o.addEventListener('dblclick', () => { pick(o.dataset.id); go(); });
});
$('go').addEventListener('click', go);
document.addEventListener('keydown', (e) => {
  const i = opts.findIndex((o) => o.dataset.id === chosen);
  if (e.key === 'ArrowDown') { e.preventDefault(); pick(opts[Math.min(opts.length - 1, i + 1)].dataset.id); opts[Math.min(opts.length - 1, i + 1)].focus(); }
  if (e.key === 'ArrowUp') { e.preventDefault(); pick(opts[Math.max(0, i - 1)].dataset.id); opts[Math.max(0, i - 1)].focus(); }
  if (e.key === 'Enter' && chosen && document.activeElement !== $('go')) { e.preventDefault(); go(); }
});
