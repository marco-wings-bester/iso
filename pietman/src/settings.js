// Player settings, in localStorage (Boer Pietman's own: Boer Johan, on the
// same site, keeps his under another name):
// - lang: 'af' (Afrikaans, the default) or 'en' (English; src/i18n.js),
//   chosen in the menu. The first time, the language chosen in Boer Johan is
//   taken over, if there is one.
// (index.html reads lang too, for its loading messages.)
const KEY = 'boer-pietman-settings';
const VERSION = 1;
const settings = { lang: 'af' };
try {
  const saved = JSON.parse(localStorage.getItem(KEY));
  if (saved) Object.assign(settings, saved);
  else {
    const johan = JSON.parse(localStorage.getItem('farm-walk-settings'));
    if (johan?.lang === 'en') settings.lang = 'en';
  }
  settings.v = VERSION;
} catch {
  // private mode: defaults for this visit
}

export function getSetting(name) {
  return settings[name];
}

export function setSetting(name, value) {
  settings[name] = value;
  try {
    localStorage.setItem(KEY, JSON.stringify(settings));
  } catch {
    // private mode: remember for this visit only
  }
}
