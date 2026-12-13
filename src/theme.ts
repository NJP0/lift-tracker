export type ThemePref = 'light' | 'dark' | 'system';

const KEY = 'lt.theme';
const COLORS = { light: '#f3f4f7', dark: '#111418' };
const media = window.matchMedia('(prefers-color-scheme: dark)');

export function getThemePref(): ThemePref {
  const v = localStorage.getItem(KEY);
  return v === 'dark' || v === 'system' ? v : 'light';
}

function apply(pref: ThemePref) {
  const theme = pref === 'system' ? (media.matches ? 'dark' : 'light') : pref;
  document.documentElement.dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', COLORS[theme]);
}

export function setThemePref(pref: ThemePref) {
  localStorage.setItem(KEY, pref);
  apply(pref);
}

/** Call once at startup; also follows the phone's setting when the preference is "system". */
export function initTheme() {
  apply(getThemePref());
  media.addEventListener('change', () => getThemePref() === 'system' && apply('system'));
}
