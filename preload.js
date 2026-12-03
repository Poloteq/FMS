// Most miedzy interfejsem (pasek boczny, ramka, okienka) a glownym procesem. Tylko wybrane kanaly.
const { contextBridge, ipcRenderer } = require('electron');

const SEND = ['ui-ready', 'activate', 'new-tab', 'close-tab', 'new-konto', 'toggle-collapse', 'konto-menu', 'tab-menu',
  'rename-konto', 'navigate', 'back', 'forward', 'reload', 'stop', 'clear-data', 'devtools', 'win-min', 'win-max', 'win-close',
  'settings-menu', 'confirm-ok', 'confirm-cancel', 'menu-pick', 'menu-close', 'onboard-done', 'find', 'find-close', 'dl-toggle', 'dl-close', 'dl-open',
  'dl-folder', 'dl-cancel', 'dl-clear', 'dl-size', 'toggle-mute', 'open-pin', 'pin-menu', 'move-tab', 'move-konto', 'end-split', 'update-install', 'zoom-reset', 'zoom-step', 'fs-screen',
  'ext-toggle', 'ext-close', 'ext-size', 'ext-enable', 'ext-remove', 'ext-options', 'ext-store', 'ext-unpacked', 'ext-install-answer', 'open-welcome'];
const RECEIVE = ['state', 'focus-url', 'start-rename', 'toast', 'confirm-data', 'ob-init', 'find-open', 'find-result', 'dl-state', 'zoom-pill', 'menu-data', 'ext-state', 'ext-install'];

contextBridge.exposeInMainWorld('api', {
  send: (channel, ...args) => { if (SEND.includes(channel)) ipcRenderer.send(channel, ...args); },
  on: (channel, cb) => { if (RECEIVE.includes(channel)) ipcRenderer.on(channel, (_e, ...args) => cb(...args)); }
});
