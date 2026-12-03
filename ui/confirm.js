// Okno usuwania konta: trzeba przepisac wygenerowany kod
let CODE = '';
const inp = $('inp');
const boxes = [...document.querySelectorAll('#typed div')];

function plural(n) {
  if (n === 1) return '1 karta';
  const d = n % 10, h = n % 100;
  return n + (d >= 2 && d <= 4 && (h < 12 || h > 14) ? ' karty' : ' kart');
}

function render() {
  const v = inp.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);
  if (inp.value !== v) inp.value = v;
  boxes.forEach((b, i) => {
    b.textContent = v[i] || '';
    b.className = v[i] ? (v[i] === CODE[i] ? 'ok' : 'bad') : (i === v.length && document.activeElement === inp ? 'cur' : '');
  });
  const done = v === CODE;
  $('typed').classList.toggle('done', done);
  $('del').disabled = !done;
}

function submit() {
  if (inp.value.toUpperCase() === CODE) api.send('confirm-delete', inp.value);
  else { const c = $('card'); c.classList.remove('shake'); void c.offsetWidth; c.classList.add('shake'); }
}

api.on('confirm-data', (d) => {
  CODE = d.code;
  const r = rgb(d.color);
  $('who').style.setProperty('--k', d.color);
  $('who').style.setProperty('--k-rgb', r);
  $('av').textContent = (d.name.trim()[0] || '?').toUpperCase();
  $('kname').textContent = d.name;
  $('ktabs').textContent = plural(d.tabs);
  $('title').textContent = `Usunąć konto „${d.name}”?`;
  $('code').innerHTML = [...CODE].map((ch) => `<div>${ch}</div>`).join('');
  inp.focus();
  render();
});

// wklejanie i przeciaganie zablokowane - kod trzeba przepisac
['paste', 'drop', 'contextmenu'].forEach((ev) => inp.addEventListener(ev, (e) => e.preventDefault()));
inp.addEventListener('input', render);
inp.addEventListener('focus', render);
inp.addEventListener('blur', render);
inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); submit(); } });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') api.send('confirm-cancel'); });
document.addEventListener('mousedown', (e) => { if (!e.target.closest('.card')) api.send('confirm-cancel'); });   // klik w tlo = anuluj
$('cancel').onclick = () => api.send('confirm-cancel');
$('del').onclick = submit;
