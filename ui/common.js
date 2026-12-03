// Wspolne funkcje dla paska bocznego i ramki
const $ = (id) => document.getElementById(id);
const icon = (name) => `<span class="ico">${(window.ICONS && ICONS[name]) || ''}</span>`;
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function rgb(hex) {
  const h = hex.replace('#', '');
  return [0, 2, 4].map((i) => parseInt(h.substr(i, 2), 16)).join(', ');
}
function setAccent(hex) {
  document.documentElement.style.setProperty('--c', hex);
  document.documentElement.style.setProperty('--c-rgb', rgb(hex));
}
function host(url) {
  if (/^fms:/.test(url || '')) return 'FMS';
  try { const u = new URL(url); return u.hostname.replace(/^www\./, '') || url; } catch { return url || ''; }
}
// Wypelnij statyczne ikony <span data-i="nazwa">
document.querySelectorAll('[data-i]').forEach((el) => { el.innerHTML = ICONS[el.dataset.i] || ''; });

// Tlumaczenia w interfejsie: T('klucz', {zmienne}) w jezyku z ostatniego stanu
let LANG = 'en';
const T = (key, vars) => (window.I18N ? I18N.t(LANG, key, vars) : key);
function applyI18n(lang) {
  if (lang) LANG = lang;
  document.documentElement.lang = LANG;
  document.querySelectorAll('[data-t]').forEach((el) => { el.textContent = T(el.dataset.t); });
  document.querySelectorAll('[data-th]').forEach((el) => { el.innerHTML = T(el.dataset.th); });
  document.querySelectorAll('[data-tt]').forEach((el) => { el.title = T(el.dataset.tt); });
}
