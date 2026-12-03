// Most miedzy interfejsem (pasek boczny, ramka) a glownym procesem. Tylko wybrane kanaly.
const { contextBridge, ipcRenderer } = require('electron');

const SEND = ['ui-ready', 'activate', 'new-tab', 'close-tab', 'new-konto', 'toggle-collapse', 'konto-menu',
  'rename-konto', 'navigate', 'back', 'forward', 'reload', 'stop',
  'clear-data', 'devtools', 'win-min', 'win-max', 'win-close', 'set-engine', 'settings-menu', 'confirm-delete', 'confirm-cancel'];
const RECEIVE = ['state', 'focus-url', 'start-rename', 'toast', 'confirm-data'];

contextBridge.exposeInMainWorld('api', {
  send: (channel, ...args) => { if (SEND.includes(channel)) ipcRenderer.send(channel, ...args); },
  on: (channel, cb) => { if (RECEIVE.includes(channel)) ipcRenderer.on(channel, (_e, ...args) => cb(...args)); }
});
