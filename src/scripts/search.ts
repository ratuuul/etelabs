/**
 * Site search: a small fuzzy index over titles, courses, tags and headings,
 * merged with Pagefind's full-text results. One engine powers the Cmd/Ctrl+K
 * dialog and the /search/ page. When Pagefind is not built yet (dev server),
 * the fuzzy layer still works.
 */

import Fuse from 'fuse.js';

type Kind = 'course' | 'lab';

interface SearchDoc {
  kind: Kind;
  title: string;
  url: string;
  course: string;
  code?: string;
  description: string;
  tags: string[];
  headings: string[];
}

interface Hit {
  kind: Kind;
  title: string;
  url: string;
  course: string;
  code?: string;
  excerpt: string;
  excerptHtml?: string;
  score: number;
}

const base = (document.documentElement.dataset.base || '/').replace(/\/?$/, '/');

const ICONS: Record<Kind, string> = {
  course:
    '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="m15.5 8.5-2 5-5 2 2-5z"/></svg>',
  lab: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 2v6a2 2 0 0 0 .245.96l5.51 10.08A2 2 0 0 1 18 22H6a2 2 0 0 1-1.755-2.96l5.51-10.08A2 2 0 0 0 10 8V2"/><path d="M6.453 15h11.094"/><path d="M8.5 2h7"/></svg>',
  arrow:
    '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14"/><path d="m13 6 6 6-6 6"/></svg>',
};

const escapeHtml = (value: string) =>
  value.replace(/[&<>"']/g, (char) => {
    switch (char) {
      case '&':
        return '&amp;';
      case '<':
        return '&lt;';
      case '>':
        return '&gt;';
      case '"':
        return '&quot;';
      default:
        return '&#39;';
    }
  });

const highlight = (text: string, query: string) => {
  const safe = escapeHtml(text);
  const tokens = Array.from(
    new Set(
      query
        .toLowerCase()
        .split(/\s+/)
        .filter((token) => token.length >= 2)
        .map((token) => token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')),
    ),
  );
  if (!tokens.length) return safe;
  try {
    return safe.replace(new RegExp(`(${tokens.join('|')})`, 'gi'), '<mark>$1</mark>');
  } catch {
    return safe;
  }
};

const sanitizeExcerpt = (html: string) => {
  const template = document.createElement('template');
  template.innerHTML = html;
  template.content.querySelectorAll('*').forEach((el) => {
    if (el.tagName !== 'MARK') el.replaceWith(...Array.from(el.childNodes));
  });
  return template.innerHTML.trim();
};

/* Shared lazy resources */
let docsPromise: Promise<{ docs: SearchDoc[]; fuse: Fuse<SearchDoc> | null }> | null = null;

function loadDocs() {
  if (docsPromise) return docsPromise;
  docsPromise = fetch(`${base}search-index.json`)
    .then((response) => (response.ok ? response.json() : []))
    .then((docs: SearchDoc[]) => {
      const fuse = docs.length
        ? new Fuse(docs, {
            includeScore: true,
            ignoreLocation: true,
            threshold: 0.42,
            minMatchCharLength: 2,
            keys: [
              { name: 'title', weight: 0.5 },
              { name: 'course', weight: 0.2 },
              { name: 'tags', weight: 0.15 },
              { name: 'headings', weight: 0.1 },
              { name: 'description', weight: 0.05 },
            ],
          })
        : null;
      return { docs, fuse };
    })
    .catch(() => ({ docs: [] as SearchDoc[], fuse: null }));
  return docsPromise;
}

interface PagefindModule {
  init?: () => Promise<void>;
  search: (query: string) => Promise<{
    results: Array<{ data: () => Promise<Record<string, unknown>> }>;
  }>;
}

let pagefindPromise: Promise<PagefindModule | null> | null = null;

function loadPagefind(): Promise<PagefindModule | null> {
  if (pagefindPromise) return pagefindPromise;
  pagefindPromise = (async () => {
    try {
      const mod = (await import(/* @vite-ignore */ `${base}pagefind/pagefind.js`)) as PagefindModule;
      if (typeof mod.init === 'function') await mod.init();
      return mod;
    } catch {
      return null;
    }
  })();
  return pagefindPromise;
}

const normalizeUrl = (value: string) => {
  const clean = value.replace(/^\/+/, '');
  const baseClean = base.replace(/^\/+/, '');
  return clean.startsWith(baseClean) ? `/${clean}` : `${base}${clean}`;
};

async function fullTextSearch(query: string): Promise<Hit[]> {
  const pagefind = await loadPagefind();
  if (!pagefind) return [];
  try {
    const search = await pagefind.search(query);
    const top = search.results.slice(0, 8);
    const records = await Promise.all(top.map((result) => result.data()));
    const hits: Hit[] = [];
    for (const record of records) {
      const meta = (record.meta ?? {}) as Record<string, string | undefined>;
      const url = typeof record.url === 'string' ? normalizeUrl(record.url) : '';
      if (!url) continue;
      const kind: Kind = meta.kind === 'course' ? 'course' : 'lab';
      const excerptHtml =
        typeof record.excerpt === 'string' ? sanitizeExcerpt(record.excerpt) : '';
      hits.push({
        kind,
        title: meta.title || 'Untitled',
        url,
        course: meta.course || '',
        code: meta.code || '',
        excerpt: '',
        excerptHtml,
        score: 1,
      });
    }
    return hits;
  } catch {
    return [];
  }
}

async function search(query: string) {
  const { docs, fuse } = await loadDocs();
  const term = query.trim();
  if (!term) return { hits: [] as Hit[], docs, term };
  const lower = term.toLowerCase();

  const fuzzy: Hit[] = [];
  if (fuse && term.length >= 2) {
    const results = fuse.search(term).slice(0, 8);
    results.sort((a, b) => {
      const aPrefix = a.item.title.toLowerCase().startsWith(lower) ? 0 : 1;
      const bPrefix = b.item.title.toLowerCase().startsWith(lower) ? 0 : 1;
      return aPrefix - bPrefix || (a.score ?? 1) - (b.score ?? 1);
    });
    for (const result of results) {
      const doc = result.item;
      fuzzy.push({
        kind: doc.kind,
        title: doc.title,
        url: doc.url,
        course: doc.course,
        code: doc.code,
        excerpt: doc.description,
        score: result.score ?? 0.3,
      });
    }
  } else if (term.length === 1) {
    for (const doc of docs) {
      if (doc.title.toLowerCase().includes(lower)) {
        fuzzy.push({
          kind: doc.kind,
          title: doc.title,
          url: doc.url,
          course: doc.course,
          code: doc.code,
          excerpt: doc.description,
          score: 0.2,
        });
      }
    }
  }

  const ft = term.length >= 2 ? await fullTextSearch(term) : [];
  const seen = new Set(fuzzy.map((hit) => hit.url));
  const hits = [...fuzzy, ...ft.filter((hit) => !seen.has(hit.url))];
  return { hits, docs, term };
}

/* ------------------------------------------------------------------- UI */
function createResultItem(hit: Hit, query: string): HTMLLIElement {
  const li = document.createElement('li');
  li.setAttribute('role', 'option');
  li.setAttribute('aria-selected', 'false');
  const link = document.createElement('a');
  link.className = `search-result search-result--${hit.kind}`;
  link.href = hit.url;

  const icon = document.createElement('span');
  icon.className = 'search-result__icon';
  icon.innerHTML = ICONS[hit.kind];

  const body = document.createElement('span');
  body.className = 'search-result__body';

  const meta = document.createElement('span');
  meta.className = 'search-result__meta';
  const kind = document.createElement('span');
  kind.className = 'search-result__kind';
  kind.textContent = hit.kind === 'course' ? 'Course' : 'Lab';
  meta.append(kind);
  if (hit.kind === 'lab' && hit.course) {
    const course = document.createElement('span');
    course.textContent = hit.code ? `${hit.code} · ${hit.course}` : hit.course;
    meta.append(course);
  } else if (hit.kind === 'course' && hit.code) {
    const code = document.createElement('span');
    code.textContent = hit.code;
    meta.append(code);
  }

  const title = document.createElement('span');
  title.className = 'search-result__title';
  title.innerHTML = highlight(hit.title, query);

  body.append(meta, title);

  if (hit.excerptHtml) {
    const excerpt = document.createElement('span');
    excerpt.className = 'search-result__excerpt';
    excerpt.innerHTML = hit.excerptHtml;
    body.append(excerpt);
  } else if (hit.excerpt) {
    const excerpt = document.createElement('span');
    excerpt.className = 'search-result__excerpt';
    excerpt.textContent = hit.excerpt;
    body.append(excerpt);
  }

  const go = document.createElement('span');
  go.className = 'search-result__go';
  go.innerHTML = ICONS.arrow;

  link.append(icon, body, go);
  li.append(link);
  return li;
}

function wireRoot(root: HTMLElement) {
  const input = root.querySelector<HTMLInputElement>('[data-search-input]');
  const resultsEl = root.querySelector<HTMLElement>('[data-search-results]');
  const statusEl = root.querySelector<HTMLElement>('[data-search-status]');
  if (!input || !resultsEl || !statusEl) return;

  const filterButtons = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-search-filter]'));
  const clearButton = root.querySelector<HTMLButtonElement>('[data-search-clear]');
  const isPage = root.dataset.searchMode === 'page';

  let filter: 'all' | Kind = 'all';
  let hits: Hit[] = [];
  let allDocs: SearchDoc[] = [];
  let term = '';
  let activeIndex = -1;
  let sequence = 0;
  let timer = 0;

  const syncUrl = (value: string) => {
    if (!isPage) return;
    const url = new URL(window.location.href);
    if (value.trim()) url.searchParams.set('q', value.trim());
    else url.searchParams.delete('q');
    window.history.replaceState(null, '', url);
  };

  const updateClear = () => {
    if (clearButton) clearButton.hidden = input.value.length === 0;
  };

  const setActive = (index: number) => {
    const items = Array.from(resultsEl.querySelectorAll<HTMLAnchorElement>('a.search-result'));
    if (!items.length) {
      activeIndex = -1;
      return;
    }
    activeIndex = ((index % items.length) + items.length) % items.length;
    items.forEach((item, i) => {
      const active = i === activeIndex;
      item.classList.toggle('is-active', active);
      const option = item.closest('[role="option"]');
      option?.setAttribute('aria-selected', String(active));
      if (active) option?.scrollIntoView({ block: 'nearest' });
    });
    const option = items[activeIndex].closest('[role="option"]');
    if (option?.id) input.setAttribute('aria-activedescendant', option.id);
  };

  const applyFilter = (items: Hit[]) =>
    filter === 'all' ? items : items.filter((item) => item.kind === filter);

  const renderEmpty = (message: string, showSuggestions = true) => {
    const wrapper = document.createElement('li');
    wrapper.className = 'search-empty';
    const strong = document.createElement('strong');
    strong.textContent = message;
    wrapper.append(strong);

    if (showSuggestions) {
      const tags = Array.from(new Set(allDocs.flatMap((doc) => doc.tags))).slice(0, 6);
      if (tags.length) {
        const hint = document.createElement('span');
        hint.textContent = 'Try one of these topics:';
        wrapper.append(hint);
        const suggestions = document.createElement('span');
        suggestions.className = 'search-suggestions';
        for (const tag of tags) {
          const button = document.createElement('button');
          button.type = 'button';
          button.textContent = tag;
          button.addEventListener('click', () => {
            input.value = tag;
            updateClear();
            syncUrl(tag);
            void execute(tag);
            input.focus();
          });
          suggestions.append(button);
        }
        wrapper.append(suggestions);
      }
    }
    resultsEl.replaceChildren(wrapper);
  };

  const renderHits = () => {
    const visible = applyFilter(hits);
    activeIndex = -1;
    input.removeAttribute('aria-activedescendant');
    if (!visible.length) {
      resultsEl.replaceChildren();
      renderEmpty(
        term ? `No ${filter === 'all' ? '' : filter + ' '}matches for "${term}"` : 'Nothing has been published yet.',
        true,
      );
      return;
    }
    const fragment = document.createDocumentFragment();
    visible.forEach((hit, index) => {
      const item = createResultItem(hit, term);
      item.id = `${root.id || 'search'}-result-${index}`;
      const link = item.querySelector('a');
      if (link) {
        link.addEventListener('mouseenter', () => {
          const items = Array.from(resultsEl.querySelectorAll<HTMLAnchorElement>('a.search-result'));
          activeIndex = items.indexOf(link);
          items.forEach((el, i) => {
            const active = i === activeIndex;
            el.classList.toggle('is-active', active);
            el.closest('[role="option"]')?.setAttribute('aria-selected', String(active));
          });
        });
      }
      fragment.append(item);
    });
    resultsEl.replaceChildren(fragment);
  };

  const renderQuick = () => {
    term = '';
    hits = allDocs
      .filter((doc) => filter === 'all' || doc.kind === filter)
      .map((doc) => ({
        kind: doc.kind,
        title: doc.title,
        url: doc.url,
        course: doc.course,
        code: doc.code,
        excerpt: doc.description,
        score: 0,
      }));
    renderHits();
    if (!hits.length) {
      statusEl.textContent = allDocs.length ? 'No items in this filter yet.' : 'No labs or courses published yet.';
    } else if (term === '' && input.value.trim() === '') {
      const courses = allDocs.filter((doc) => doc.kind === 'course').length;
      const labs = allDocs.filter((doc) => doc.kind === 'lab').length;
      statusEl.textContent = `${courses} ${courses === 1 ? 'course' : 'courses'} · ${labs} ${labs === 1 ? 'lab' : 'labs'}`;
    }
  };

  async function execute(raw: string) {
    const mySequence = ++sequence;
    const value = raw.trim();
    updateClear();
    if (!value) {
      renderQuick();
      return;
    }
    statusEl.textContent = 'Searching…';
    const result = await search(value);
    if (mySequence !== sequence) return;
    allDocs = result.docs;
    term = result.term;
    hits = result.hits;
    renderHits();
    const visible = applyFilter(hits);
    if (!visible.length) {
      statusEl.textContent = `No matches for "${term}"`;
    } else {
      statusEl.textContent = `${visible.length} ${visible.length === 1 ? 'result' : 'results'}`;
    }
  }

  const schedule = () => {
    const value = input.value;
    updateClear();
    syncUrl(value);
    window.clearTimeout(timer);
    timer = window.setTimeout(() => void execute(value), 120);
  };

  input.addEventListener('input', schedule);
  input.addEventListener('focus', () => {
    void loadDocs();
  });

  input.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActive(activeIndex + 1);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActive(activeIndex - 1);
    } else if (event.key === 'Enter') {
      const items = Array.from(resultsEl.querySelectorAll<HTMLAnchorElement>('a.search-result'));
      if (!items.length) return;
      event.preventDefault();
      const target = items[activeIndex >= 0 ? activeIndex : 0];
      if (target) window.location.href = target.href;
    }
  });

  filterButtons.forEach((button) => {
    button.addEventListener('click', () => {
      const value = button.dataset.searchFilter;
      filter = value === 'courses' ? 'course' : value === 'labs' ? 'lab' : 'all';
      filterButtons.forEach((other) =>
        other.setAttribute('aria-pressed', String(other === button)),
      );
      if (input.value.trim()) void execute(input.value);
      else renderQuick();
      input.focus();
    });
  });

  clearButton?.addEventListener('click', () => {
    input.value = '';
    updateClear();
    syncUrl('');
    void execute('');
    input.focus();
  });

  renderQuick();
  void loadDocs().then(({ docs }) => {
    allDocs = docs;
    if (!input.value.trim()) renderQuick();
  });

  if (input.value.trim()) void execute(input.value);
}

function setupDialog() {
  const dialog = document.querySelector<HTMLDialogElement>('#site-search');
  if (!dialog) return;
  let wired = false;

  const open = () => {
    if (!wired) {
      wireRoot(dialog);
      wired = true;
    }
    if (!dialog.open) {
      if (typeof dialog.showModal === 'function') dialog.showModal();
      else dialog.setAttribute('open', '');
    }
    const input = dialog.querySelector<HTMLInputElement>('[data-search-input]');
    requestAnimationFrame(() => {
      input?.focus();
      input?.select();
    });
  };

  const close = () => {
    if (!dialog.open) return;
    if (typeof dialog.close === 'function') dialog.close();
    else dialog.removeAttribute('open');
  };

  document.querySelectorAll<HTMLElement>('[data-search-open]').forEach((button) => {
    button.addEventListener('click', (event) => {
      event.preventDefault();
      open();
    });
  });

  dialog.querySelector('[data-search-close]')?.addEventListener('click', close);
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) close();
  });
  // Close on Escape ourselves as well as through the native dialog cancel
  // event, so the behaviour matches across browsers and automation.
  dialog.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      close();
    }
  });

  document.addEventListener('keydown', (event) => {
    const target = event.target as HTMLElement | null;
    const editing =
      !!target &&
      (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);
    const isShortcut = (event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k';
    if (isShortcut) {
      event.preventDefault();
      if (dialog.open) close();
      else open();
      return;
    }
    if (event.key === '/' && !editing && !dialog.open) {
      event.preventDefault();
      open();
    }
  });
}

function setupPage() {
  const root = document.querySelector<HTMLElement>('[data-search][data-search-mode="page"]');
  if (!root) return;
  const input = root.querySelector<HTMLInputElement>('[data-search-input]');
  if (!input) return;
  const initial = new URLSearchParams(window.location.search).get('q') ?? '';
  if (initial) input.value = initial;
  wireRoot(root);
}

function init() {
  setupDialog();
  setupPage();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init, { once: true });
} else {
  init();
}
