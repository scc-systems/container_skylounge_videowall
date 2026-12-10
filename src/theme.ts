// Light / dark / follow-the-system theme, shared by the presenter and help
// pages. The pages apply the saved choice in a tiny inline script in <head>
// so they don't flash; this wires up the switch in the footer.

export type Theme = 'auto' | 'light' | 'dark';
const KEY = 'videowall.theme';

function saved(): Theme {
  try {
    const t = localStorage.getItem(KEY);
    return t === 'light' || t === 'dark' ? t : 'auto';
  } catch {
    return 'auto';
  }
}

export function applyTheme(t: Theme): void {
  if (t === 'auto') delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = t;
  try {
    localStorage.setItem(KEY, t);
  } catch {
    // storage blocked: fine, just not remembered
  }
  for (const b of document.querySelectorAll<HTMLButtonElement>('[data-theme-choice]')) {
    b.setAttribute('aria-pressed', String(b.dataset.themeChoice === t));
  }
}

export function initTheme(): void {
  applyTheme(saved());
  document.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-theme-choice]');
    if (b) applyTheme(b.dataset.themeChoice as Theme);
  });
}
