import type { Theme } from '../store/progress';

const dark = typeof matchMedia !== 'undefined' ? matchMedia('(prefers-color-scheme: dark)') : null;

/** Browserleiste (Handy) in der Hintergrundfarbe der App einfaerben. */
function syncBar() {
  const bg = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim();
  const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (meta && bg) meta.content = bg;
}

/** Thema anwenden: data-theme auf <html>, die Farben kommen aus styles.css. */
export function applyTheme(t: Theme) {
  document.documentElement.dataset.theme = t;
  syncBar();
}

// Systemwechsel (z. B. abends automatisch dunkel) auch bei "wie Geraet" mitnehmen
dark?.addEventListener('change', syncBar);
