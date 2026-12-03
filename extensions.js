// FMS - rozszerzenia Chrome.
// Jedna kopia plikow rozszerzenia (userData/Extensions), ladowana do KAZDEGO zwyklego konta.
// Kazde konto ma wlasne dane rozszerzenia (np. inne logowanie w menedzerze hasel).
// Konta tymczasowe: bez rozszerzen (Chromium nie obsluguje ich w sesjach trzymanych tylko w pamieci).
const { app, session } = require('electron');
const path = require('path');
const fs = require('fs');
const { ElectronChromeExtensions } = require('electron-chrome-extensions');
const { installChromeWebStore } = require('electron-chrome-web-store');

const WEBSTORE = 'https://chromewebstore.google.com';

module.exports = function createExtensions(ctx) {
  // ctx: { win, getKontoBySession, createTab(k, url, active) -> webContents, findTabByWC(wc) -> {k,x},
  //        activate(kId, tId), closeTab(kId, tId), confirmInstall(details) -> Promise<bool>, onChange(), getConfig(), setConfig(patch) }
  const dir = () => path.join(app.getPath('userData'), 'Extensions');
  const managers = new Map();     // session -> ElectronChromeExtensions
  const sessions = new Set();     // sesje zwyklych kont z rozszerzeniami
  let syncing = false;
  let first = true;

  const sx = (ses) => ses.extensions || ses;
  const cfg = () => ctx.getConfig();   // { disabled: [ids], unpacked: [paths] }

  // ---- wyszukiwanie zainstalowanych rozszerzen na dysku ----
  function cmpVer(a, b) {
    const pa = String(a).split('.').map(Number), pb = String(b).split('.').map(Number);
    for (let i = 0; i < Math.max(pa.length, pb.length); i++) { const d = (pa[i] || 0) - (pb[i] || 0); if (d) return d; }
    return 0;
  }
  function readManifest(p) { try { return JSON.parse(fs.readFileSync(path.join(p, 'manifest.json'), 'utf8')); } catch { return null; } }
  function discover() {
    const out = [];
    let ids = [];
    try { ids = fs.readdirSync(dir(), { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name); } catch {}
    for (const id of ids) {
      let best = null;
      const base = path.join(dir(), id);
      const cands = [base];
      try { for (const v of fs.readdirSync(base, { withFileTypes: true })) if (v.isDirectory()) cands.push(path.join(base, v.name)); } catch {}
      for (const p of cands) {
        const m = readManifest(p);
        if (m && (!best || cmpVer(m.version, best.manifest.version) > 0)) best = { path: p, manifest: m, store: true };
      }
      if (best) { best.key = id; out.push(best); }
    }
    for (const p of cfg().unpacked || []) { const m = readManifest(p); if (m) out.push({ path: p, manifest: m, store: false, key: 'path:' + path.resolve(p) }); }
    return out;
  }
  const loadedIn = (ses, e) => sx(ses).getAllExtensions().find((l) => path.resolve(l.path) === path.resolve(e.path));

  async function loadPath(ses, p) {
    const x = sx(ses);
    try {
      const ext = await x.loadExtension(p, { allowFileAccess: true });
      if (ext && ext.manifest.manifest_version === 3 && ext.manifest.background && ext.manifest.background.service_worker) {
        await ses.serviceWorkers.startWorkerForScope(`chrome-extension://${ext.id}`).catch(() => {});
      }
      return ext;
    } catch (e) { console.error('[FMS] extension load failed', p, e && e.message); return null; }
  }

  async function loadAllInto(ses) {
    const disabled = new Set(cfg().disabled || []);
    for (const e of discover()) {
      if (disabled.has(e.key) || loadedIn(ses, e)) continue;   // wylaczone nie sa wczytywane
      await loadPath(ses, e.path);
    }
  }

  // Gdy rozszerzenie pojawi sie w jednym koncie (np. instalacja ze sklepu) - wczytaj je do pozostalych
  function hookSync(ses) {
    sx(ses).on('extension-loaded', async (_e, ext) => {
      ctx.onChange();
      if (syncing) return;
      syncing = true;
      try {
        for (const other of sessions) {
          if (other === ses) continue;
          if (!sx(other).getExtension(ext.id)) await loadPath(other, ext.path);
        }
      } finally { syncing = false; ctx.onChange(); }
    });
    sx(ses).on('extension-unloaded', () => ctx.onChange());
  }

  // ---- menedzer dla sesji konta (tworzony przed pierwsza karta konta) ----
  function forKonto(k, partition) {
    if (k.temp) return null;
    const ses = session.fromPartition(partition);
    if (managers.has(ses)) return managers.get(ses);
    const kontoOf = () => ctx.getKontoBySession(ses) || k;
    const mgr = new ElectronChromeExtensions({
      session: ses,
      createTab: async (details) => {
        const wc = ctx.createTab(kontoOf(), details.url || 'fms://nowa', details.active !== false);
        if (!wc) throw new Error('FMS is closing');
        return [wc, ctx.win()];
      },
      selectTab: (wc) => { const r = ctx.findTabByWC(wc); if (r) ctx.activate(r.k.id, r.x.id); },
      removeTab: (wc) => { const r = ctx.findTabByWC(wc); if (r) ctx.closeTab(r.k.id, r.x.id); },
      createWindow: async (details) => {
        const url = Array.isArray(details.url) ? details.url[0] : details.url;
        ctx.createTab(kontoOf(), url || 'fms://nowa', true);   // FMS ma jedno okno: nowe "okno" = nowa karta
        return ctx.win();
      },
      removeWindow: () => {}
    });
    managers.set(ses, mgr);
    sessions.add(ses);
    hookSync(ses);
    installChromeWebStore({
      session: ses, extensionsPath: dir(), loadExtensions: false, autoUpdate: first,
      beforeInstall: async (d) => ({ action: (await ctx.confirmInstall(d)) ? 'allow' : 'deny' })
    }).then(() => loadAllInto(ses)).catch((e) => console.error('[FMS] web store init', e && e.message));
    first = false;
    return mgr;
  }

  // ---- lista dla panelu ----
  function iconData(e) {
    const icons = e.manifest.icons || {};
    const sizes = Object.keys(icons).map(Number).sort((a, b) => b - a);
    const pick = sizes.find((s) => s <= 128) || sizes[0];
    if (!pick) return '';
    try {
      const buf = fs.readFileSync(path.join(e.path, icons[pick]));
      const ext = path.extname(icons[pick]).slice(1).toLowerCase() || 'png';
      return `data:image/${ext === 'svg' ? 'svg+xml' : ext};base64,${buf.toString('base64')}`;
    } catch { return ''; }
  }
  function msg(e, s) {   // nazwy w stylu __MSG_appName__ z katalogu _locales
    const m = /^__MSG_(.+)__$/.exec(s || '');
    if (!m) return s || '';
    const key = m[1].toLowerCase();
    const locs = [app.getLocale().replace('-', '_'), app.getLocale().split('-')[0], e.manifest.default_locale, 'en'].filter(Boolean);
    for (const l of locs) {
      try {
        const j = JSON.parse(fs.readFileSync(path.join(e.path, '_locales', l, 'messages.json'), 'utf8'));
        const hit = Object.keys(j).find((x) => x.toLowerCase() === key);
        if (hit) return j[hit].message;
      } catch {}
    }
    return s;
  }
  function list() {
    const disabled = new Set(cfg().disabled || []);
    const any = [...sessions][0];
    const loaded = any ? sx(any).getAllExtensions() : [];
    return discover().map((e) => {
      const l = loaded.find((x) => path.resolve(x.path) === path.resolve(e.path));
      const opt = (e.manifest.options_ui && e.manifest.options_ui.page) || e.manifest.options_page || '';
      return {
        id: e.key, extId: l ? l.id : '', name: msg(e, e.manifest.name), version: e.manifest.version, description: msg(e, e.manifest.description),
        icon: iconData(e), enabled: !disabled.has(e.key) && !!l, store: e.store, path: e.path,
        options: opt && l ? `chrome-extension://${l.id}/${opt}` : ''
      };
    });
  }

  // ---- akcje z panelu ----
  const unloadEverywhere = (e) => { for (const s of sessions) { const l = loadedIn(s, e); if (l) sx(s).removeExtension(l.id); } };

  async function setEnabled(key, on) {
    const disabled = new Set(cfg().disabled || []);
    const entry = discover().find((e) => e.key === key);
    if (!entry) return;
    if (on) {
      disabled.delete(key); ctx.setConfig({ disabled: [...disabled] });
      syncing = true;
      try { for (const s of sessions) if (!loadedIn(s, entry)) await loadPath(s, entry.path); } finally { syncing = false; }
    } else {
      disabled.add(key); ctx.setConfig({ disabled: [...disabled] });
      unloadEverywhere(entry);
    }
    ctx.onChange();
  }

  async function remove(key) {
    const entry = discover().find((e) => e.key === key);
    if (!entry) return;
    unloadEverywhere(entry);
    if (entry.store) {
      try { fs.rmSync(path.join(dir(), entry.key), { recursive: true, force: true }); } catch {}
    } else {
      ctx.setConfig({ unpacked: (cfg().unpacked || []).filter((p) => path.resolve(p) !== path.resolve(entry.path)) });
    }
    ctx.setConfig({ disabled: (cfg().disabled || []).filter((d) => d !== key) });
    ctx.onChange();
  }

  async function addUnpacked(p) {
    if (!readManifest(p)) return false;
    const c = cfg();
    if (!(c.unpacked || []).some((x) => path.resolve(x) === path.resolve(p))) ctx.setConfig({ unpacked: [...(c.unpacked || []), p] });
    syncing = true;
    try { for (const s of sessions) await loadPath(s, p); } finally { syncing = false; }
    ctx.onChange();
    return true;
  }

  return {
    WEBSTORE, forKonto, list, setEnabled, remove, addUnpacked,
    managerFor: (ses) => managers.get(ses),
    addTab: (wc, ses) => { const m = managers.get(ses); if (m) m.addTab(wc, ctx.win()); },
    selectTab: (wc, ses) => { const m = managers.get(ses); if (m) m.selectTab(wc); },
    contextItems: (wc, params) => { const m = managers.get(wc.session); return m ? m.getContextMenuItems(wc, params) : []; },
    handleCRX: (ses) => ElectronChromeExtensions.handleCRXProtocol(ses)
  };
};
