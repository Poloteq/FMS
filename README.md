<div align="center">

<img src="build/icon.png" width="112" alt="FMS">

# FMS

**Many accounts. One window.**

A browser where every account is a fully isolated session with its own cookies, logins, localStorage and cache.

[![Download for Windows](https://img.shields.io/badge/Download-Windows%20x64-ff6b2c?style=for-the-badge&logo=windows&logoColor=white)](../../releases/latest)

![Platform](https://img.shields.io/badge/platform-Windows%2010%2F11-0b0c10?style=flat-square)
![Engine](https://img.shields.io/badge/engine-Chromium%20(Electron%2039)-0b0c10?style=flat-square)
![License](https://img.shields.io/badge/license-MIT-0b0c10?style=flat-square)

<img src="docs/screenshot.png" alt="FMS screenshot" width="100%">

</div>

---

## What is FMS

A regular browser keeps one cookie jar for all of its tabs. Staying signed in to two accounts on the same site means juggling incognito windows, browser profiles or several browsers at once.

FMS solves this at the engine level. You create **accounts** in the sidebar, and each one gets its own Chromium session partition. Tabs inside one account share its login. Different accounts never see each other's data.

**What it's good for:**

- **Several accounts at once.** Stay signed in to multiple accounts on the same site, side by side in one window, without logging out.
- **Testing websites.** See a site as a first-time visitor or a different user, with no stale cookies or cache skewing the result ("it's broken for me but works on my phone").
- **Keeping things apart.** Personal, work and test sessions stay separate, and the active account's color glows on the window frame.

## Features

| | |
|---|---|
| **Isolated accounts** | Each account is a separate persistent partition (`persist:<id>`): cookies, localStorage, IndexedDB, cache and service workers. |
| **Tabs per account** | Any number of tabs per account. Closing the last tab never removes the account or its logins. |
| **Vertical sidebar** | Accounts collapse like folders, with a tab counter, a color and an options menu on right-click. |
| **Account color** | The window frame glow and the badge at the top use the active account's color, so you always know where you are. |
| **Developer tools** | Clear one account's data in a single click, hard reload without cache, DevTools (F12), "Open link in another account". |
| **Your search engine** | Pick Brave Search, DuckDuckGo, Google, Startpage or Ecosia on first launch. Change it anytime with the ⚙ icon next to the logo. |
| **Safe account deletion** | Deleting an account requires retyping a randomly generated code (paste disabled), so nobody wipes an account's logins by accident. |
| **Persistence** | Accounts, tabs and logins come back after a restart. Cookies are flushed to disk after every page load. |
| **Full Chromium** | YouTube, streaming, WebGL and WebRTC all work just like in Chrome. |

## Installation

1. Download `FMS-Setup.exe` from **[Releases](../../releases/latest)**.
2. Run the installer. No administrator rights are needed (it installs to `%LOCALAPPDATA%\Programs\FMS`).
3. Windows SmartScreen may show *"Windows protected your PC"* because the app is not signed with a paid code-signing certificate. Click **More info → Run anyway**.

To uninstall: *Settings → Apps → FMS*. Account data stays in `%APPDATA%\FMS` and can be deleted manually.

## Keyboard shortcuts

| Action | Shortcut |
|---|---|
| New tab / close tab | `Ctrl+T` / `Ctrl+W` |
| New account | `Ctrl+Shift+N` |
| Switch account | `Ctrl+1` … `Ctrl+9` |
| Next / previous tab | `Ctrl+Tab` / `Ctrl+Shift+Tab` |
| Address bar | `Ctrl+L` |
| Reload / without cache | `F5` / `Ctrl+Shift+R` |
| Developer tools | `F12` |
| Welcome page and help | `F1` |

## How it works

FMS is built on **Electron** (Chromium + Node.js). The core mechanism is session partitions:

```js
// every account gets its own persistent partition
const view = new WebContentsView({
  webPreferences: { partition: `persist:${account.id}`, sandbox: true, contextIsolation: true }
});
```

Chromium stores each partition's data in its own directory (`%APPDATA%\FMS\Partitions\<id>`), so the isolation is enforced by the engine itself rather than simulated in JavaScript.

```
┌─────────────── BrowserWindow (frame: top bar, glow) ────────────────────────┐
│ ┌── WebContentsView ──┐ ┌──────────── WebContentsView ────────────────────┐ │
│ │  sidebar (UI)       │ │  active tab  →  partition: persist:<account>    │ │
│ │  accounts · tabs    │ │  (other tabs: hidden, lazily loaded)            │ │
│ └─────────────────────┘ └─────────────────────────────────────────────────┘ │
└─────────────────────────────────────────────────────────────────────────────┘
          ▲  IPC (contextBridge, allow-listed channels)  ▼
                main.js  -  account and tab state, saved to fms.json
```

- **Lazy loading:** a tab only creates its `WebContentsView` when first opened, so startup stays fast even with many accounts.
- **UI isolation:** web pages run sandboxed with `contextIsolation`. The interface talks to the main process only through a narrow allow-list of IPC channels.
- **User agent:** identical to regular Chrome, without the Electron token.

### Project structure

```
main.js          main process: accounts, tabs, windows, shortcuts, state
preload.js       IPC bridge (allow-listed channels)
ui/sidebar.*     sidebar
ui/frame.*       window frame and top bar
ui/welcome.html  welcome page (fms://witaj)
ui/onboarding.*  first-launch search engine picker
ui/confirm.*     account deletion with a confirmation code
build/           app icon
installer/       NSIS installer script
```

## Building from source

Requires [Node.js](https://nodejs.org) 20+.

```bash
npm install
npm start            # run in development mode
npm run pack         # unpacked build: dist/win-unpacked
npm run installer    # installer: dist/FMS-Setup.exe (requires NSIS)
```

## Limitations

- Google sign-in is sometimes blocked in Electron-based apps ("This browser or app may not be secure"). Signing in with email and password works normally.
- Chromium engine updates arrive with new FMS releases, not automatically like in Chrome. FMS is not meant to be your main browser for banking.
- Windows only for now.

## License

[MIT](LICENSE) © 2026 polotek. Icons: [Lucide](https://lucide.dev) (ISC). Fonts: Inter, JetBrains Mono (OFL).
