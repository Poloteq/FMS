// FMS - przegladarka z kontami. Kazde konto = osobne cookies/loginy, w srodku dowolne karty.
const { app, BrowserWindow, WebContentsView, ipcMain, session, Menu, dialog, clipboard, nativeTheme } = require('electron');
const path = require('path');
const { pathToFileURL } = require('url');
const crypto = require('crypto');
const fs = require('fs');

app.setName('FMS');
nativeTheme.themeSource = 'dark';

// ---- wymiary (musza pasowac do ui/*.css) ----
const TOP = 40;      // gorny pasek (tytul + przyciski okna)
const SB = 272;      // szerokosc paska bocznego
const GAP = 8;       // odstep wokol strony
const RADIUS = 10;   // zaokraglenie strony

// ---- wyszukiwarki (wybierane przy pierwszym uruchomieniu, zmiana: ikona ustawien obok logo) ----
const ENGINES = {
  brave:      { name: 'Brave Search', short: 'Brave', home: 'https://search.brave.com',  search: 'https://search.brave.com/search?q=' },
  duckduckgo: { name: 'DuckDuckGo', short: 'DuckDuckGo', home: 'https://duckduckgo.com',    search: 'https://duckduckgo.com/?q=' },
  google:     { name: 'Google', short: 'Google', home: 'https://www.google.com',    search: 'https://www.google.com/search?q=' },
  startpage:  { name: 'Startpage', short: 'Startpage', home: 'https://www.startpage.com', search: 'https://www.startpage.com/sp/search?query=' },
  ecosia:     { name: 'Ecosia', short: 'Ecosia', home: 'https://www.ecosia.org',    search: 'https://www.ecosia.org/search?q=' }
};
let engine = null;                                    // null = jeszcze nie wybrano -> ekran wyboru
const eng = () => ENGINES[engine] || ENGINES.google;
const NEWTAB = 'fms://nowa';                          // "strona glowna wybranej wyszukiwarki"
const WELCOME = pathToFileURL(path.join(__dirname, 'ui', 'welcome.html')).href;   // strona powitalna
const disp = (u) => (u === WELCOME ? 'fms://witaj' : u);
const COLORS = [
  { name: 'Pomarańczowy', hex: '#ff6b2c' }, { name: 'Niebieski', hex: '#3d8bff' },
  { name: 'Zielony', hex: '#2fd27a' }, { name: 'Fioletowy', hex: '#a46bff' },
  { name: 'Żółty', hex: '#ffcc33' }, { name: 'Turkusowy', hex: '#22d3c5' },
  { name: 'Różowy', hex: '#ff4f9a' }, { name: 'Czerwony', hex: '#ff4545' }
];

// Bez "Electron" w user-agencie - strony widza zwykle Chrome
app.userAgentFallback = app.userAgentFallback.replace(/\s?(Electron|FMS|fms)\/\S+/gi, '');

let win, sidebar, onboarding = null, modal = null;
let pendingDelete = null;   // { id, code } - konto czekajace na potwierdzenie kodem
let konta = [];            // { id, name, color, collapsed, activeTab, tabs: [{ id, url, title, favicon, loading, view }] }
let activeKonto = null;
let configPath;

const uid = (p) => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const getKonto = (id) => konta.find((k) => k.id === id);
const curKonto = () => getKonto(activeKonto);
const curTab = () => { const k = curKonto(); return k && k.tabs.find((t) => t.id === k.activeTab); };
const curWC = () => { const t = curTab(); return t && t.view ? t.view.webContents : null; };

// ================= zapis / odczyt =================
function defaultConfig() {
  const list = [1, 2, 3].map((n) => ({
    id: 'konto' + n, name: 'Konto ' + n, color: COLORS[n - 1].hex, collapsed: false,
    tabs: [{ id: uid('t'), url: n === 1 ? WELCOME : NEWTAB, title: n === 1 ? 'Witaj w FMS' : 'Nowa karta' }]
  }));
  list.forEach((k) => { k.activeTab = k.tabs[0].id; });
  return { activeKonto: list[0].id, konta: list };
}

function loadConfig() {
  try {
    const d = JSON.parse(fs.readFileSync(configPath, 'utf8'));
    if (Array.isArray(d.konta) && d.konta.length) return d;
  } catch { /* pierwszy start */ }
  return defaultConfig();
}

function configData() {
  return {
    activeKonto, engine,
    konta: konta.map((k) => ({
      id: k.id, name: k.name, color: k.color, collapsed: k.collapsed, activeTab: k.activeTab,
      tabs: k.tabs.map((t) => ({ id: t.id, url: disp(t.url), title: t.title }))
    }))
  };
}

let saveTimer;
function save(now = false) {
  clearTimeout(saveTimer);
  const write = () => { try { fs.writeFileSync(configPath, JSON.stringify(configData(), null, 2)); } catch (e) { console.error(e); } };
  if (now) write(); else saveTimer = setTimeout(write, 500);
}

// ================= stan dla interfejsu =================
function navInfo(wc) {
  if (!wc) return { canBack: false, canForward: false };
  const h = wc.navigationHistory;
  return { canBack: h ? h.canGoBack() : wc.canGoBack(), canForward: h ? h.canGoForward() : wc.canGoForward() };
}

function pageRect() {
  const [W, H] = win.getContentSize();
  const x = SB + 2;
  return { x, y: TOP, width: Math.max(0, W - x - GAP), height: Math.max(0, H - TOP - GAP) };
}

function buildState() {
  const t = curTab();
  return {
    activeKonto, engine, engineName: eng().short, maximized: win.isMaximized(), radius: RADIUS, colors: COLORS, sb: SB, top: TOP, page: pageRect(),
    nav: { url: t ? disp(t.url) : '', title: t ? t.title : '', loading: !!(t && t.loading), ...navInfo(curWC()) },
    konta: konta.map((k) => ({
      id: k.id, name: k.name, color: k.color, collapsed: k.collapsed, activeTab: k.activeTab,
      tabs: k.tabs.map((x) => ({ id: x.id, url: disp(x.url), title: x.title, favicon: x.favicon || '', loading: !!x.loading }))
    }))
  };
}

let pushTimer;
function push() {
  if (pushTimer) return;
  pushTimer = setTimeout(() => {
    pushTimer = null;
    const s = buildState();
    for (const wc of [win && win.webContents, sidebar && sidebar.webContents]) {
      if (wc && !wc.isDestroyed()) wc.send('state', s);
    }
  }, 16);
}
const toSidebar = (ch, ...a) => { if (sidebar && !sidebar.webContents.isDestroyed()) sidebar.webContents.send(ch, ...a); };

// ================= karty =================
function toUrl(text) {
  const s = String(text || '').trim();
  if (!s) return null;
  if (/^fms:\/\/(witaj|pomoc|welcome)/i.test(s)) return WELCOME;
  if (/^(https?|file|about|chrome|view-source):/i.test(s)) return s;
  if (/^(localhost|127\.0\.0\.1|\[::1\]|192\.168\.|10\.)/i.test(s)) return 'http://' + s;
  if (!/\s/.test(s) && /\.[a-z]{2,}(:\d+)?(\/|$|\?)/i.test(s)) return 'https://' + s;
  return eng().search + encodeURIComponent(s);
}

function ensureView(k, t) {
  if (t.view) return t.view;
  const partition = 'persist:' + k.id;          // <- osobny "pojemnik" na cookies dla kazdego konta
  t.view = new WebContentsView({ webPreferences: { partition, contextIsolation: true, sandbox: true } });
  if (typeof t.view.setBorderRadius === 'function') t.view.setBorderRadius(RADIUS);
  t.view.setBackgroundColor('#ffffff');
  const wc = t.view.webContents;

  wc.setWindowOpenHandler(({ url, disposition }) => {
    if (disposition === 'new-window') {        // prawdziwe okienko (np. logowanie) - te same cookies
      return { action: 'allow', overrideBrowserWindowOptions: {
        width: 520, height: 700, autoHideMenuBar: true, backgroundColor: '#ffffff',
        webPreferences: { partition, contextIsolation: true, sandbox: true } } };
    }
    newTab(k.id, url, disposition !== 'background-tab');   // "w nowej karcie" -> nowa karta w TYM koncie
    return { action: 'deny' };
  });

  const onNav = () => { t.url = wc.getURL(); push(); save(); };
  wc.on('did-navigate', onNav);
  wc.on('did-navigate-in-page', onNav);
  wc.on('page-title-updated', (_e, title) => { t.title = title; push(); save(); });
  wc.on('page-favicon-updated', (_e, icons) => { t.favicon = icons[0] || ''; push(); });
  wc.on('did-start-loading', () => { t.loading = true; push(); });
  wc.on('did-stop-loading', () => {
    t.loading = false; push();
    wc.session.cookies.flushStore().catch(() => {});    // zapisz cookies na dysk od razu
  });
  wc.on('did-fail-load', (_e, code, desc, _url, isMain) => { if (isMain && code !== -3) { t.title = 'Błąd: ' + desc; push(); } });
  wc.on('context-menu', (_e, p) => contextMenu(k, t, p));

  win.contentView.addChildView(t.view);
  t.view.setVisible(false);
  wc.loadURL(t.url === NEWTAB || !t.url ? eng().home : t.url);
  return t.view;
}

function destroyView(t) {
  if (!t.view) return;
  try { win.contentView.removeChildView(t.view); } catch {}
  try { t.view.webContents.close(); } catch {}
  t.view = null;
}

function show() {
  const cur = curTab();
  for (const k of konta) for (const t of k.tabs) if (t.view) t.view.setVisible(t === cur);
  layout();
  push();
}

function layout() {
  if (!win) return;
  const [, H] = win.getContentSize();
  sidebar.setBounds({ x: 0, y: 0, width: SB, height: H });
  if (onboarding) { const [W] = win.getContentSize(); onboarding.setBounds({ x: 0, y: TOP, width: W, height: H - TOP }); }
  if (modal) { const [W] = win.getContentSize(); modal.setBounds({ x: 0, y: 0, width: W, height: H }); }
  const t = curTab();
  if (t && t.view) t.view.setBounds(pageRect());
}

function activate(kontoId, tabId) {
  const k = getKonto(kontoId);
  if (!k) return;
  if (tabId && k.tabs.some((t) => t.id === tabId)) k.activeTab = tabId;
  if (!k.tabs.some((t) => t.id === k.activeTab)) k.activeTab = k.tabs[0].id;
  activeKonto = k.id;
  const t = curTab();
  ensureView(k, t);
  show();
  t.view.webContents.focus();
  save();
}

function newTab(kontoId, url = NEWTAB, focus = true) {
  const k = getKonto(kontoId);
  if (!k) return;
  const t = { id: uid('t'), url, title: 'Nowa karta' };
  const i = k.tabs.findIndex((x) => x.id === k.activeTab);
  k.tabs.splice(i + 1, 0, t);
  k.collapsed = false;
  if (focus) {
    activate(k.id, t.id);
    if (url === NEWTAB) focusUrl();
  } else { ensureView(k, t); push(); save(); }
}

function closeTab(kontoId, tabId) {
  const k = getKonto(kontoId);
  if (!k) return;
  const i = k.tabs.findIndex((t) => t.id === tabId);
  if (i < 0) return;
  const wasActive = k.activeTab === tabId;
  destroyView(k.tabs[i]);
  k.tabs.splice(i, 1);
  if (!k.tabs.length) k.tabs.push({ id: uid('t'), url: NEWTAB, title: 'Nowa karta' });   // konto nigdy nie jest puste
  if (wasActive) k.activeTab = k.tabs[Math.min(i, k.tabs.length - 1)].id;
  if (k.id === activeKonto) activate(k.id); else { push(); save(); }
}

// ================= konta =================
function newKonto() {
  let n = konta.length + 1;
  while (konta.some((k) => k.name === 'Konto ' + n)) n++;
  const used = new Set(konta.map((k) => k.color));
  const color = (COLORS.find((c) => !used.has(c.hex)) || COLORS[konta.length % COLORS.length]).hex;
  const t = { id: uid('t'), url: NEWTAB, title: 'Nowa karta' };
  const k = { id: uid('k'), name: 'Konto ' + n, color, collapsed: false, tabs: [t], activeTab: t.id };
  konta.push(k);
  activate(k.id);
  toSidebar('start-rename', k.id);
}

async function clearKonto(id) {
  const k = getKonto(id);
  if (!k) return;
  const { response } = await dialog.showMessageBox(win, {
    type: 'warning', buttons: ['Wyczyść', 'Anuluj'], defaultId: 0, cancelId: 1,
    title: 'Wyczyść dane konta', message: `Wyczyścić cookies, loginy i cache konta "${k.name}"?`,
    detail: 'Zostaniesz wylogowany ze wszystkich stron w tym koncie. Inne konta nie zostaną ruszone.'
  });
  if (response !== 0) return;
  const ses = session.fromPartition('persist:' + k.id);
  await ses.clearStorageData(); await ses.clearCache(); await ses.clearAuthCache();
  for (const t of k.tabs) if (t.view) t.view.webContents.reloadIgnoringCache();
  win.webContents.send('toast', `Wyczyszczono dane: ${k.name}`);
}

// Usuwanie konta: okno z kodem do przepisania (ui/confirm.html)
const CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';   // bez mylacych 0/O, 1/I/L
const makeCode = () => Array.from({ length: 5 }, () => CODE_CHARS[crypto.randomInt(CODE_CHARS.length)]).join('');

function deleteKonto(id) {
  const k = getKonto(id);
  if (!k || modal) return;
  pendingDelete = { id, code: makeCode() };
  modal = new WebContentsView({ webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true } });
  modal.setBackgroundColor('#00000000');
  modal.webContents.loadFile(path.join(__dirname, 'ui', 'confirm.html'));
  modal.webContents.once('did-finish-load', () => {
    if (!modal) return;
    modal.webContents.send('confirm-data', { name: k.name, color: k.color, tabs: k.tabs.length, code: pendingDelete.code });
    modal.webContents.focus();
  });
  win.contentView.addChildView(modal);                 // nad wszystkim
  layout();
}

function closeModal() {
  if (!modal) return;
  win.contentView.removeChildView(modal);
  modal.webContents.close();
  modal = null;
  pendingDelete = null;
  const wc = curWC(); if (wc) wc.focus();
}

async function reallyDeleteKonto(id) {
  const k = getKonto(id);
  if (!k) return;
  k.tabs.forEach(destroyView);
  const ses = session.fromPartition('persist:' + k.id);
  await ses.clearStorageData().catch(() => {}); await ses.clearCache().catch(() => {});
  konta = konta.filter((x) => x.id !== id);
  if (!konta.length) { newKonto(); return; }
  if (activeKonto === id) activate(konta[0].id); else { push(); save(); }
  win.webContents.send('toast', `Usunięto konto: ${k.name}`);
}

function kontoMenu(id) {
  const k = getKonto(id);
  if (!k) return;
  Menu.buildFromTemplate([
    { label: 'Nowa karta', click: () => newTab(id) },
    { label: 'Zmień nazwę', click: () => toSidebar('start-rename', id) },
    { label: 'Kolor', submenu: COLORS.map((c) => ({
      label: c.name, type: 'radio', checked: k.color === c.hex, click: () => { k.color = c.hex; push(); save(); } })) },
    { type: 'separator' },
    { label: 'Wyczyść dane konta (cookies, loginy)', click: () => clearKonto(id) },
    { label: 'Usuń konto…', click: () => deleteKonto(id) }
  ]).popup({ window: win });
}

// ================= ustawienia (ikona obok logo) =================
function settingsMenu() {
  Menu.buildFromTemplate([
    { label: 'Wyszukiwarka', submenu: Object.entries(ENGINES).map(([id, e]) => ({
      label: e.name, type: 'radio', checked: engine === id,
      click: () => { setEngine(id); win.webContents.send('toast', `Wyszukiwarka: ${e.name}`); } })) },
    { label: 'Strona powitalna i pomoc', accelerator: 'F1', click: () => newTab(activeKonto, WELCOME) },
    { type: 'separator' },
    { label: `FMS ${app.getVersion()}`, enabled: false }
  ]).popup({ window: win });
}

function setEngine(id) {
  if (!ENGINES[id]) return;
  engine = id; save(); push();
  if (onboarding) {                                    // koniec ekranu wyboru -> pokaz przegladarke
    win.contentView.removeChildView(onboarding);
    onboarding.webContents.close();
    onboarding = null;
    const wc = curWC(); if (wc) wc.focus();
  }
}

function showOnboarding() {
  onboarding = new WebContentsView({ webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true } });
  onboarding.setBackgroundColor('#0b0c10');
  onboarding.webContents.loadFile(path.join(__dirname, 'ui', 'onboarding.html'));
  win.contentView.addChildView(onboarding);            // na samym wierzchu
  layout();
  onboarding.webContents.once('did-finish-load', () => onboarding && onboarding.webContents.focus());
}

// ================= menu kontekstowe strony =================
function goBack(wc) { const h = wc.navigationHistory; h ? h.goBack() : wc.goBack(); }
function goForward(wc) { const h = wc.navigationHistory; h ? h.goForward() : wc.goForward(); }

function contextMenu(k, t, p) {
  const wc = t.view.webContents;
  const nav = navInfo(wc);
  const items = [];
  if (p.linkURL) {
    items.push({ label: 'Otwórz link w nowej karcie', click: () => newTab(k.id, p.linkURL, false) });
    items.push({ label: 'Kopiuj adres linku', click: () => clipboard.writeText(p.linkURL) });
    const others = konta.filter((x) => x.id !== k.id);
    if (others.length) items.push({ label: 'Otwórz link w innym koncie', submenu: others.map((o) => ({ label: o.name, click: () => newTab(o.id, p.linkURL) })) });
    items.push({ type: 'separator' });
  }
  if (p.srcURL && p.mediaType === 'image') items.push({ label: 'Kopiuj adres obrazka', click: () => clipboard.writeText(p.srcURL) }, { type: 'separator' });
  if (p.isEditable) {
    items.push({ role: 'undo', label: 'Cofnij' }, { role: 'redo', label: 'Ponów' }, { type: 'separator' },
      { role: 'cut', label: 'Wytnij' }, { role: 'copy', label: 'Kopiuj' }, { role: 'paste', label: 'Wklej' },
      { role: 'selectAll', label: 'Zaznacz wszystko' }, { type: 'separator' });
  } else if (p.selectionText) {
    items.push({ role: 'copy', label: 'Kopiuj' },
      { label: `Szukaj (${eng().name}): "${p.selectionText.slice(0, 25)}"`, click: () => newTab(k.id, toUrl(p.selectionText)) },
      { type: 'separator' });
  }
  items.push(
    { label: 'Wstecz', enabled: nav.canBack, click: () => goBack(wc) },
    { label: 'Dalej', enabled: nav.canForward, click: () => goForward(wc) },
    { label: 'Odśwież', click: () => wc.reload() },
    { type: 'separator' },
    { label: 'Zbadaj element', click: () => wc.inspectElement(p.x, p.y) }
  );
  Menu.buildFromTemplate(items).popup({ window: win });
}

// ================= skroty klawiszowe =================
function buildMenu() {
  const onWC = (fn) => () => { const wc = curWC(); if (wc) fn(wc); };
  const cycleTab = (dir) => () => {
    const k = curKonto(); if (!k) return;
    const i = k.tabs.findIndex((t) => t.id === k.activeTab);
    activate(k.id, k.tabs[(i + dir + k.tabs.length) % k.tabs.length].id);
  };
  const kontoKeys = [];
  for (let i = 1; i <= 9; i++) kontoKeys.push({ label: 'Konto ' + i, accelerator: 'CmdOrCtrl+' + i, click: () => { if (konta[i - 1]) activate(konta[i - 1].id); } });
  const hidden = (accelerator, click) => ({ label: accelerator, accelerator, click, visible: false });

  Menu.setApplicationMenu(Menu.buildFromTemplate([
    { label: 'Karty', submenu: [
      { label: 'Nowa karta', accelerator: 'CmdOrCtrl+T', click: () => newTab(activeKonto) },
      { label: 'Zamknij kartę', accelerator: 'CmdOrCtrl+W', click: () => { const t = curTab(); if (t) closeTab(activeKonto, t.id); } },
      { label: 'Nowe konto', accelerator: 'CmdOrCtrl+Shift+N', click: newKonto },
      { label: 'Strona powitalna / pomoc', accelerator: 'F1', click: () => newTab(activeKonto, WELCOME) },
      { label: 'Następna karta', accelerator: 'Ctrl+Tab', click: cycleTab(1) },
      { label: 'Poprzednia karta', accelerator: 'Ctrl+Shift+Tab', click: cycleTab(-1) },
      { type: 'separator' }, ...kontoKeys
    ] },
    { label: 'Nawigacja', submenu: [
      { label: 'Pasek adresu', accelerator: 'CmdOrCtrl+L', click: focusUrl },
      { label: 'Odśwież', accelerator: 'F5', click: onWC((wc) => wc.reload()) },
      hidden('CmdOrCtrl+R', onWC((wc) => wc.reload())),
      { label: 'Odśwież bez cache', accelerator: 'CmdOrCtrl+Shift+R', click: onWC((wc) => wc.reloadIgnoringCache()) },
      hidden('CmdOrCtrl+F5', onWC((wc) => wc.reloadIgnoringCache())),
      { label: 'Wstecz', accelerator: 'Alt+Left', click: onWC(goBack) },
      { label: 'Dalej', accelerator: 'Alt+Right', click: onWC(goForward) },
      { label: 'Narzędzia deweloperskie', accelerator: 'F12', click: onWC((wc) => wc.toggleDevTools()) },
      hidden('CmdOrCtrl+Shift+I', onWC((wc) => wc.toggleDevTools())),
      { type: 'separator' },
      { label: 'Powiększ', accelerator: 'CmdOrCtrl+=', click: onWC((wc) => wc.setZoomLevel(wc.getZoomLevel() + 0.5)) },
      hidden('CmdOrCtrl+Plus', onWC((wc) => wc.setZoomLevel(wc.getZoomLevel() + 0.5))),
      { label: 'Pomniejsz', accelerator: 'CmdOrCtrl+-', click: onWC((wc) => wc.setZoomLevel(wc.getZoomLevel() - 0.5)) },
      { label: 'Zoom 100%', accelerator: 'CmdOrCtrl+0', click: onWC((wc) => wc.setZoomLevel(0)) }
    ] },
    { label: 'Edycja', submenu: [
      { role: 'undo', label: 'Cofnij' }, { role: 'redo', label: 'Ponów' }, { type: 'separator' },
      { role: 'cut', label: 'Wytnij' }, { role: 'copy', label: 'Kopiuj' }, { role: 'paste', label: 'Wklej' },
      { role: 'selectAll', label: 'Zaznacz wszystko' }
    ] }
  ]));
}

function focusUrl() {
  // nowa karta przy pierwszym ladowaniu potrafi "zabrac" fokus - dlatego ustawiamy go jeszcze raz chwile pozniej
  const go = () => { sidebar.webContents.focus(); toSidebar('focus-url'); };
  go();
  setTimeout(go, 150);
}

// ================= start =================
app.whenReady().then(() => {
  configPath = path.join(app.getPath('userData'), 'fms.json');
  const cfg = loadConfig();
  engine = ENGINES[cfg.engine] ? cfg.engine : null;

  win = new BrowserWindow({
    width: 1400, height: 880, minWidth: 700, minHeight: 450,
    title: 'FMS', backgroundColor: '#0b0c10',
    icon: path.join(__dirname, 'build', 'icon.png'),
    titleBarStyle: 'hidden',          // bez systemowego paska - wlasne przyciski okna w ui/frame.html
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true }
  });
  win.loadFile(path.join(__dirname, 'ui', 'frame.html'));

  sidebar = new WebContentsView({ webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true } });
  sidebar.setBackgroundColor('#00000000');   // przezroczysty - poswiata z ramki przechodzi pod paskiem
  sidebar.webContents.loadFile(path.join(__dirname, 'ui', 'sidebar.html'));
  win.contentView.addChildView(sidebar);
  buildMenu();

  konta = cfg.konta.map((k) => ({
    id: k.id, name: k.name, color: k.color, collapsed: !!k.collapsed, activeTab: k.activeTab,
    tabs: (k.tabs && k.tabs.length ? k.tabs : [{ id: uid('t'), url: NEWTAB, title: 'Nowa karta' }])
      .map((t) => ({ id: t.id || uid('t'), url: (t.url === 'fms://witaj' ? WELCOME : t.url) || NEWTAB, title: t.title || '', favicon: '', loading: false, view: null }))
  }));
  activate(getKonto(cfg.activeKonto) ? cfg.activeKonto : konta[0].id);
  if (!engine) showOnboarding();                      // pierwszy start: najpierw wybor wyszukiwarki

  win.on('resize', () => { layout(); push(); });
  win.on('close', () => save(true));
  win.on('maximize', push);
  win.on('unmaximize', push);

  const on = (ch, fn) => ipcMain.on(ch, (_e, ...a) => fn(...a));
  on('ui-ready', push);
  on('set-engine', setEngine);
  on('settings-menu', settingsMenu);
  on('confirm-delete', (typed) => {
    if (!pendingDelete || String(typed || '').toUpperCase() !== pendingDelete.code) return;   // kod sprawdzany tez tutaj
    const id = pendingDelete.id;
    closeModal();
    reallyDeleteKonto(id);
  });
  on('confirm-cancel', closeModal);
  on('activate', activate);
  on('new-tab', (id) => newTab(id || activeKonto));
  on('close-tab', closeTab);
  on('new-konto', newKonto);
  on('toggle-collapse', (id) => { const k = getKonto(id); if (k) { k.collapsed = !k.collapsed; push(); save(); } });
  on('konto-menu', kontoMenu);
  on('rename-konto', (id, name) => {
    const k = getKonto(id); const clean = String(name || '').trim().slice(0, 32);
    if (k && clean) { k.name = clean; } push(); save();
  });
  on('navigate', (text) => {
    const t = curTab(); const url = toUrl(text);
    if (t && url) { ensureView(curKonto(), t).webContents.loadURL(url); t.view.webContents.focus(); }
  });
  on('back', () => { const wc = curWC(); if (wc) goBack(wc); });
  on('forward', () => { const wc = curWC(); if (wc) goForward(wc); });
  on('reload', () => { const wc = curWC(); if (wc) wc.reload(); });
  on('stop', () => { const wc = curWC(); if (wc) wc.stop(); });
  on('clear-data', () => clearKonto(activeKonto));
  on('devtools', () => { const wc = curWC(); if (wc) wc.toggleDevTools(); });
  on('win-min', () => win.minimize());
  on('win-max', () => (win.isMaximized() ? win.unmaximize() : win.maximize()));
  on('win-close', () => win.close());
});

app.on('window-all-closed', () => app.quit());
