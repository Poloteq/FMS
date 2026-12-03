// Preload ramki okna: ten sam most co reszta interfejsu + przyciski rozszerzen Chrome (<browser-action-list>)
require('./preload.js');
try {
  require('electron-chrome-extensions/browser-action').injectBrowserAction();
} catch (e) {
  console.error('[FMS] browser actions unavailable', e && e.message);
}
