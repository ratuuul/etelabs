/**
 * Small rehype transforms applied to every Markdown file:
 *
 *  - GitHub-style alerts (> [!TIP]) become styled <aside class="callout">.
 *  - Tables are wrapped in a horizontally scrollable region.
 *  - External links open in a new tab with safe rel attributes.
 *  - h2/h3 headings receive a slug id and a small anchor link.
 *  - Standalone images become figures whose caption is the alt text.
 *  - Images are lazy-loaded and decoded off the main thread.
 */

const CALLOUTS = {
  note: { title: 'Note', kind: 'note' },
  tip: { title: 'Tip', kind: 'tip' },
  important: { title: 'Important', kind: 'important' },
  warning: { title: 'Warning', kind: 'warning' },
  caution: { title: 'Caution', kind: 'caution' },
};

const textOf = (node) => {
  if (!node) return '';
  if (node.type === 'text') return node.value ?? '';
  if (!Array.isArray(node.children)) return '';
  return node.children.map(textOf).join('');
};

export function slugify(value) {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^\p{L}\p{N}\s-]/gu, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

export function rehypeContent() {
  const usedSlugs = new Map();
  const uniqueSlug = (text) => {
    const base = slugify(text) || 'section';
    const count = usedSlugs.get(base) ?? 0;
    usedSlugs.set(base, count + 1);
    return count === 0 ? base : `${base}-${count}`;
  };

  const visit = (node, fn) => {
    fn(node);
    if (!Array.isArray(node.children)) return;
    for (const child of node.children) visit(child, fn);
  };

  return (tree) => {
    usedSlugs.clear();

    // Callouts, tables, links, images first.
    visit(tree, (node) => {
      if (!Array.isArray(node.children)) return;

      // A table that already sits inside a scroll wrapper must not be wrapped
      // again when the visitor descends into the wrapper it just created.
      const insideTableScroll =
        node.type === 'element' &&
        Array.isArray(node.properties?.className) &&
        node.properties.className.includes('table-scroll');

      node.children = node.children.map((child) => {
        if (child.type !== 'element') return child;

        // Callouts
        if (child.tagName === 'blockquote') {
          const first = child.children?.find((c) => c.type === 'element');
          if (!first || first.tagName !== 'p') return child;
          const raw = textOf(first);
          const match = raw.match(/^\[!(\w+)\]\s*/);
          if (!match) return child;
          const key = match[1].toLowerCase();
          const meta = CALLOUTS[key];
          if (!meta) return child;

          const marker = `[!${match[1]}]`;
          // Remove the marker text (and any leading whitespace) from the first paragraph.
          let removed = false;
          const strip = (n) => {
            if (removed || !Array.isArray(n.children)) return;
            n.children = n.children.map((c) => {
              if (removed) return c;
              if (c.type === 'text') {
                const idx = c.value.indexOf(marker);
                if (idx !== -1) {
                  removed = true;
                  return { type: 'text', value: c.value.slice(idx + marker.length).replace(/^\s+/, '') };
                }
              } else {
                strip(c);
              }
              return c;
            }).filter((c) => !(c.type === 'text' && c.value === ''));
          };
          strip(first);

          // Markdown blockquotes can carry whitespace text nodes around the
          // paragraph, so drop the first paragraph by identity, not by index.
          const rest = child.children.filter(
            (c) => c !== first && !(c.type === 'text' && !c.value.trim()),
          );
          const body = [];
          const firstText = textOf(first).trim();
          const firstHasMedia = JSON.stringify(first).includes('"img"');
          if (firstText || firstHasMedia) body.push(first);
          body.push(...rest);

          return {
            type: 'element',
            tagName: 'aside',
            properties: { className: ['callout', `callout--${meta.kind}`], role: 'note' },
            children: [
              {
                type: 'element',
                tagName: 'p',
                properties: { className: ['callout__title'] },
                children: [{ type: 'text', value: meta.title }],
              },
              ...body,
            ],
          };
        }

        // Table scroll wrapper
        if (child.tagName === 'table' && !insideTableScroll) {
          return {
            type: 'element',
            tagName: 'div',
            properties: { className: ['table-scroll'], tabIndex: 0, role: 'region', ariaLabel: 'Table, scroll horizontally if needed' },
            children: [child],
          };
        }

        // External links
        if (child.tagName === 'a') {
          const href = child.properties?.href;
          if (typeof href === 'string' && /^https?:\/\//i.test(href)) {
            child.properties = {
              ...child.properties,
              target: '_blank',
              rel: ['noopener', 'noreferrer'],
            };
          }
        }

        // A paragraph holding one image becomes a figure. The alt text stays
        // on the image and doubles as the caption, so authors write it once.
        if (child.tagName === 'p') {
          const meaningful = (child.children ?? []).filter(
            (c) => !(c.type === 'text' && !c.value.trim()),
          );
          if (
            meaningful.length === 1 &&
            meaningful[0].type === 'element' &&
            meaningful[0].tagName === 'img'
          ) {
            const img = meaningful[0];
            const alt = typeof img.properties?.alt === 'string' ? img.properties.alt.trim() : '';
            const frameChildren = [
              {
                // Keeps wide diagrams legible on narrow screens: the image pans
                // sideways inside this region instead of shrinking to fit.
                type: 'element',
                tagName: 'div',
                properties: {
                  className: ['figure-scroll'],
                  tabIndex: 0,
                  role: 'group',
                  ariaLabel: 'Image, swipe or scroll sideways to pan',
                },
                children: [img],
              },
            ];
            const children = [
              {
                type: 'element',
                tagName: 'div',
                properties: { className: ['figure-frame'] },
                children: frameChildren,
              },
              {
                type: 'element',
                tagName: 'span',
                properties: { className: ['figure-hint'], ariaHidden: 'true' },
                children: [{ type: 'text', value: 'Swipe to pan' }],
              },
            ];
            if (alt) {
              children.push({
                type: 'element',
                tagName: 'figcaption',
                properties: {},
                children: [{ type: 'text', value: alt }],
              });
            }
            return {
              type: 'element',
              tagName: 'figure',
              properties: { className: ['figure-zoomable'] },
              children,
            };
          }
        }

        // Expressive Code blocks are excluded from the Pagefind index with
        // --exclude-selectors in the build script, because they are generated
        // after this plugin runs.

        // Images
        if (child.tagName === 'img') {
          child.properties = {
            loading: 'lazy',
            decoding: 'async',
            ...child.properties,
          };
        }

        return child;
      });
    });

    // Headings: id + anchor link.
    visit(tree, (node) => {
      if (node.type !== 'element') return;
      if (!['h2', 'h3'].includes(node.tagName)) return;
      const text = textOf(node);
      if (!text.trim()) return;
      const id = uniqueSlug(text);
      node.properties = { ...node.properties, id };
      if (!Array.isArray(node.children)) node.children = [];
      if (!node.children.some((c) => c.properties?.className?.includes?.('heading-anchor'))) {
        node.children.push({
          type: 'element',
          tagName: 'a',
          properties: { href: `#${id}`, className: ['heading-anchor'], ariaHidden: 'true', tabIndex: -1 },
          children: [{ type: 'text', value: '#' }],
        });
      }
    });
  };
}
