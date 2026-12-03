// Strona powitalna: jezyk z adresu (?lang=pl|en), wersja z ?v=
(function () {
  const q = new URLSearchParams(location.search);
  const lang = q.get('lang') === 'pl' ? 'pl' : 'en';
  const t = (k, v) => I18N.t(lang, k, v);
  document.documentElement.lang = lang;
  document.title = t('welcomeTitle');
  document.querySelectorAll('[data-t]').forEach((el) => { el.textContent = t(el.dataset.t); });
  document.querySelectorAll('[data-th]').forEach((el) => { el.innerHTML = t(el.dataset.th); });
  document.getElementById('foot').textContent = t('wFoot', { v: q.get('v') || '' });
})();
