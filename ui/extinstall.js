// Potwierdzenie instalacji rozszerzenia z Chrome Web Store (zamiast systemowego okienka)
const P = {
  pl: {
    all: 'Odczytywać i zmieniać dane na wszystkich stronach', host: 'Odczytywać i zmieniać dane na: {h}',
    tabs: 'Widzieć adresy i tytuły otwartych kart', cookies: 'Odczytywać i zmieniać cookies', notifications: 'Pokazywać powiadomienia',
    contextMenus: 'Dodawać pozycje do menu prawego przycisku', activeTab: 'Działać na stronie, gdy go klikniesz', scripting: 'Uruchamiać skrypty na stronach',
    webRequest: 'Sprawdzać ruch sieciowy stron', declarativeNetRequest: 'Blokować lub zmieniać zapytania sieciowe (np. reklamy)',
    declarativeNetRequestWithHostAccess: 'Blokować lub zmieniać zapytania sieciowe (np. reklamy)', downloads: 'Zarządzać pobieranymi plikami',
    clipboardWrite: 'Zapisywać do schowka', clipboardRead: 'Odczytywać schowek', history: 'Czytać i zmieniać historię', bookmarks: 'Czytać i zmieniać zakładki',
    identity: 'Logować się przez konto Google', storage: 'Zapisywać własne ustawienia', unlimitedStorage: 'Zapisywać duże ilości danych',
    alarms: 'Uruchamiać zadania w tle o określonych porach', offscreen: 'Działać w tle bez widocznego okna', sidePanel: 'Pokazywać panel boczny',
    privacy: 'Zmieniać ustawienia prywatności', management: 'Zarządzać innymi rozszerzeniami', proxy: 'Zmieniać ustawienia proxy'
  },
  en: {
    all: 'Read and change your data on all websites', host: 'Read and change your data on: {h}',
    tabs: 'See addresses and titles of open tabs', cookies: 'Read and change cookies', notifications: 'Show notifications',
    contextMenus: 'Add items to the right-click menu', activeTab: 'Act on a page when you click it', scripting: 'Run scripts on websites',
    webRequest: 'Inspect network traffic of websites', declarativeNetRequest: 'Block or change network requests (e.g. ads)',
    declarativeNetRequestWithHostAccess: 'Block or change network requests (e.g. ads)', downloads: 'Manage your downloads',
    clipboardWrite: 'Write to the clipboard', clipboardRead: 'Read the clipboard', history: 'Read and change your history', bookmarks: 'Read and change bookmarks',
    identity: 'Sign in with a Google account', storage: 'Store its own settings', unlimitedStorage: 'Store large amounts of data',
    alarms: 'Run background tasks at set times', offscreen: 'Work in the background without a visible window', sidePanel: 'Show a side panel',
    privacy: 'Change privacy settings', management: 'Manage other extensions', proxy: 'Change proxy settings'
  }
};
const ALL = ['<all_urls>', '*://*/*', 'http://*/*', 'https://*/*', 'file:///*'];
const STRONG = new Set(['all', 'cookies', 'history', 'clipboardRead', 'management', 'proxy', 'privacy', 'webRequest', 'declarativeNetRequestWithHostAccess']);

function describe(lang, perms) {
  const d = P[lang] || P.en;
  const out = [], seen = new Set();
  const add = (key, text) => { if (!seen.has(text)) { seen.add(text); out.push({ text, strong: STRONG.has(key) }); } };
  const hosts = [];
  for (const p of perms) {
    if (ALL.includes(p)) add('all', d.all);
    else if (/:\/\//.test(p) || p.startsWith('*.')) hosts.push(p.replace(/^\*:\/\//, '').replace(/^https?:\/\//, '').replace(/\/\*?$/, ''));
    else if (d[p]) { if (p !== 'storage' && p !== 'unlimitedStorage') add(p, d[p]); }
    else add(p, p);
  }
  if (hosts.length && !seen.has(d.all)) add('host', d.host.replace('{h}', [...new Set(hosts)].slice(0, 4).join(', ') + (hosts.length > 4 ? '…' : '')));
  return out;
}

api.on('ext-install', (d) => {
  applyI18n(d.lang);
  $('icon').innerHTML = d.icon ? `<img src="${d.icon}" alt="">` : icon('puzzle');
  $('title').textContent = T('eiTitle', { name: d.name });
  const items = describe(LANG, d.perms || []);
  $('perms').innerHTML = items.length
    ? items.map((i) => `<li class="${i.strong ? 'strong' : ''}">${icon(i.strong ? 'triangle-alert' : 'check')}<span>${esc(i.text)}</span></li>`).join('')
    : `<li>${icon('check')}<span>${esc(T('eiNone'))}</span></li>`;
  $('yes').focus();
});
$('yes').onclick = () => api.send('ext-install-answer', true);
$('no').onclick = () => api.send('ext-install-answer', false);
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') api.send('ext-install-answer', false); });
