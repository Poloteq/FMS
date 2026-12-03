// FMS - przegladarka z kontami. Kazde konto = osobne cookies/loginy, w srodku dowolne karty.
const { app, BrowserWindow, WebContentsView, ipcMain, session, Menu, clipboard, nativeTheme, shell, net, screen, webContents, dialog } = require('electron');
const path = require('path');
const os = require('os');
const { spawn } = require('child_process');
const { pathToFileURL } = require('url');
const crypto = require('crypto');
const fs = require('fs');
const I18N = require('./ui/i18n.js');
const createExtensions = require('./extensions.js');

app.setName('FMS');
nativeTheme.themeSource = 'dark';

// ---- wymiary (musza pasowac do ui/*.css) ----
const TOP = 40;      // gorny pasek (tytul + przyciski okna)
const SB = 272;      // szerokosc paska bocznego
const GAP = 8;       // odstep wokol strony
const RADIUS = 10;   // zaokraglenie strony
const REPO = 'Poloteq/FMS';   // skad brac aktualizacje (GitHub Releases)

// ---- wyszukiwarki ----
const ENGINES = {
  brave:      { name: 'Brave Search', short: 'Brave',      home: 'https://search.brave.com',  search: 'https://search.brave.com/search?q=' },
  duckduckgo: { name: 'DuckDuckGo',   short: 'DuckDuckGo', home: 'https://duckduckgo.com',    search: 'https://duckduckgo.com/?q=' },
  google:     { name: 'Google',       short: 'Google',     home: 'https://www.google.com',    search: 'https://www.google.com/search?q=' },
  startpage:  { name: 'Startpage',    short: 'Startpage',  home: 'https://www.startpage.com', search: 'https://www.startpage.com/sp/search?query=' },
  ecosia:     { name: 'Ecosia',       short: 'Ecosia',     home: 'https://www.ecosia.org',    search: 'https://www.ecosia.org/search?q=' }
};
const COLORS = ['#ff6b2c', '#3d8bff', '#2fd27a', '#a46bff', '#ffcc33', '#22d3c5', '#ff4f9a', '#ff4545'];

let engine = null;     // null = jeszcze nie wybrano -> ekran pierwszego uruchomienia
let lang = null;       // 'pl' | 'en' | null
const eng = () => ENGINES[engine] || ENGINES.google;
const L = () => lang || sysLang();
const sysLang = () => (/^pl/i.test(app.getLocale()) ? 'pl' : 'en');
const t = (key, vars) => I18N.t(L(), key, vars);

const NEWTAB = 'fms://nowa';                          // "strona glowna wybranej wyszukiwarki"
const WELCOME_BASE = pathToFileURL(path.join(__dirname, 'ui', 'welcome.html')).href;
const welcomeUrl = () => `${WELCOME_BASE}?lang=${L()}&v=${app.getVersion()}`;
const isWelcome = (u) => typeof u === 'string' && u.startsWith(WELCOME_BASE);
const disp = (u) => (isWelcome(u) ? (L() === 'pl' ? 'fms://witaj' : 'fms://welcome') : u);
const fromDisp = (u) => (/^fms:\/\/(witaj|welcome|pomoc|help)/i.test(u || '') ? welcomeUrl() : u);

// Bez "Electron" w user-agencie - strony widza zwykle Chrome
app.userAgentFallback = app.userAgentFallback.replace(/\s?(Electron|FMS|fms)\/\S+/gi, '');

let win, sidebar, onboarding = null, modal = null, findView = null, dlView = null, menuView = null, extView = null, extModal = null;
let exts = null;            // rozszerzenia Chrome (extensions.js)
let extCfg = { disabled: [], unpacked: [] };
let extOpen = false, extClosedAt = 0, extHeight = 260;
let extInstallResolve = null;
let pending = null;        // { mode: 'delete'|'clear', id, code } - akcja czekajaca na przepisanie kodu
let konta = [];            // { id, name, color, collapsed, activeTab, temp, pins: [{url,title,favicon}], tabs: [{ id, url, title, favicon, loading, audible, view }] }
let activeKonto = null;
let split = null;          // { L: {k, t}, R: {k, t} } - podzielony widok
let findOpen = false;
let dlOpen = false;
let dlClosedAt = 0;
let dlHeight = 200;       // wysokosc panelu Pobrane (zglaszana przez sam panel)       // klik w przycisk Pobrane zaraz po zamknieciu panelu nie otwiera go ponownie
let downloads = [];        // { id, name, path, received, total, state, konto, color }
const dlItems = new Map(); // id -> DownloadItem
let update = null;         // { version, url, status, progress }
// ---- zoom: domyslny dla wszystkich stron + zapamietany dla kazdej strony osobno ----
const ZSTEPS = [30, 50, 60, 67, 70, 75, 80, 90, 100, 110, 125, 150, 175, 200, 250, 300];
let zoomDefault = 70;      // %
let zoomMap = {};          // host -> %
// ---- pelny ekran filmow ----
let fsMode = 'screen';     // 'screen' = caly monitor, 'window' = w obszarze strony
let full = null;           // { k, t, screen, wasFull } - film w pelnym ekranie
let configPath;
let quitting = false;      // zamykanie aplikacji: niszczone karty nie sa juz "zamykane" ani zapisywane
const dead = () => quitting || !win || win.isDestroyed();

const uid = (p) => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const getKonto = (id) => konta.find((k) => k.id === id);
const getTab = (k, id) => k && k.tabs.find((x) => x.id === id);
const curKonto = () => getKonto(activeKonto);
const curTab = () => { const k = curKonto(); return k && getTab(k, k.activeTab); };
const curWC = () => { const x = curTab(); return x && x.view ? x.view.webContents : null; };
const partitionOf = (k) => (k.temp ? 'temp-' + k.id : 'persist:' + k.id);   // tymczasowe = tylko w pamieci
const alive = (wc) => wc && !wc.isDestroyed();

// ================= zapis / odczyt =================
function defaultConfig() {
  const list = [1, 2, 3].map((n) => ({
    id: 'konto' + n, name: I18N.t(sysLang(), 'accountN', { n }), color: COLORS[n - 1], collapsed: false, pins: [],
    tabs: [{ id: uid('t'), url: n === 1 ? 'fms://witaj' : NEWTAB, title: '' }]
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
  const saved = konta.filter((k) => !k.temp);                      // tymczasowe konta nie sa zapisywane
  const act = getKonto(activeKonto);
  return {
    activeKonto: act && !act.temp ? activeKonto : (saved[0] && saved[0].id), engine, lang, zoomDefault, zoomMap, fsMode, extensions: extCfg,
    konta: saved.map((k) => ({
      id: k.id, name: k.name, color: k.color, collapsed: k.collapsed, activeTab: k.activeTab, pins: k.pins,
      tabs: k.tabs.map((x) => ({ id: x.id, url: disp(x.url), title: x.title }))
    }))
  };
}

let saveTimer;
function save(now = false) {
  clearTimeout(saveTimer);
  if (quitting) return;                               // stan zapisany przy zamykaniu jest ostateczny
  const write = () => { try { fs.writeFileSync(configPath, JSON.stringify(configData(), null, 2)); } catch (e) { console.error(e); } };
  if (now) write(); else saveTimer = setTimeout(write, 500);
}

// ================= stan dla interfejsu =================
function navInfo(wc) {
  if (!alive(wc)) return { canBack: false, canForward: false };
  const h = wc.navigationHistory;
  return { canBack: h ? h.canGoBack() : wc.canGoBack(), canForward: h ? h.canGoForward() : wc.canGoForward() };
}

function pageArea() {
  const [W, H] = win.getContentSize();
  const x = SB + 2;
  return { x, y: TOP, width: Math.max(0, W - x - GAP), height: Math.max(0, H - TOP - GAP) };
}

// Prostokaty stron: jedna albo dwie (podzielony widok)
function panes() {
  const a = pageArea();
  const cur = curTab();
  if (!split) return [{ ref: cur && { k: activeKonto, t: cur.id }, rect: a, active: true }];
  const w = Math.floor((a.width - GAP) / 2);
  const side = activeSide();
  return [
    { ref: split.L, rect: { x: a.x, y: a.y, width: w, height: a.height }, active: side === 'L' },
    { ref: split.R, rect: { x: a.x + w + GAP, y: a.y, width: a.width - w - GAP, height: a.height }, active: side === 'R' }
  ];
}

function activeSide() {
  if (!split) return null;
  const k = curKonto();
  return split.R.k === activeKonto && split.R.t === (k && k.activeTab) ? 'R' : 'L';
}

function dlSummary() {
  const act = downloads.filter((d) => d.state === 'progressing');
  const rec = act.reduce((s, d) => s + d.received, 0), tot = act.reduce((s, d) => s + (d.total || 0), 0);
  return { count: downloads.length, active: act.length, progress: tot ? rec / tot : 0 };
}

function buildState() {
  const x = curTab();
  return {
    lang: L(), activeKonto, engine, engineName: eng().short, maximized: win.isMaximized(), radius: RADIUS, sb: SB, top: TOP,
    version: app.getVersion(), split: !!split, dl: dlSummary(), dlOpen, update,
    ext: extState(), extOpen,
    zoom: curZoom(), zoomDefault, fs: !!full, fsScreen: !!(full && full.screen),
    panes: panes().map((p) => { const k = p.ref && getKonto(p.ref.k); return { rect: p.rect, active: p.active, color: k ? k.color : '#ff6b2c' }; }),
    nav: { url: x ? disp(x.url) : '', title: x ? x.title : '', loading: !!(x && x.loading), ...navInfo(curWC()) },
    konta: konta.map((k) => ({
      id: k.id, name: k.name, color: k.color, collapsed: k.collapsed, activeTab: k.activeTab, temp: !!k.temp, pins: k.pins,
      tabs: k.tabs.map((y) => ({
        id: y.id, url: disp(y.url), title: y.title || (isWelcome(y.url) ? t('welcomeTitle') : ''), favicon: y.favicon || '',
        loading: !!y.loading, audible: !!y.audible, muted: !!(y.view && alive(y.view.webContents) && y.view.webContents.isAudioMuted()),
        split: !!(split && [split.L, split.R].some((r) => r.k === k.id && r.t === y.id))
      }))
    }))
  };
}

let pushTimer;
function push() {
  if (pushTimer) return;
  pushTimer = setTimeout(() => {
    pushTimer = null;
    if (dead()) return;
    const s = buildState();
    for (const wc of [win.webContents, sidebar && sidebar.webContents]) if (alive(wc)) wc.send('state', s);
  }, 16);
}
const toSidebar = (ch, ...a) => { if (!dead() && sidebar && alive(sidebar.webContents)) sidebar.webContents.send(ch, ...a); };
const toast = (msg) => { if (!dead() && alive(win.webContents)) win.webContents.send('toast', msg); };

function makeView(file, bg = '#00000000') {
  const v = new WebContentsView({ webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true } });
  v.setBackgroundColor(bg);
  v.webContents.loadFile(path.join(__dirname, 'ui', file));
  return v;
}
const raise = (v) => { if (v) win.contentView.addChildView(v); };   // dodanie istniejacego widoku = na wierzch
function raiseOverlays() { raise(sidebar); raise(findView); raise(dlView); raise(extView); raise(onboarding); raise(modal); raise(extModal); raise(menuView); }

// ================= karty =================
function toUrl(text) {
  const s = String(text || '').trim();
  if (!s) return null;
  if (/^fms:\/\/(witaj|pomoc|welcome|help)/i.test(s)) return welcomeUrl();
  if (/^(https?|file|about|chrome|view-source):/i.test(s)) return s;
  if (/^(localhost|127\.0\.0\.1|\[::1\]|192\.168\.|10\.)/i.test(s)) return 'http://' + s;
  if (!/\s/.test(s) && /\.[a-z]{2,}(:\d+)?(\/|$|\?|#)/i.test(s)) return 'https://' + s;
  return eng().search + encodeURIComponent(s);
}

const hookedSessions = new Set();
function hookSession(ses) {
  if (hookedSessions.has(ses)) return;
  hookedSessions.add(ses);
  ses.on('will-download', onDownload);
}

function ensureView(k, x) {
  if (x.view) return x.view;
  const partition = partitionOf(k);
  if (exts) exts.forKonto(k, partition);           // API rozszerzen w sesji konta - przed pierwsza karta
  x.view = new WebContentsView({ webPreferences: { partition, contextIsolation: true, sandbox: true } });
  if (typeof x.view.setBorderRadius === 'function') x.view.setBorderRadius(RADIUS);
  x.view.setBackgroundColor('#ffffff');
  const wc = x.view.webContents;
  hookSession(wc.session);
  if (exts && !k.temp) exts.addTab(wc, wc.session);

  wc.setWindowOpenHandler(({ url, disposition }) => {
    if (disposition === 'new-window') {        // prawdziwe okienko (np. logowanie) - te same cookies
      return { action: 'allow', overrideBrowserWindowOptions: {
        width: 520, height: 700, autoHideMenuBar: true, backgroundColor: '#ffffff',
        webPreferences: { partition, contextIsolation: true, sandbox: true } } };
    }
    newTab(k.id, url, disposition !== 'background-tab');   // "w nowej karcie" -> nowa karta w TYM koncie
    return { action: 'deny' };
  });

  const onNav = () => { x.url = wc.getURL(); push(); save(); };
  wc.on('did-navigate', onNav);
  wc.on('did-navigate-in-page', onNav);
  wc.on('page-title-updated', (_e, title) => { x.title = title; push(); save(); });
  wc.on('page-favicon-updated', (_e, icons) => { x.favicon = icons[0] || ''; push(); });
  wc.on('did-start-loading', () => { x.loading = true; push(); });
  wc.on('did-stop-loading', () => {
    x.loading = false; push();
    if (!k.temp) wc.session.cookies.flushStore().catch(() => {});   // zapisz cookies na dysk od razu
  });
  wc.on('did-fail-load', (_e, code, desc, _url, isMain) => { if (isMain && code !== -3) { x.title = t('error', { e: desc }); push(); } });
  wc.on('audio-state-changed', (e) => { x.audible = !!(e && e.audible); push(); });
  wc.on('context-menu', (_e, p) => contextMenu(k, x, p));
  wc.on('did-navigate', () => applyZoom(wc));
  wc.on('zoom-changed', (_e, dir) => { if (wc === curWC()) changeZoom(dir === 'in' ? 1 : -1); });   // Ctrl + kolko myszy
  wc.on('enter-html-full-screen', () => enterFs(k, x));
  wc.on('leave-html-full-screen', () => leaveFs());
  wc.on('focus', () => {                        // klik w druga polowe podzielonego widoku = ta karta aktywna
    if (split && !(activeKonto === k.id && k.activeTab === x.id) && [split.L, split.R].some((r) => r.k === k.id && r.t === x.id)) activate(k.id, x.id);
  });
  wc.on('found-in-page', (_e, r) => { if (findView && alive(findView.webContents)) findView.webContents.send('find-result', { active: r.activeMatchOrdinal, total: r.matches }); });

  win.contentView.addChildView(x.view);
  x.view.setVisible(false);
  raiseOverlays();
  wc.loadURL(x.url === NEWTAB || !x.url ? eng().home : x.url);
  return x.view;
}

function destroyView(x) {
  if (!x.view) return;
  try { win.contentView.removeChildView(x.view); } catch {}
  try { x.view.webContents.close(); } catch {}
  x.view = null;
}

function show() {
  if (dead()) return;
  const vis = new Set(panes().map((p) => p.ref && `${p.ref.k}/${p.ref.t}`));
  for (const k of konta) for (const x of k.tabs) if (x.view) x.view.setVisible(vis.has(`${k.id}/${x.id}`));
  layout();
  push();
}

function layout() {
  if (dead()) return;
  const [W, H] = win.getContentSize();
  sidebar.setBounds({ x: 0, y: 0, width: SB, height: H });
  if (onboarding) onboarding.setBounds({ x: 0, y: TOP, width: W, height: H - TOP });
  if (modal) modal.setBounds({ x: 0, y: 0, width: W, height: H });
  const ps = panes();
  for (const p of ps) {
    const k = p.ref && getKonto(p.ref.k); const x = k && getTab(k, p.ref.t);
    if (x && x.view) x.view.setBounds(p.rect);
  }
  if (full && full.screen) {                              // film na caly monitor: ta jedna strona na calosc okna
    const fk = getKonto(full.k); const fx = fk && getTab(fk, full.t);
    if (fx && fx.view) { fx.view.setBounds({ x: 0, y: 0, width: W, height: H }); }
  }
  const ap = ps.find((p) => p.active) || ps[0];
  if (findView) {
    const w = Math.min(420, ap.rect.width - 10);
    findView.setBounds({ x: ap.rect.x + ap.rect.width - w - 4, y: ap.rect.y, width: w, height: 72 });
  }
  if (menuView) menuView.setBounds({ x: 0, y: 0, width: W, height: H });
  if (extView) extView.setBounds({ x: W - 470, y: TOP - 14, width: 470, height: Math.min(extHeight, H - TOP) });
  if (extModal) extModal.setBounds({ x: 0, y: 0, width: W, height: H });
  if (dlView) dlView.setBounds({ x: W - 440, y: TOP - 14, width: 440, height: Math.min(dlHeight, H - TOP) });
}

function activate(kontoId, tabId) {
  if (dead()) return;
  const k = getKonto(kontoId);
  if (!k) return;
  const target = tabId && getTab(k, tabId) ? tabId : (getTab(k, k.activeTab) ? k.activeTab : k.tabs[0].id);
  if (split) {                                          // podzielony widok: podmien aktywna polowe
    const side = activeSide();
    const other = side === 'L' ? 'R' : 'L';
    const inOther = split[other].k === k.id && split[other].t === target;
    if (!inOther) split[side] = { k: k.id, t: target };
  }
  k.activeTab = target;
  activeKonto = k.id;
  if (split && split.L.k === split.R.k && split.L.t === split.R.t) split = null;
  if (findOpen) closeFind();
  if (full) exitPageFs();
  for (const p of panes()) { const kk = getKonto(p.ref.k); const xx = kk && getTab(kk, p.ref.t); if (xx) ensureView(kk, xx); }
  const x = curTab();
  ensureView(k, x);
  show();
  x.view.webContents.focus();
  if (exts && !k.temp) exts.selectTab(x.view.webContents, x.view.webContents.session);
  save();
}

function newTab(kontoId, url = NEWTAB, focus = true) {
  if (dead()) return null;
  const k = getKonto(kontoId);
  if (!k) return;
  const x = { id: uid('t'), url, title: '' };
  const i = k.tabs.findIndex((y) => y.id === k.activeTab);
  k.tabs.splice(i + 1, 0, x);
  k.collapsed = false;
  if (focus) {
    activate(k.id, x.id);
    if (url === NEWTAB) focusUrl();
  } else { ensureView(k, x); push(); save(); }
  return x;
}

function closeTab(kontoId, tabId) {
  if (dead()) return;
  const k = getKonto(kontoId);
  if (!k) return;
  const i = k.tabs.findIndex((x) => x.id === tabId);
  if (i < 0) return;
  if (split && [split.L, split.R].some((r) => r.k === kontoId && r.t === tabId)) split = null;
  const wasActive = k.activeTab === tabId;
  k.tabs[i].closing = true;                         // rozszerzenia nie zamkna jej drugi raz
  destroyView(k.tabs[i]);
  k.tabs.splice(i, 1);
  if (!k.tabs.length) k.tabs.push({ id: uid('t'), url: NEWTAB, title: '' });   // konto nigdy nie jest puste
  if (wasActive) k.activeTab = k.tabs[Math.min(i, k.tabs.length - 1)].id;
  if (k.id === activeKonto) activate(k.id); else { show(); save(); }
}

// Strona powitalna w aktualnym koncie: jesli juz jest otwarta - przelacz na nia, zamiast otwierac kolejna
function openWelcome() {
  const k = curKonto();
  if (!k) return;
  const existing = k.tabs.find((x) => isWelcome(x.url));
  if (existing) activate(k.id, existing.id); else newTab(k.id, welcomeUrl());
}

function openSplit(kontoId, tabId) {
  const cur = curTab();
  if (!cur || (kontoId === activeKonto && tabId === cur.id)) return;
  const k = getKonto(kontoId); const x = getTab(k, tabId);
  if (!x) return;
  split = { L: { k: activeKonto, t: cur.id }, R: { k: kontoId, t: tabId } };
  ensureView(k, x);
  activate(kontoId, tabId);
}

function endSplit() { split = null; show(); const wc = curWC(); if (wc) wc.focus(); }

// ================= konta =================
function newKonto(temp = false) {
  let n = 1;
  const base = temp ? t('tempAcc') : null;
  const nameOf = (i) => (temp ? `${base} ${i}` : t('accountN', { n: i }));
  while (konta.some((k) => k.name === nameOf(n))) n++;
  const used = new Set(konta.map((k) => k.color));
  const color = COLORS.find((c) => !used.has(c)) || COLORS[konta.length % COLORS.length];
  const x = { id: uid('t'), url: NEWTAB, title: '' };
  const k = { id: uid(temp ? 'tmp' : 'k'), name: nameOf(n), color, collapsed: false, temp, pins: [], tabs: [x], activeTab: x.id };
  konta.push(k);
  activate(k.id);
  if (temp) focusUrl(); else toSidebar('start-rename', k.id);   // tymczasowe: od razu pisz adres
}

function clearKonto(id) { openConfirm('clear', id); }

async function doClearKonto(id) {
  const k = getKonto(id);
  if (!k) return;
  const ses = session.fromPartition(partitionOf(k));
  await ses.clearStorageData(); await ses.clearCache(); await ses.clearAuthCache();
  for (const x of k.tabs) if (x.view) x.view.webContents.reloadIgnoringCache();
  toast(t('cleared', { name: k.name }));
}

// Usuwanie konta i czyszczenie danych: okno z kodem do przepisania (ui/confirm.html)
const CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';   // bez mylacych 0/O, 1/I/L
const makeCode = () => Array.from({ length: 5 }, () => CODE_CHARS[crypto.randomInt(CODE_CHARS.length)]).join('');

function deleteKonto(id) {
  const k = getKonto(id);
  if (!k) return;
  if (k.temp) { removeKonto(id, t('tempClosed')); return; }   // tymczasowe: bez kodu
  openConfirm('delete', id);
}

function openConfirm(mode, id) {
  const k = getKonto(id);
  if (!k || modal) return;
  pending = { mode, id, code: makeCode() };
  modal = makeView('confirm.html');
  modal.webContents.once('did-finish-load', () => {
    if (!modal) return;
    modal.webContents.send('confirm-data', { mode, lang: L(), name: k.name, color: k.color, tabs: k.tabs.length, code: pending.code });
    modal.webContents.focus();
  });
  raise(modal);
  layout();
}

// Zamykanie widoku z opoznieniem - nie niszczymy strony w trakcie obslugi jej wlasnego klikniecia/klawisza
function disposeView(v) {
  if (!v) return;
  try { win.contentView.removeChildView(v); } catch {}
  setTimeout(() => { try { v.webContents.close(); } catch {} }, 60);
}

function closeModal() {
  if (!modal) return;
  disposeView(modal);
  modal = null;
  pending = null;
  const wc = curWC(); if (wc) wc.focus();
}

async function removeKonto(id, msg) {
  const k = getKonto(id);
  if (!k) return;
  if (split && [split.L, split.R].some((r) => r.k === id)) split = null;
  k.tabs.forEach(destroyView);
  const ses = session.fromPartition(partitionOf(k));
  await ses.clearStorageData().catch(() => {}); await ses.clearCache().catch(() => {});
  konta = konta.filter((x) => x.id !== id);
  if (!konta.length) { newKonto(); return; }
  if (activeKonto === id) activate(konta[0].id); else { show(); save(); }
  toast(msg);
}

function kontoMenu(id, at) {
  const k = getKonto(id);
  if (!k) return;
  const names = I18N.t(L(), 'colors');
  popupMenu([
    { label: t('newTab'), icon: 'plus', accel: 'Ctrl+T', click: () => newTab(id) },
    { label: t('rename'), icon: 'pencil', click: () => toSidebar('start-rename', id) },
    { label: t('color'), icon: 'palette', submenu: COLORS.map((c, i) => ({
      label: names[i], type: 'radio', color: c, checked: k.color === c, click: () => { k.color = c; push(); save(); } })) },
    { type: 'separator' },
    { label: t('clearDataMenu'), icon: 'brush-cleaning', warn: true, click: () => clearKonto(id) },
    k.temp ? { label: t('closeTemp'), icon: 'x', danger: true, click: () => deleteKonto(id) }
      : { label: t('deleteAccount'), icon: 'trash-2', danger: true, click: () => deleteKonto(id) }
  ], at);
}

function tabMenu(kontoId, tabId, at) {
  const k = getKonto(kontoId); const x = getTab(k, tabId);
  if (!x) return;
  const wc = x.view && alive(x.view.webContents) ? x.view.webContents : null;
  const isCur = kontoId === activeKonto && tabId === k.activeTab;
  popupMenu([
    { label: t('openSplit'), icon: 'columns-2', enabled: !isCur, click: () => openSplit(kontoId, tabId) },
    { label: wc && wc.isAudioMuted() ? t('unmuteTab') : t('muteTab'), icon: wc && wc.isAudioMuted() ? 'volume-2' : 'volume-x', enabled: !!wc, click: () => toggleMute(kontoId, tabId) },
    { label: t('pinSite'), icon: 'pin', enabled: !!x.url && x.url !== NEWTAB && !isWelcome(x.url), click: () => pinSite(k, x) },
    { label: t('duplicate'), icon: 'copy', click: () => newTab(kontoId, x.url) },
    { type: 'separator' },
    { label: t('closeTabM'), icon: 'x', accel: 'Ctrl+W', click: () => closeTab(kontoId, tabId) }
  ], at);
}

function toggleMute(kontoId, tabId) {
  const k = getKonto(kontoId); const x = getTab(k, tabId);
  if (!x || !x.view) return;
  const wc = x.view.webContents;
  wc.setAudioMuted(!wc.isAudioMuted());
  push();
}

function pinSite(k, x) {
  if (k.pins.some((p) => p.url === x.url)) return;
  k.pins.push({ url: x.url, title: x.title || x.url, favicon: x.favicon || '' });
  push(); save();
}

function openPin(kontoId, i) {
  const k = getKonto(kontoId); const p = k && k.pins[i];
  if (!p) return;
  let host = '';
  try { host = new URL(p.url).host; } catch {}
  const existing = k.tabs.find((x) => { try { return new URL(x.url).host === host; } catch { return false; } });
  if (existing) activate(k.id, existing.id); else newTab(k.id, p.url);
}

function pinMenu(kontoId, i, at) {
  const k = getKonto(kontoId);
  if (!k || !k.pins[i]) return;
  popupMenu([{ label: t('unpin'), icon: 'pin-off', click: () => { k.pins.splice(i, 1); push(); save(); } }], at);
}

function moveTab(kontoId, tabId, to) {
  const k = getKonto(kontoId);
  const i = k ? k.tabs.findIndex((x) => x.id === tabId) : -1;
  if (i < 0) return;
  const [x] = k.tabs.splice(i, 1);
  k.tabs.splice(Math.max(0, Math.min(to > i ? to - 1 : to, k.tabs.length)), 0, x);
  push(); save();
}

function moveKonto(kontoId, to) {
  const i = konta.findIndex((k) => k.id === kontoId);
  if (i < 0) return;
  const [k] = konta.splice(i, 1);
  konta.splice(Math.max(0, Math.min(to > i ? to - 1 : to, konta.length)), 0, k);
  push(); save();
}

// ================= zoom =================
const hostOf = (wc) => { try { const u = new URL(wc.getURL()); return u.protocol === 'file:' ? 'fms' : u.host; } catch { return ''; } };
const zoomFor = (h) => (zoomMap[h] != null ? zoomMap[h] : zoomDefault);
function curZoom() { const wc = curWC(); return wc ? zoomFor(hostOf(wc)) : zoomDefault; }
function applyZoom(wc) { if (alive(wc)) wc.setZoomFactor(zoomFor(hostOf(wc)) / 100); }
function applyZoomAll() { for (const k of konta) for (const x of k.tabs) if (x.view) applyZoom(x.view.webContents); }
function setZoom(p) {
  const wc = curWC();
  if (!wc) return;
  const h = hostOf(wc);
  if (p === zoomDefault) delete zoomMap[h]; else zoomMap[h] = p;
  for (const k of konta) for (const x of k.tabs) if (x.view && hostOf(x.view.webContents) === h) applyZoom(x.view.webContents);
  win.webContents.send('zoom-pill', p);
  push(); save();
}
function changeZoom(dir) {
  const cur = curZoom();
  const next = dir > 0 ? ZSTEPS.find((z) => z > cur) : [...ZSTEPS].reverse().find((z) => z < cur);
  if (next) setZoom(next);
}
function setZoomDefault(p) { zoomDefault = p; applyZoomAll(); push(); save(); toast(t('zoomPill', { p })); }

// ================= pelny ekran filmow =================
function enterFs(k, x) {
  full = { k: k.id, t: x.id, screen: fsMode === 'screen', wasFull: win.isFullScreen() };
  if (full.screen) goScreenFs();
  push();
}
function goScreenFs() {
  const k = getKonto(full.k); const x = k && getTab(k, full.t);
  if (!x || !x.view) return;
  full.screen = true;
  if (typeof x.view.setBorderRadius === 'function') x.view.setBorderRadius(0);
  raise(x.view);                                      // nad paskiem bocznym
  if (!win.isFullScreen()) win.setFullScreen(true);
  layout(); push();
}
function leaveFs() {
  if (!full) return;
  const k = getKonto(full.k); const x = k && getTab(k, full.t);
  const wasScreen = full.screen, wasFull = full.wasFull;
  full = null;
  if (x && x.view && typeof x.view.setBorderRadius === 'function') x.view.setBorderRadius(RADIUS);
  if (wasScreen && !wasFull && win.isFullScreen()) win.setFullScreen(false);
  raiseOverlays();
  layout(); push();
}
function exitPageFs() {
  const k = full && getKonto(full.k); const x = k && getTab(k, full.t);
  if (x && x.view) x.view.webContents.executeJavaScript('document.fullscreenElement && document.exitFullscreen()').catch(() => {});
  leaveFs();
}
function toggleWindowFs() { if (full) exitPageFs(); else win.setFullScreen(!win.isFullScreen()); }

// ================= rozszerzenia Chrome =================
function extCtx() {
  return {
    win: () => win,
    getConfig: () => extCfg,
    setConfig: (patch) => { extCfg = { ...extCfg, ...patch }; save(); },
    getKontoBySession: (ses) => konta.find((k) => !k.temp && session.fromPartition(partitionOf(k)) === ses),
    createTab: (k, url, active) => { const x = newTab(k.id, url, active); return x && x.view ? x.view.webContents : null; },
    findTabByWC: (wc) => {
      if (dead()) return null;                          // przy zamykaniu FMS karty znikaja same - nic nie robimy
      for (const k of konta) for (const x of k.tabs) if (!x.closing && x.view && x.view.webContents === wc) return { k, x };
      return null;
    },
    activate, closeTab,
    confirmInstall,
    onChange: () => { if (!dead()) pushExt(); }
  };
}
const extTargetKonto = () => { const k = curKonto(); return k && !k.temp ? k : (konta.find((x) => !x.temp) || k); };
function extState() {
  const k = curKonto(); const wc = curWC();
  return { available: !!(k && !k.temp), partition: k && !k.temp ? partitionOf(k) : '', tabId: wc ? wc.id : -1 };
}

let extTimer;
function pushExt() {
  if (extTimer) return;
  extTimer = setTimeout(() => {
    extTimer = null;
    push();
    if (extView && alive(extView.webContents)) extView.webContents.send('ext-state', { lang: L(), list: exts.list(), temp: !!(curKonto() || {}).temp, konto: (extTargetKonto() || {}).name || '' });
  }, 120);
}

function toggleExtPanel(force) {
  const open = typeof force === 'boolean' ? force : !extOpen;
  if (open && !extView) {
    extView = makeView('extensions.html');
    extView.webContents.once('did-finish-load', () => { pushExt(); if (extOpen) extView.webContents.focus(); });
  }
  extOpen = open;
  if (extView) {
    extView.setVisible(open);
    if (open) { raise(extView); extView.webContents.focus(); pushExt(); }
  }
  layout(); push();
}

async function pickUnpacked() {
  toggleExtPanel(false);
  const r = await dialog.showOpenDialog(win, { properties: ['openDirectory'], title: t('extUnpacked') });
  if (r.canceled || !r.filePaths[0]) return;
  const ok = await exts.addUnpacked(r.filePaths[0]);
  toast(ok ? t('extAdded') : t('extBadFolder'));
}

// Potwierdzenie instalacji ze sklepu - wlasne okno FMS zamiast systemowego
function confirmInstall(d) {
  if (extModal || extInstallResolve) return Promise.resolve(false);
  return new Promise((resolve) => {
    extInstallResolve = resolve;
    const m = d.manifest || {};
    const perms = [...(m.permissions || []), ...(m.host_permissions || []),
      ...((m.content_scripts || []).flatMap((c) => c.matches || []))].filter((v, i, a) => typeof v === 'string' && a.indexOf(v) === i);
    extModal = makeView('extinstall.html');
    extModal.webContents.once('did-finish-load', () => {
      if (!extModal) return;
      extModal.webContents.send('ext-install', { lang: L(), name: d.localizedName || m.name || '', icon: d.icon && !d.icon.isEmpty() ? d.icon.toDataURL() : '', perms });
      extModal.webContents.focus();
    });
    raise(extModal);
    layout();
  });
}
function answerInstall(ok) {
  if (extModal) { disposeView(extModal); extModal = null; }
  const r = extInstallResolve; extInstallResolve = null;
  if (r) r(ok);
  if (ok) toast(t('extInstalling'));
  const wc = curWC(); if (wc) wc.focus();
}

// ================= szukanie na stronie (Ctrl+F) =================
function openFind() {
  const wc = curWC();
  if (!wc) return;
  if (!findView) {
    findView = makeView('findbar.html');
    findView.webContents.once('did-finish-load', () => sendFindOpen());
  } else sendFindOpen();
  findOpen = true;
  raise(findView);
  findView.setVisible(true);
  layout();
}
function sendFindOpen() { if (findView) { findView.webContents.send('find-open', { lang: L() }); findView.webContents.focus(); } }
function closeFind() {
  findOpen = false;
  const stopAll = () => { for (const k of konta) for (const x of k.tabs) if (x.view && alive(x.view.webContents)) x.view.webContents.stopFindInPage('clearSelection'); };
  stopAll();
  setTimeout(stopAll, 200);   // spoznione wyniki ostatniego szukania nie podswietla strony ponownie
  if (findView) findView.setVisible(false);
  const wc = curWC(); if (wc) wc.focus();
}

// ================= pobieranie =================
function uniquePath(dir, name) {
  const ext = path.extname(name), base = path.basename(name, ext);
  let p = path.join(dir, name), n = 1;
  while (fs.existsSync(p)) p = path.join(dir, `${base} (${n++})${ext}`);
  return p;
}

function onDownload(_e, item, wc) {
  const owner = konta.find((k) => k.tabs.some((x) => x.view && x.view.webContents === wc)) || curKonto();
  const id = uid('d');
  const file = uniquePath(app.getPath('downloads'), item.getFilename() || 'download');
  item.setSavePath(file);                               // zapis od razu do Pobranych, bez okienka
  const d = { id, name: path.basename(file), path: file, received: 0, total: item.getTotalBytes(), state: 'progressing',
    konto: owner ? owner.name : '', color: owner ? owner.color : '#ff6b2c' };
  downloads.unshift(d);
  dlItems.set(id, item);
  item.on('updated', (_ev, state) => {
    d.received = item.getReceivedBytes(); d.total = item.getTotalBytes();
    d.state = state === 'interrupted' ? 'interrupted' : (item.isPaused() ? 'paused' : 'progressing');
    pushDl();
  });
  item.once('done', (_ev, state) => {
    d.received = item.getReceivedBytes();
    d.state = state;                                    // completed | cancelled | interrupted
    dlItems.delete(id);
    if (state === 'completed') toast(t('dlDone', { name: d.name }));
    pushDl();
  });
  pushDl();   // przycisk Pobrane u gory pokazuje postep; panel otwiera sie dopiero po kliknieciu
}

let dlTimer;
function pushDl() {
  if (dlTimer) return;
  dlTimer = setTimeout(() => {
    dlTimer = null;
    push();
    if (dlView && alive(dlView.webContents)) dlView.webContents.send('dl-state', { lang: L(), list: downloads });
  }, 120);
}

function toggleDownloads(force) {
  const open = typeof force === 'boolean' ? force : !dlOpen;
  if (open && !dlView) {
    dlView = makeView('downloads.html');
    dlView.webContents.once('did-finish-load', () => { pushDl(); if (dlOpen) dlView.webContents.focus(); });
  }
  dlOpen = open;
  if (dlView) {
    dlView.setVisible(open);
    if (open) { raise(dlView); dlView.webContents.focus(); pushDl(); }
  }
  layout(); push();
}

// ================= automatyczne aktualizacje (GitHub Releases) =================
const newer = (a, b) => {   // czy wersja a > b
  const pa = String(a).replace(/^v/, '').split('.').map(Number), pb = String(b).replace(/^v/, '').split('.').map(Number);
  for (let i = 0; i < 3; i++) { if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) > (pb[i] || 0); }
  return false;
};

// Najnowsze wydanie: najpierw API GitHuba, a gdy nie odpowie - przekierowanie /releases/latest -> /tag/vX.Y.Z
async function latestRelease() {
  try {
    const r = await net.fetch(`https://api.github.com/repos/${REPO}/releases/latest`, { headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'FMS' } });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const rel = await r.json();
    const asset = (rel.assets || []).find((x) => /\.exe$/i.test(x.name));
    if (rel.tag_name && asset) return { tag: rel.tag_name, url: asset.browser_download_url, page: rel.html_url };
  } catch { /* zapasowo nizej */ }
  const loc = await new Promise((res, rej) => {
    const req = net.request({ url: `https://github.com/${REPO}/releases/latest`, redirect: 'manual' });
    req.on('redirect', (_code, _m, url) => { res(url); req.abort(); });
    req.on('response', () => rej(new Error('no redirect')));
    req.on('error', rej);
    req.end();
  });
  const m = String(loc).match(/\/tag\/([^/?#]+)/);
  if (!m) throw new Error('no tag');
  return { tag: decodeURIComponent(m[1]), url: `https://github.com/${REPO}/releases/download/${m[1]}/FMS-Setup.exe`, page: loc };
}

async function checkUpdates(manual = false) {
  try {
    const rel = await latestRelease();
    if (newer(rel.tag, app.getVersion())) {
      if (!update || update.status === 'error') update = { version: rel.tag.replace(/^v/, ''), url: rel.url, page: rel.page, status: 'available', progress: 0 };
      push();
    } else if (manual) toast(t('upToDate', { v: app.getVersion() }));
  } catch (e) {
    if (manual) toast(t('updateErr'));
  }
}

async function installUpdate() {
  if (!update || update.status === 'downloading' || update.status === 'installing') return;
  if (process.platform !== 'win32') { newTab(activeKonto, update.page); return; }
  try {
    update.status = 'downloading'; update.progress = 0; push();
    const r = await net.fetch(update.url);
    if (!r.ok || !r.body) throw new Error('HTTP ' + r.status);
    const total = Number(r.headers.get('content-length')) || 0;
    const file = path.join(os.tmpdir(), `FMS-Setup-${update.version}.exe`);
    const out = fs.createWriteStream(file);
    const reader = r.body.getReader();
    let got = 0, last = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      out.write(Buffer.from(value));
      got += value.length;
      if (total && Date.now() - last > 150) { update.progress = got / total; last = Date.now(); push(); }
    }
    await new Promise((res, rej) => out.end((err) => (err ? rej(err) : res())));
    update.status = 'installing'; update.progress = 1; push();
    save(true);
    // cichy instalator: zamyka FMS, instaluje nowa wersje i sam ja uruchamia
    spawn(file, ['/S'], { detached: true, stdio: 'ignore' }).unref();
    setTimeout(() => app.quit(), 700);
  } catch (e) {
    update.status = 'error'; push();
  }
}

// ================= ustawienia (ikona obok logo) =================
function settingsMenu(at) {
  popupMenu([
    { label: t('searchEngine'), icon: 'search', submenu: Object.entries(ENGINES).map(([id, e]) => ({
      label: e.name, type: 'radio', checked: engine === id,
      click: () => { setEngine(id); toast(t('engineSet', { name: e.name })); } })) },
    { label: t('language'), icon: 'languages', submenu: [
      { label: 'English', type: 'radio', checked: L() === 'en', click: () => setLang('en', true) },
      { label: 'Polski', type: 'radio', checked: L() === 'pl', click: () => setLang('pl', true) }
    ] },
    { label: t('zoomDefault'), icon: 'zoom-in', submenu: [50, 60, 67, 70, 75, 80, 90, 100, 110, 125].map((p) => ({
      label: p + '%', type: 'radio', checked: zoomDefault === p, click: () => setZoomDefault(p) })) },
    { label: t('fsMode'), icon: 'maximize', submenu: [
      { label: t('fsScreen'), type: 'radio', checked: fsMode === 'screen', click: () => { fsMode = 'screen'; save(); } },
      { label: t('fsWindow'), type: 'radio', checked: fsMode === 'window', click: () => { fsMode = 'window'; save(); } }
    ] },
    { type: 'separator' },
    { label: t('extTitleM'), icon: 'puzzle', click: () => toggleExtPanel(true) },
    { label: t('help'), icon: 'circle-help', accel: 'F1', click: openWelcome },
    { label: t('checkUpdates'), icon: 'refresh-cw', click: () => checkUpdates(true) },
    { type: 'separator' },
    { label: `FMS ${app.getVersion()}`, enabled: false, muted: true }
  ], at);
}

function setEngine(id) {
  if (!ENGINES[id]) return;
  engine = id; save(); push();
}

function setLang(l, announce = false) {
  if (!I18N.D[l]) return;
  const old = L();
  lang = l;
  // domyslne nazwy kont podazaja za jezykiem ("Konto 2" <-> "Account 2")
  for (const k of konta) {
    const m = k.name.match(/^(Konto|Account|Tymczasowe|Temporary) (\d+)$/);
    if (m) k.name = /^(Tymczasowe|Temporary)$/.test(m[1]) ? `${t('tempAcc')} ${m[2]}` : t('accountN', { n: m[2] });
  }
  if (old !== l) for (const k of konta) for (const x of k.tabs) if (isWelcome(x.url)) { x.url = welcomeUrl(); if (x.view) x.view.webContents.loadURL(x.url); }
  buildMenu();
  save(); push();
  if (announce) toast(t('langSet'));
}

function showOnboarding() {
  onboarding = makeView('onboarding.html', '#0b0c10');
  onboarding.webContents.once('did-finish-load', () => {
    if (!onboarding) return;
    onboarding.webContents.send('ob-init', { lang: L(), engine });
    onboarding.webContents.focus();
  });
  raise(onboarding);
  layout();
}

function finishOnboarding(l, e) {
  if (!ENGINES[e] || !I18N.D[l]) return;
  engine = e;
  setLang(l);
  if (onboarding) { disposeView(onboarding); onboarding = null; }
  save(); push();
  const wc = curWC(); if (wc) wc.focus();
}

// ================= menu kontekstowe strony =================
function goBack(wc) { const h = wc.navigationHistory; h ? h.goBack() : wc.goBack(); }
function goForward(wc) { const h = wc.navigationHistory; h ? h.goForward() : wc.goForward(); }

function contextMenu(k, x, p) {
  const wc = x.view.webContents;
  const nav = navInfo(wc);
  const ed = (fn) => () => { wc.focus(); setTimeout(() => fn(wc), 30); };   // polecenia edycji wracaja do strony
  const items = [];
  if (p.linkURL) {
    items.push({ label: t('openLinkNewTab'), icon: 'plus', click: () => newTab(k.id, p.linkURL, false) });
    const others = konta.filter((o) => o.id !== k.id);
    if (others.length) items.push({ label: t('openLinkOther'), icon: 'user-round-plus', submenu: others.map((o) => ({ label: o.name, color: o.color, click: () => newTab(o.id, p.linkURL) })) });
    items.push({ label: t('copyLink'), icon: 'copy', click: () => clipboard.writeText(p.linkURL) });
    items.push({ type: 'separator' });
  }
  if (p.srcURL && p.mediaType === 'image') items.push(
    { label: t('saveImage'), icon: 'download', click: () => wc.downloadURL(p.srcURL) },
    { label: t('copyImage'), icon: 'copy', click: () => clipboard.writeText(p.srcURL) }, { type: 'separator' });
  if (p.isEditable) {
    items.push({ label: t('undo'), accel: 'Ctrl+Z', enabled: p.editFlags.canUndo, click: ed((w) => w.undo()) },
      { label: t('redo'), accel: 'Ctrl+Y', enabled: p.editFlags.canRedo, click: ed((w) => w.redo()) }, { type: 'separator' },
      { label: t('cut'), accel: 'Ctrl+X', enabled: p.editFlags.canCut, click: ed((w) => w.cut()) },
      { label: t('copy'), accel: 'Ctrl+C', enabled: p.editFlags.canCopy, click: ed((w) => w.copy()) },
      { label: t('paste'), accel: 'Ctrl+V', enabled: p.editFlags.canPaste, click: ed((w) => w.paste()) },
      { label: t('selectAll'), accel: 'Ctrl+A', click: ed((w) => w.selectAll()) }, { type: 'separator' });
  } else if (p.selectionText) {
    items.push({ label: t('copy'), icon: 'copy', accel: 'Ctrl+C', click: () => clipboard.writeText(p.selectionText) },
      { label: t('searchSel', { engine: eng().name, q: p.selectionText.slice(0, 25) }), icon: 'search', click: () => newTab(k.id, toUrl(p.selectionText)) },
      { type: 'separator' });
  }
  items.push(
    { label: t('backM'), icon: 'arrow-left', accel: 'Alt+←', enabled: nav.canBack, click: () => goBack(wc) },
    { label: t('forwardM'), icon: 'arrow-right', accel: 'Alt+→', enabled: nav.canForward, click: () => goForward(wc) },
    { label: t('reloadM'), icon: 'rotate-cw', accel: 'F5', click: () => wc.reload() },
    { type: 'separator' },
    { label: t('inspect'), icon: 'code-xml', accel: 'F12', click: () => wc.inspectElement(p.x, p.y) }
  );
  // pozycje dodane przez rozszerzenia (chrome.contextMenus)
  if (exts && !k.temp) {
    const conv = (mi) => mi.type === 'separator' ? { type: 'separator' }
      : { label: mi.label, enabled: mi.enabled !== false, icon: 'puzzle', submenu: mi.submenu && mi.submenu.items ? mi.submenu.items.map(conv) : null,
          click: mi.click ? () => mi.click(mi, win, wc) : null };
    let extra = [];
    try { extra = exts.contextItems(wc, p) || []; } catch {}
    if (extra.length) items.unshift(...extra.map(conv), { type: 'separator' });
  }
  popupMenu(items);
}

// ================= wlasne menu (zamiast systemowych) - ui/menu.html =================
const menuActions = new Map();
let menuSeq = 0, menuReturnFocus = null;

function serializeMenu(items) {
  return items.filter((i) => i && i.visible !== false).map((i) => {
    if (i.type === 'separator') return { type: 'separator' };
    const id = 'm' + (++menuSeq);
    if (i.click) menuActions.set(id, i.click);
    return { id, label: i.label, type: i.type || 'normal', checked: !!i.checked, enabled: i.enabled !== false, accel: i.accel || '',
      icon: i.icon || '', color: i.color || '', danger: !!i.danger, warn: !!i.warn, muted: !!i.muted, submenu: i.submenu ? serializeMenu(i.submenu) : null };
  });
}

// at = {x, y} w pikselach okna (z paska bocznego); bez tego - pozycja kursora
function popupMenu(items, at) {
  menuActions.clear();
  const data = serializeMenu(items);
  const cb = win.getContentBounds(), sp = screen.getCursorScreenPoint();
  const pos = at && Number.isFinite(at.x) && Number.isFinite(at.y) ? { x: at.x, y: at.y } : { x: sp.x - cb.x, y: sp.y - cb.y };
  const focused = webContents.getFocusedWebContents();
  menuReturnFocus = focused && focused !== (menuView && menuView.webContents) ? focused : null;
  const send = () => {
    menuView.setVisible(true);
    raise(menuView);
    layout();                                         // najpierw rozmiar warstwy, potem tresc menu
    menuView.webContents.send('menu-data', { lang: L(), x: pos.x, y: pos.y, items: data, accent: (curKonto() || {}).color || '#ff6b2c' });
    menuView.webContents.focus();
  };
  if (!menuView) {
    menuView = makeView('menu.html');
    menuView.setVisible(false);
    raise(menuView);
    layout();
    menuView.webContents.once('did-finish-load', send);
  } else send();
}

function closeMenu(refocus = true) {
  if (!menuView || !menuView.getVisible()) return;
  menuView.setVisible(false);
  if (refocus && menuReturnFocus && alive(menuReturnFocus)) menuReturnFocus.focus();
  menuReturnFocus = null;
}

// ================= skroty klawiszowe =================
function buildMenu() {
  const onWC = (fn) => () => { const wc = curWC(); if (wc) fn(wc); };
  const cycleTab = (dir) => () => {
    const k = curKonto(); if (!k) return;
    const i = k.tabs.findIndex((x) => x.id === k.activeTab);
    activate(k.id, k.tabs[(i + dir + k.tabs.length) % k.tabs.length].id);
  };
  const kontoKeys = [];
  for (let i = 1; i <= 9; i++) kontoKeys.push({ label: t('accountN', { n: i }), accelerator: 'CmdOrCtrl+' + i, click: () => { if (konta[i - 1]) activate(konta[i - 1].id); } });
  const hidden = (accelerator, click) => ({ label: accelerator, accelerator, click, visible: false });

  Menu.setApplicationMenu(Menu.buildFromTemplate([
    { label: t('mTabs'), submenu: [
      { label: t('newTab'), accelerator: 'CmdOrCtrl+T', click: () => newTab(activeKonto) },
      { label: t('closeTabM'), accelerator: 'CmdOrCtrl+W', click: () => { const x = curTab(); if (x) closeTab(activeKonto, x.id); } },
      { label: t('newAccount'), accelerator: 'CmdOrCtrl+Shift+N', click: () => newKonto(false) },
      { label: t('newTemp'), accelerator: 'CmdOrCtrl+Alt+N', click: () => newKonto(true) },
      { label: t('help'), accelerator: 'F1', click: openWelcome },
      { label: t('nextTab'), accelerator: 'Ctrl+Tab', click: cycleTab(1) },
      { label: t('prevTab'), accelerator: 'Ctrl+Shift+Tab', click: cycleTab(-1) },
      { label: t('downloadsM'), accelerator: 'CmdOrCtrl+J', click: () => toggleDownloads() },
      { type: 'separator' }, ...kontoKeys
    ] },
    { label: t('mNav'), submenu: [
      { label: t('addressBar'), accelerator: 'CmdOrCtrl+L', click: focusUrl },
      { label: t('find'), accelerator: 'CmdOrCtrl+F', click: openFind },
      hidden('F3', openFind),
      { label: t('reloadM'), accelerator: 'F5', click: onWC((wc) => wc.reload()) },
      hidden('CmdOrCtrl+R', onWC((wc) => wc.reload())),
      { label: t('reloadNoCache'), accelerator: 'CmdOrCtrl+Shift+R', click: onWC((wc) => wc.reloadIgnoringCache()) },
      hidden('CmdOrCtrl+F5', onWC((wc) => wc.reloadIgnoringCache())),
      { label: t('backM'), accelerator: 'Alt+Left', click: onWC(goBack) },
      { label: t('forwardM'), accelerator: 'Alt+Right', click: onWC(goForward) },
      { label: t('devtools'), accelerator: 'F12', click: onWC((wc) => wc.toggleDevTools()) },
      hidden('CmdOrCtrl+Shift+I', onWC((wc) => wc.toggleDevTools())),
      { type: 'separator' },
      { label: t('zoomIn'), accelerator: 'CmdOrCtrl+=', click: () => changeZoom(1) },
      hidden('CmdOrCtrl+Plus', () => changeZoom(1)),
      hidden('CmdOrCtrl+Shift+=', () => changeZoom(1)),
      { label: t('zoomOut'), accelerator: 'CmdOrCtrl+-', click: () => changeZoom(-1) },
      { label: t('zoomReset'), accelerator: 'CmdOrCtrl+0', click: () => setZoom(zoomDefault) },
      { label: t('winFull'), accelerator: 'F11', click: toggleWindowFs }
    ] },
    { label: t('mEdit'), submenu: [
      { role: 'undo', label: t('undo') }, { role: 'redo', label: t('redo') }, { type: 'separator' },
      { role: 'cut', label: t('cut') }, { role: 'copy', label: t('copy') }, { role: 'paste', label: t('paste') },
      { role: 'selectAll', label: t('selectAll') }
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
  lang = I18N.D[cfg.lang] ? cfg.lang : null;
  if (ZSTEPS.includes(cfg.zoomDefault)) zoomDefault = cfg.zoomDefault;
  if (cfg.zoomMap && typeof cfg.zoomMap === 'object') zoomMap = cfg.zoomMap;
  if (cfg.fsMode === 'window') fsMode = 'window';
  if (cfg.extensions && typeof cfg.extensions === 'object') extCfg = { disabled: cfg.extensions.disabled || [], unpacked: cfg.extensions.unpacked || [] };

  win = new BrowserWindow({
    width: 1400, height: 880, minWidth: 760, minHeight: 480,
    title: 'FMS', backgroundColor: '#0b0c10',
    icon: path.join(__dirname, 'build', 'icon.png'),
    titleBarStyle: 'hidden',          // bez systemowego paska - wlasne przyciski okna w ui/frame.html
    // ramka: preload z obsluga przyciskow rozszerzen (<browser-action-list>) - wymaga sandbox: false; laduje tylko lokalne pliki FMS
    webPreferences: { preload: path.join(__dirname, 'preload-frame.js'), contextIsolation: true, sandbox: false }
  });
  exts = createExtensions(extCtx());
  exts.handleCRX(session.defaultSession);         // ikony rozszerzen (crx://) w ramce
  win.loadFile(path.join(__dirname, 'ui', 'frame.html'));

  sidebar = makeView('sidebar.html');        // przezroczysty - poswiata z ramki przechodzi pod paskiem
  raise(sidebar);
  menuView = makeView('menu.html');           // warstwa na wlasne menu (ukryta do pierwszego uzycia)
  menuView.setVisible(false);
  raise(menuView);
  buildMenu();

  konta = cfg.konta.map((k) => ({
    id: k.id, name: k.name, color: k.color, collapsed: !!k.collapsed, activeTab: k.activeTab, temp: false,
    pins: Array.isArray(k.pins) ? k.pins : [],
    tabs: (k.tabs && k.tabs.length ? k.tabs : [{ id: uid('t'), url: NEWTAB, title: '' }])
      .map((x) => ({ id: x.id || uid('t'), url: fromDisp(x.url) || NEWTAB, title: x.title || '', favicon: '', loading: false, audible: false, view: null }))
  }));
  activate(getKonto(cfg.activeKonto) ? cfg.activeKonto : konta[0].id);
  if (!engine || !lang) showOnboarding();             // pierwszy start: jezyk + wyszukiwarka

  win.on('resize', () => { layout(); push(); });
  win.on('close', () => { save(true); quitting = true; });   // najpierw zapis, potem blokada zmian
  app.on('before-quit', () => { if (!quitting) save(true); quitting = true; });
  win.on('maximize', push);
  win.on('unmaximize', push);

  const on = (ch, fn) => ipcMain.on(ch, (_e, ...a) => fn(...a));
  on('ui-ready', () => { push(); pushDl(); });
  on('onboard-done', finishOnboarding);
  on('settings-menu', settingsMenu);
  on('confirm-ok', (typed) => {
    if (!pending || String(typed || '').toUpperCase() !== pending.code) return;   // kod sprawdzany tez tutaj
    const { id, mode } = pending;
    const k = getKonto(id);
    closeModal();
    if (mode === 'clear') doClearKonto(id);
    else removeKonto(id, t('deleted', { name: k ? k.name : '' }));
  });
  on('menu-pick', (id) => { const fn = menuActions.get(id); closeMenu(); if (fn) setTimeout(fn, 10); });
  on('menu-close', () => closeMenu());
  on('confirm-cancel', closeModal);
  on('activate', activate);
  on('new-tab', (id) => newTab(id || activeKonto));
  on('close-tab', closeTab);
  on('new-konto', (temp) => newKonto(!!temp));
  on('toggle-collapse', (id) => { const k = getKonto(id); if (k) { k.collapsed = !k.collapsed; push(); save(); } });
  on('konto-menu', kontoMenu);
  on('tab-menu', tabMenu);
  on('toggle-mute', toggleMute);
  on('open-pin', openPin);
  on('open-welcome', openWelcome);
  on('pin-menu', pinMenu);
  on('move-tab', moveTab);
  on('move-konto', moveKonto);
  on('end-split', endSplit);
  on('rename-konto', (id, name) => {
    const k = getKonto(id); const clean = String(name || '').trim().slice(0, 32);
    if (k && clean) { k.name = clean; } push(); save();
  });
  on('navigate', (text) => {
    const x = curTab(); const url = toUrl(text);
    if (x && url) { ensureView(curKonto(), x).webContents.loadURL(url); x.view.webContents.focus(); }
  });
  on('back', () => { const wc = curWC(); if (wc) goBack(wc); });
  on('forward', () => { const wc = curWC(); if (wc) goForward(wc); });
  on('reload', () => { const wc = curWC(); if (wc) wc.reload(); });
  on('stop', () => { const wc = curWC(); if (wc) wc.stop(); });
  on('clear-data', () => clearKonto(activeKonto));
  on('devtools', () => { const wc = curWC(); if (wc) wc.toggleDevTools(); });
  on('find', (text, opts) => {
    const wc = curWC();
    if (!wc) return;
    if (!text) { wc.stopFindInPage('clearSelection'); if (findView) findView.webContents.send('find-result', { active: 0, total: 0 }); return; }
    wc.findInPage(text, { forward: !(opts && opts.back), findNext: !!(opts && opts.next) });
  });
  on('find-close', closeFind);
  on('dl-toggle', () => { if (!dlOpen && Date.now() - dlClosedAt < 300) return; toggleDownloads(); });
  on('dl-close', () => { if (dlOpen) { dlClosedAt = Date.now(); toggleDownloads(false); } });
  on('dl-open', (id) => { const d = downloads.find((x) => x.id === id); if (d) shell.openPath(d.path); });
  on('dl-folder', (id) => { const d = downloads.find((x) => x.id === id); if (d) shell.showItemInFolder(d.path); });
  on('dl-cancel', (id) => { const it = dlItems.get(id); if (it) it.cancel(); });
  on('dl-size', (h) => { dlHeight = Math.max(80, Math.min(560, Number(h) || 200)); layout(); });
  on('dl-clear', () => { downloads = downloads.filter((d) => d.state === 'progressing' || d.state === 'paused'); pushDl(); });
  on('update-install', installUpdate);
  on('zoom-reset', () => setZoom(zoomDefault));
  on('zoom-step', (d) => changeZoom(d > 0 ? 1 : -1));
  on('fs-screen', () => { if (full && !full.screen) goScreenFs(); });
  on('ext-toggle', () => { if (!extOpen && Date.now() - extClosedAt < 300) return; toggleExtPanel(); });
  on('ext-close', () => { if (extOpen) { extClosedAt = Date.now(); toggleExtPanel(false); } });
  on('ext-size', (h) => { extHeight = Math.max(160, Math.min(620, Number(h) || 260)); layout(); });
  on('ext-enable', async (key, v) => { await exts.setEnabled(key, !!v); pushExt(); });
  on('ext-remove', async (key) => { await exts.remove(key); pushExt(); toast(t('extRemoved')); });
  on('ext-options', (url) => { if (url) { toggleExtPanel(false); newTab(extTargetKonto().id, url); } });
  on('ext-store', () => { toggleExtPanel(false); newTab(extTargetKonto().id, exts.WEBSTORE); });
  on('ext-unpacked', pickUnpacked);
  on('ext-install-answer', (ok) => answerInstall(!!ok));
  on('win-min', () => win.minimize());
  on('win-max', () => (win.isMaximized() ? win.unmaximize() : win.maximize()));
  on('win-close', () => win.close());

  setTimeout(() => checkUpdates(false), 6000);           // sprawdz aktualizacje po starcie...
  setInterval(() => checkUpdates(false), 6 * 3600 * 1000); // ...i co 6 godzin
});

app.on('window-all-closed', () => app.quit());
