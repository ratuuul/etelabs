/* Page interaction: theme, reading progress, TOC scrollspy, drawer. */

const root = document.documentElement;
const THEME_KEY = 'etelabs-theme';
const THEME_COLORS = { light: '#fbfcfd', dark: '#0a0c11' } as const;
type Theme = keyof typeof THEME_COLORS;

function readStoredTheme(): Theme | null {
  try {
    const value = localStorage.getItem(THEME_KEY);
    return value === 'light' || value === 'dark' ? value : null;
  } catch {
    return null;
  }
}

function applyTheme(theme: Theme, persist = true) {
  root.dataset.theme = theme;
  if (persist) {
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {
      /* storage unavailable: the page still switches for this visit */
    }
  }
  document.querySelectorAll<HTMLElement>('[data-theme-toggle]').forEach((button) => {
    button.setAttribute('aria-label', theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode');
    button.setAttribute('aria-pressed', String(theme === 'dark'));
  });
  const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (meta) meta.content = THEME_COLORS[theme];
}

const initialTheme: Theme = root.dataset.theme === 'dark' ? 'dark' : 'light';
applyTheme(initialTheme, false);

document.querySelectorAll<HTMLElement>('[data-theme-toggle]').forEach((button) => {
  button.addEventListener('click', () => {
    const next: Theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
    applyTheme(next);
  });
});

const systemPrefersDark = window.matchMedia('(prefers-color-scheme: dark)');
systemPrefersDark.addEventListener('change', (event) => {
  if (!readStoredTheme()) applyTheme(event.matches ? 'dark' : 'light', false);
});

/* Platform hint for the search shortcut pill. */
const isMac = /Mac|iPhone|iPad|iPod/.test(navigator.platform || navigator.userAgent);
document.querySelectorAll<HTMLElement>('[data-kbd-shortcut]').forEach((el) => {
  el.textContent = isMac ? '⌘K' : 'Ctrl K';
});

/* ------------------------------------------------------------ reading bar */
const progressBar = document.querySelector<HTMLElement>('[data-progress]');

/* ------------------------------------------------- pill glass highlight */
const pill = document.querySelector<HTMLElement>('[data-nav-pill]');
if (pill) {
  const glider = pill.querySelector<HTMLElement>('.pill__glider');
  const items = Array.from(pill.querySelectorAll<HTMLElement>('.pill__item'));
  const currentItem = () => pill.querySelector<HTMLElement>('.pill__item[aria-current="page"]');
  let hovered: HTMLElement | null = null;
  let focused: HTMLElement | null = null;
  const target = () => hovered ?? focused ?? currentItem();

  if (glider) {
    const paint = (el: HTMLElement | null) => {
      if (!el || !el.offsetWidth) {
        glider.style.opacity = '0';
        return;
      }
      const pillBox = pill.getBoundingClientRect();
      const itemBox = el.getBoundingClientRect();
      glider.style.opacity = '1';
      glider.style.width = `${itemBox.width}px`;
      glider.style.transform = `translateX(${itemBox.left - pillBox.left - pill.clientLeft}px)`;
    };
    const move = (el: HTMLElement | null, animate = true) => {
      if (!animate) glider.classList.add('is-noanim');
      paint(el);
      if (!animate) {
        requestAnimationFrame(() => requestAnimationFrame(() => glider.classList.remove('is-noanim')));
      }
    };

    paint(target());
    pill.setAttribute('data-glider', '');
    requestAnimationFrame(() => requestAnimationFrame(() => glider.classList.remove('is-noanim')));

    items.forEach((item) => {
      item.addEventListener('pointerenter', (event) => {
        if (event.pointerType === 'touch') return;
        hovered = item;
        move(item);
      });
      item.addEventListener('focus', () => {
        if (!item.matches(':focus-visible')) return;
        focused = item;
        move(item);
      });
      item.addEventListener('blur', () => {
        if (focused !== item) return;
        focused = null;
        move(target());
      });
    });

    pill.addEventListener('pointerleave', () => {
      hovered = null;
      move(target());
    });
    window.addEventListener('resize', () => move(target(), false));
    document.fonts?.ready.then(() => move(target(), false));
  }
}

/* ---------------------------------------------------------- TOC scrollspy */
const tocLinks = Array.from(document.querySelectorAll<HTMLAnchorElement>('[data-toc] a[href^="#"]'));
const spyGroups = new Map<string, HTMLAnchorElement[]>();
const spyOrder: Array<{ id: string; el: HTMLElement }> = [];

for (const link of tocLinks) {
  const id = decodeURIComponent(link.hash.slice(1));
  const el = document.getElementById(id);
  if (!el) continue;
  const group = spyGroups.get(id) ?? [];
  group.push(link);
  spyGroups.set(id, group);
  if (!spyOrder.some((item) => item.id === id)) spyOrder.push({ id, el });
}

let activeSpyId: string | null = null;

function updateSpy() {
  if (!spyOrder.length) return;
  const offset = 136;
  let current = spyOrder[0];
  for (const item of spyOrder) {
    if (item.el.getBoundingClientRect().top <= offset) current = item;
    else break;
  }
  const atBottom =
    window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4;
  if (atBottom) current = spyOrder[spyOrder.length - 1];
  if (current.id === activeSpyId) return;
  if (activeSpyId) {
    spyGroups.get(activeSpyId)?.forEach((link) => link.removeAttribute('aria-current'));
  }
  spyGroups.get(current.id)?.forEach((link) => link.setAttribute('aria-current', 'true'));
  activeSpyId = current.id;
}

function onScrollFrame() {
  if (progressBar) {
    const y = window.scrollY;
    const max = document.documentElement.scrollHeight - window.innerHeight;
    const progress = max > 0 ? Math.min(1, Math.max(0, y / max)) : 0;
    progressBar.style.transform = `scaleX(${progress})`;
  }
  updateSpy();
}

let ticking = false;
window.addEventListener(
  'scroll',
  () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      ticking = false;
      onScrollFrame();
    });
  },
  { passive: true },
);

onScrollFrame();

/* -------------------------------------------------- mobile contents drawer */
document.querySelectorAll<HTMLDetailsElement>('.toc-drawer').forEach((drawer) => {
  drawer.querySelectorAll('a').forEach((link) => {
    link.addEventListener('click', () => {
      drawer.open = false;
    });
  });
  document.addEventListener('click', (event) => {
    if (drawer.open && !drawer.contains(event.target as Node)) drawer.open = false;
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && drawer.open) drawer.open = false;
  });
});
