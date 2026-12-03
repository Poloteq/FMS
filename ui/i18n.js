// Tlumaczenia FMS (PL / EN). Uzywane przez proces glowny (require) i przez interfejs (<script>).
(function (root) {
  const D = {
    pl: {
      // ogolne
      newTab: 'Nowa karta', newAccount: 'Nowe konto', accountN: 'Konto {n}', welcomeTitle: 'Witaj w FMS',
      error: 'Błąd: {e}', accounts: 'KONTA', cancel: 'Anuluj', close: 'Zamknij',
      // pasek boczny
      searchIn: 'Szukaj w {engine} lub adres', back: 'Wstecz (Alt+Lewo)', forward: 'Dalej (Alt+Prawo)',
      reload: 'Odśwież (F5) / bez cache: Ctrl+Shift+R', stop: 'Zatrzymaj', settings: 'Ustawienia',
      closeTab: 'Zamknij kartę (Ctrl+W)', collapse: 'Zwiń / rozwiń', accountOptions: 'Opcje konta',
      accountHint: 'Ctrl+{n} · dwuklik = zmiana nazwy · prawy klik = opcje', tempBadge: 'TYMCZ.',
      tempHint: 'Konto tymczasowe: znika po zamknięciu FMS', closeTemp: 'Zamknij konto tymczasowe',
      hint: 'F1 · pomoc i skróty klawiszowe',
      chooseType: 'Jakie konto?', normalAcc: 'Zwykłe', normalAccDesc: 'Zapisuje loginy i karty',
      tempAcc: 'Tymczasowe', tempAccDesc: 'Znika po zamknięciu FMS',
      mute: 'Wycisz kartę', unmute: 'Włącz dźwięk', pinHint: 'Przypięta strona · prawy klik = odepnij',
      updateAvail: 'Nowa wersja {v}', updateBtn: 'Zainstaluj', updateDl: 'Pobieranie… {p}%', updateRun: 'Instaluję…',
      updateErr: 'Nie udało się pobrać aktualizacji', updateRetry: 'Spróbuj ponownie',
      // ramka
      clearData: 'Wyczyść dane konta', clearDataTip: 'Usuwa cookies, loginy i cache TYLKO aktywnego konta',
      devtools: 'Narzędzia deweloperskie', downloads: 'Pobrane', downloadsTip: 'Pobrane pliki (Ctrl+J)',
      endSplit: 'Zakończ podział', minimize: 'Minimalizuj', maximize: 'Maksymalizuj', restore: 'Przywróć',
      // menu konta
      rename: 'Zmień nazwę', color: 'Kolor', clearDataMenu: 'Wyczyść dane konta (cookies, loginy)',
      deleteAccount: 'Usuń konto…',
      colors: ['Pomarańczowy', 'Niebieski', 'Zielony', 'Fioletowy', 'Żółty', 'Turkusowy', 'Różowy', 'Czerwony'],
      // menu karty
      openSplit: 'Otwórz obok (podzielony widok)', pinSite: 'Przypnij stronę w koncie', unpin: 'Odepnij',
      muteTab: 'Wycisz kartę', unmuteTab: 'Włącz dźwięk karty', duplicate: 'Duplikuj kartę',
      // zoom i pelny ekran
      zoomPill: 'Zoom: {p}%', zoomDefault: 'Domyślny zoom', zoomResetTip: 'Zoom {p}% · kliknij, aby przywrócić {d}%',
      fsMode: 'Pełny ekran filmów', fsScreen: 'Cały monitor', fsWindow: 'W obszarze strony', fsBtn: 'Cały ekran',
      fsBtnTip: 'Film na cały monitor (Esc = wyjście)', winFull: 'Pełny ekran okna',
      // rozszerzenia
      extTitleM: 'Rozszerzenia', extTitle: 'ROZSZERZENIA', extTip: 'Rozszerzenia Chrome', extEmpty: 'Nie masz jeszcze żadnych rozszerzeń.',
      extStore: 'Chrome Web Store', extLoad: 'Wczytaj rozpakowane', extOptions: 'Opcje', extRemove: 'Usuń', extRemoveQ: 'Na pewno?',
      extNote: 'Działają we wszystkich zwykłych kontach. Każde konto ma własne dane rozszerzeń.',
      extLimit: 'Większość rozszerzeń z Chrome działa, ale nie wszystkie.', extTempNote: 'Konta tymczasowe nie obsługują rozszerzeń.',
      extUnpacked: 'Wybierz folder rozszerzenia (z plikiem manifest.json)', extAdded: 'Dodano rozszerzenie', extBadFolder: 'W tym folderze nie ma pliku manifest.json',
      extRemoved: 'Usunięto rozszerzenie', extInstalling: 'Instaluję rozszerzenie…', extUnpackedTag: 'ROZPAKOWANE',
      eiKicker: 'NOWE ROZSZERZENIE', eiTitle: 'Dodać „{name}”?', eiCan: 'Rozszerzenie będzie mogło:', eiNone: 'Nie wymaga specjalnych uprawnień.',
      eiAll: 'Zadziała we wszystkich zwykłych kontach FMS.', eiAdd: 'Dodaj rozszerzenie',
      brandTip: 'Strona powitalna i pomoc (F1)',
      // ustawienia
      searchEngine: 'Wyszukiwarka', language: 'Język / Language', help: 'Strona powitalna i pomoc',
      checkUpdates: 'Sprawdź aktualizacje', upToDate: 'Masz najnowszą wersję ({v})',
      // menu strony
      openLinkNewTab: 'Otwórz link w nowej karcie', copyLink: 'Kopiuj adres linku', openLinkOther: 'Otwórz link w innym koncie',
      copyImage: 'Kopiuj adres obrazka', undo: 'Cofnij', redo: 'Ponów', cut: 'Wytnij', copy: 'Kopiuj', paste: 'Wklej',
      selectAll: 'Zaznacz wszystko', searchSel: 'Szukaj ({engine}): „{q}”', backM: 'Wstecz', forwardM: 'Dalej',
      reloadM: 'Odśwież', inspect: 'Zbadaj element', saveImage: 'Zapisz obrazek',
      // menu aplikacji
      mTabs: 'Karty', mNav: 'Nawigacja', mEdit: 'Edycja', closeTabM: 'Zamknij kartę', newTemp: 'Nowe konto tymczasowe',
      nextTab: 'Następna karta', prevTab: 'Poprzednia karta', addressBar: 'Pasek adresu', reloadNoCache: 'Odśwież bez cache',
      zoomIn: 'Powiększ', zoomOut: 'Pomniejsz', zoomReset: 'Zoom 100%', find: 'Szukaj na stronie', downloadsM: 'Pobrane',
      // dialogi i komunikaty
      clearQ: 'Wyczyścić cookies, loginy i cache konta „{name}”?',
      clearDetail: 'Zostaniesz wylogowany ze wszystkich stron w tym koncie. Inne konta nie zostaną ruszone.',
      clearBtn: 'Wyczyść', cleared: 'Wyczyszczono dane: {name}', deleted: 'Usunięto konto: {name}',
      tempClosed: 'Zamknięto konto tymczasowe', engineSet: 'Wyszukiwarka: {name}', langSet: 'Język: polski',
      dlDone: 'Pobrano: {name}',
      // pobrane
      dlTitle: 'Pobrane', dlEmpty: 'Nic jeszcze nie pobrano', dlOpen: 'Otwórz', dlFolder: 'Pokaż w folderze',
      dlCancel: 'Anuluj', dlClear: 'Wyczyść listę', dlCancelled: 'Anulowano', dlFailed: 'Błąd pobierania', dlPaused: 'Wstrzymane',
      // szukanie
      findPh: 'Szukaj na stronie', findNone: 'Brak', findPrev: 'Poprzedni (Shift+Enter)', findNext: 'Następny (Enter)',
      // pierwsze uruchomienie
      obKicker: 'FMS · PIERWSZE URUCHOMIENIE', obLang: 'Język', obTitle: 'Wybierz wyszukiwarkę',
      obLead: 'To, co wpiszesz w pasek adresu, a co nie jest adresem strony, trafi do tej wyszukiwarki. Otworzy się też w każdej nowej karcie.',
      obNote: 'Zmienisz to w każdej chwili pod ikoną ⚙ obok logo FMS.', obGo: 'Zaczynamy',
      eBraveTag: 'Polecana', eBrave: 'Własny, niezależny indeks. Bez śledzenia i profilowania.',
      eDdgTag: 'Prywatna', eDdg: 'Najbardziej znana prywatna wyszukiwarka. Nie zapisuje historii wyszukiwań.',
      eGoogleTag: 'Klasyczna', eGoogle: 'Najwięcej wyników i najlepsza znajomość lokalnych stron. Personalizuje wyniki na podstawie aktywności.',
      eStartTag: 'Anonimowa', eStart: 'Wyniki z Google, ale bez śledzenia i bez zapisywania historii.',
      eEcoTag: 'Eko', eEco: 'Zyski z reklam przeznacza na sadzenie drzew.',
      // usuwanie konta
      cfKicker: 'USUWANIE KONTA', cfTitle: 'Usunąć konto „{name}”?', cfW1: 'Zamkną się <b>wszystkie karty</b> tego konta.',
      cfW2: 'Zostaną skasowane <b>cookies, loginy i dane stron</b>.', cfW3: '<b>Tego nie da się cofnąć.</b>',
      cfLabel: 'PRZEPISZ KOD, ABY POTWIERDZIĆ', cfEsc: 'Esc = anuluj', cfDelete: 'Usuń konto',
      cfHint: 'Wklejanie jest wyłączone, kod trzeba przepisać.',
      cfKickerClear: 'CZYSZCZENIE DANYCH KONTA', cfTitleClear: 'Wyczyścić dane „{name}”?',
      cfC1: 'Zostaniesz <b>wylogowany ze wszystkich stron</b> w tym koncie.', cfC2: 'Skasowane zostaną <b>cookies, cache i dane stron</b>.',
      cfC3: 'Karty i samo konto <b>zostają</b>. Inne konta nie zostaną ruszone.', cfClearBtn: 'Wyczyść dane',
      // strona powitalna
      wKicker: 'FMS · MULTI-ACCOUNT BROWSER', wH1: 'Wiele kont.<br>Jedno okno<span>.</span>',
      wLead: 'Każde <b>konto</b> w pasku bocznym działa jak osobna przeglądarka, z własnymi cookies, loginami, localStorage i cache. Możesz być zalogowany na kilka kont w tym samym serwisie jednocześnie, a dane jednego konta nigdy nie trafią do drugiego.',
      w1n: '01 / KONTA', w1h: 'Izolowane sesje', w1p: 'Dodaj konto przyciskiem „Nowe konto”. Kolor konta widać na ramce okna, więc zawsze wiesz, gdzie jesteś.',
      w2n: '02 / TYMCZASOWE', w2h: 'Konto na chwilę', w2p: 'Wybierz „Tymczasowe” przy tworzeniu konta. Znika razem z loginami po zamknięciu FMS.',
      w3n: '03 / OBOK SIEBIE', w3h: 'Podzielony widok', w3p: 'Prawy klik na karcie → „Otwórz obok”. Dwa konta w jednym oknie, np. ta sama strona jako dwie osoby.',
      wKeys: 'SKRÓTY', kNewTab: 'Nowa karta', kClose: 'Zamknij kartę', kSwitch: 'Przełącz konto', kNext: 'Następna karta',
      kFind: 'Szukaj na stronie', kDl: 'Pobrane pliki', kNewAcc: 'Nowe konto', kTemp: 'Konto tymczasowe', kAddr: 'Pasek adresu',
      kDev: 'Narzędzia deweloperskie', kHelp: 'Ta strona',
      wTip: '<b>Testujesz stronę?</b> „Wyczyść dane konta” u góry kasuje cookies i cache tylko aktywnego konta. <kbd>Ctrl + Shift + R</kbd> odświeża bez cache, <kbd>F12</kbd> otwiera narzędzia deweloperskie. Prawy klik na linku → „Otwórz link w innym koncie” sprawdza stronę jako ktoś inny.',
      wFoot: 'FMS {v} · zbudowane na Chromium (Electron)'
    },
    en: {
      newTab: 'New tab', newAccount: 'New account', accountN: 'Account {n}', welcomeTitle: 'Welcome to FMS',
      error: 'Error: {e}', accounts: 'ACCOUNTS', cancel: 'Cancel', close: 'Close',
      searchIn: 'Search {engine} or enter address', back: 'Back (Alt+Left)', forward: 'Forward (Alt+Right)',
      reload: 'Reload (F5) / no cache: Ctrl+Shift+R', stop: 'Stop', settings: 'Settings',
      closeTab: 'Close tab (Ctrl+W)', collapse: 'Collapse / expand', accountOptions: 'Account options',
      accountHint: 'Ctrl+{n} · double-click = rename · right-click = options', tempBadge: 'TEMP',
      tempHint: 'Temporary account: disappears when FMS closes', closeTemp: 'Close temporary account',
      hint: 'F1 · help and keyboard shortcuts',
      chooseType: 'Which account?', normalAcc: 'Regular', normalAccDesc: 'Keeps logins and tabs',
      tempAcc: 'Temporary', tempAccDesc: 'Disappears when FMS closes',
      mute: 'Mute tab', unmute: 'Unmute tab', pinHint: 'Pinned site · right-click = unpin',
      updateAvail: 'New version {v}', updateBtn: 'Install', updateDl: 'Downloading… {p}%', updateRun: 'Installing…',
      updateErr: 'Could not download the update', updateRetry: 'Try again',
      clearData: 'Clear account data', clearDataTip: 'Removes cookies, logins and cache of the active account ONLY',
      devtools: 'Developer tools', downloads: 'Downloads', downloadsTip: 'Downloads (Ctrl+J)',
      endSplit: 'End split view', minimize: 'Minimize', maximize: 'Maximize', restore: 'Restore',
      rename: 'Rename', color: 'Color', clearDataMenu: 'Clear account data (cookies, logins)', deleteAccount: 'Delete account…',
      colors: ['Orange', 'Blue', 'Green', 'Purple', 'Yellow', 'Teal', 'Pink', 'Red'],
      openSplit: 'Open side by side (split view)', pinSite: 'Pin site to account', unpin: 'Unpin',
      muteTab: 'Mute tab', unmuteTab: 'Unmute tab', duplicate: 'Duplicate tab',
      zoomPill: 'Zoom: {p}%', zoomDefault: 'Default zoom', zoomResetTip: 'Zoom {p}% · click to reset to {d}%',
      fsMode: 'Video fullscreen', fsScreen: 'Whole monitor', fsWindow: 'Inside the page area', fsBtn: 'Full screen',
      fsBtnTip: 'Video on the whole monitor (Esc = exit)', winFull: 'Full screen window',
      extTitleM: 'Extensions', extTitle: 'EXTENSIONS', extTip: 'Chrome extensions', extEmpty: 'You have no extensions yet.',
      extStore: 'Chrome Web Store', extLoad: 'Load unpacked', extOptions: 'Options', extRemove: 'Remove', extRemoveQ: 'Sure?',
      extNote: 'They work in every regular account. Each account keeps its own extension data.',
      extLimit: 'Most Chrome extensions work, but not all of them.', extTempNote: 'Temporary accounts do not support extensions.',
      extUnpacked: 'Choose the extension folder (with manifest.json)', extAdded: 'Extension added', extBadFolder: 'This folder has no manifest.json',
      extRemoved: 'Extension removed', extInstalling: 'Installing extension…', extUnpackedTag: 'UNPACKED',
      eiKicker: 'NEW EXTENSION', eiTitle: 'Add “{name}”?', eiCan: 'The extension will be able to:', eiNone: 'It does not need any special permissions.',
      eiAll: 'It will work in every regular FMS account.', eiAdd: 'Add extension',
      brandTip: 'Welcome page and help (F1)',
      searchEngine: 'Search engine', language: 'Language / Język', help: 'Welcome page and help',
      checkUpdates: 'Check for updates', upToDate: 'You have the latest version ({v})',
      openLinkNewTab: 'Open link in new tab', copyLink: 'Copy link address', openLinkOther: 'Open link in another account',
      copyImage: 'Copy image address', undo: 'Undo', redo: 'Redo', cut: 'Cut', copy: 'Copy', paste: 'Paste',
      selectAll: 'Select all', searchSel: 'Search ({engine}): “{q}”', backM: 'Back', forwardM: 'Forward',
      reloadM: 'Reload', inspect: 'Inspect element', saveImage: 'Save image',
      mTabs: 'Tabs', mNav: 'Navigation', mEdit: 'Edit', closeTabM: 'Close tab', newTemp: 'New temporary account',
      nextTab: 'Next tab', prevTab: 'Previous tab', addressBar: 'Address bar', reloadNoCache: 'Reload without cache',
      zoomIn: 'Zoom in', zoomOut: 'Zoom out', zoomReset: 'Zoom 100%', find: 'Find in page', downloadsM: 'Downloads',
      clearQ: 'Clear cookies, logins and cache of “{name}”?',
      clearDetail: 'You will be signed out of every site in this account. Other accounts are not affected.',
      clearBtn: 'Clear', cleared: 'Data cleared: {name}', deleted: 'Account deleted: {name}',
      tempClosed: 'Temporary account closed', engineSet: 'Search engine: {name}', langSet: 'Language: English',
      dlDone: 'Downloaded: {name}',
      dlTitle: 'Downloads', dlEmpty: 'Nothing downloaded yet', dlOpen: 'Open', dlFolder: 'Show in folder',
      dlCancel: 'Cancel', dlClear: 'Clear list', dlCancelled: 'Cancelled', dlFailed: 'Download failed', dlPaused: 'Paused',
      findPh: 'Find in page', findNone: 'None', findPrev: 'Previous (Shift+Enter)', findNext: 'Next (Enter)',
      obKicker: 'FMS · FIRST LAUNCH', obLang: 'Language', obTitle: 'Choose your search engine',
      obLead: 'Anything you type in the address bar that is not a web address goes to this search engine. It also opens in every new tab.',
      obNote: 'Change it anytime with the ⚙ icon next to the FMS logo.', obGo: 'Get started',
      eBraveTag: 'Recommended', eBrave: 'Its own independent index. No tracking or profiling.',
      eDdgTag: 'Private', eDdg: 'The best-known private search engine. Does not keep your search history.',
      eGoogleTag: 'Classic', eGoogle: 'The most results and the best local coverage. Personalizes results based on your activity.',
      eStartTag: 'Anonymous', eStart: 'Google results without tracking or search history.',
      eEcoTag: 'Eco', eEco: 'Uses its ad profits to plant trees.',
      cfKicker: 'DELETE ACCOUNT', cfTitle: 'Delete “{name}”?', cfW1: '<b>All tabs</b> of this account will close.',
      cfW2: 'Its <b>cookies, logins and site data</b> will be erased.', cfW3: '<b>This cannot be undone.</b>',
      cfLabel: 'RETYPE THE CODE TO CONFIRM', cfEsc: 'Esc = cancel', cfDelete: 'Delete account',
      cfHint: 'Pasting is disabled, the code has to be typed.',
      cfKickerClear: 'CLEAR ACCOUNT DATA', cfTitleClear: 'Clear data of “{name}”?',
      cfC1: 'You will be <b>signed out of every site</b> in this account.', cfC2: 'Its <b>cookies, cache and site data</b> will be erased.',
      cfC3: 'Tabs and the account itself <b>stay</b>. Other accounts are not affected.', cfClearBtn: 'Clear data',
      wKicker: 'FMS · MULTI-ACCOUNT BROWSER', wH1: 'Many accounts.<br>One window<span>.</span>',
      wLead: 'Every <b>account</b> in the sidebar works like a separate browser, with its own cookies, logins, localStorage and cache. Stay signed in to several accounts on the same site at once. Data from one account never reaches another.',
      w1n: '01 / ACCOUNTS', w1h: 'Isolated sessions', w1p: 'Add an account with “New account”. Its color glows on the window frame, so you always know where you are.',
      w2n: '02 / TEMPORARY', w2h: 'Throwaway account', w2p: 'Pick “Temporary” when creating an account. It disappears, logins included, when FMS closes.',
      w3n: '03 / SIDE BY SIDE', w3h: 'Split view', w3p: 'Right-click a tab → “Open side by side”. Two accounts in one window, e.g. the same site as two different people.',
      wKeys: 'SHORTCUTS', kNewTab: 'New tab', kClose: 'Close tab', kSwitch: 'Switch account', kNext: 'Next tab',
      kFind: 'Find in page', kDl: 'Downloads', kNewAcc: 'New account', kTemp: 'Temporary account', kAddr: 'Address bar',
      kDev: 'Developer tools', kHelp: 'This page',
      wTip: '<b>Testing a website?</b> “Clear account data” at the top erases cookies and cache of the active account only. <kbd>Ctrl + Shift + R</kbd> reloads without cache, <kbd>F12</kbd> opens developer tools. Right-click a link → “Open link in another account” to see the site as someone else.',
      wFoot: 'FMS {v} · built on Chromium (Electron)'
    }
  };

  function t(lang, key, vars) {
    const dict = D[lang] || D.en;
    let s = dict[key] != null ? dict[key] : (D.en[key] != null ? D.en[key] : key);
    if (vars && typeof s === 'string') s = s.replace(/\{(\w+)\}/g, (_, k) => (vars[k] != null ? vars[k] : ''));
    return s;
  }
  function tabs(lang, n) {
    if (lang !== 'pl') return n === 1 ? '1 tab' : n + ' tabs';
    if (n === 1) return '1 karta';
    const d = n % 10, h = n % 100;
    return n + (d >= 2 && d <= 4 && (h < 12 || h > 14) ? ' karty' : ' kart');
  }
  const api = { D, t, tabs, langs: ['en', 'pl'] };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.I18N = api;
})(this);
