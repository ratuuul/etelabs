# etelabs

Lab write-ups for RUET ETE students. Static site built with [Astro](https://astro.build), [Expressive Code](https://github.com/expressive-code/astro-expressive-code), [Pagefind](https://pagefind.app/) and [Fuse.js](https://fusejs.io/). Student-run and independent: not affiliated with or endorsed by RUET.

This README covers cloning, local setup, adding new posts (labs), pushing to GitHub, and how the site updates automatically on every push via GitHub Actions → GitHub Pages.

## Screenshots

Full-page captures of the built static site (`npm run build`), desktop and mobile.

| Labs index | Lab article |
| --- | --- |
| ![Labs index](screenshots/labs-desktop.jpg) | ![Lab: Entities, relationships and the ER model](screenshots/lab-er-model-desktop.jpg) |

![Course page: Database Management Systems](screenshots/course-dbms-desktop.jpg)

| Home | About |
| --- | --- |
| ![Home](screenshots/home-desktop.jpg) | ![About](screenshots/about-desktop.jpg) |

| Search | 404 |
| --- | --- |
| ![Search](screenshots/search-desktop.jpg) | ![404 page](screenshots/not-found-desktop.jpg) |

| Mobile |
| --- |
| ![Home, mobile](screenshots/home-mobile.jpg) |
| ![Lab: ER model, mobile](screenshots/lab-er-model-mobile.jpg) |

---

## Table of contents

1. [Screenshots](#screenshots)
2. [Prerequisites](#prerequisites)
3. [Clone the repository](#clone-the-repository)
4. [Local development setup](#local-development-setup)
5. [Available commands](#available-commands)
6. [Content structure](#content-structure)
7. [Adding a new post / lab](#adding-a-new-post--lab)
8. [Frontmatter reference](#frontmatter-reference)
9. [Markdown authoring guide](#markdown-authoring-guide)
10. [Publishing a lab](#publishing-a-lab)
11. [Pushing changes to GitHub](#pushing-changes-to-github)
12. [Automatic deployment (site updates on push)](#automatic-deployment-site-updates-on-push)
13. [Configuration & environment variables](#configuration--environment-variables)
14. [Project map](#project-map)
15. [Design notes](#design-notes)
16. [License & affiliation](#license--affiliation)

---

## Prerequisites

- [Node.js](https://nodejs.org/) 22.23.4 or newer (22 LTS recommended)
- [npm](https://www.npmjs.com/) (comes with Node.js)
- A GitHub account and a repository (see [Pushing changes to GitHub](#pushing-changes-to-github))
- Git installed ([git-scm.com](https://git-scm.com/))

---

## Clone the repository

```bash
# Clone the repo (replace <your-username> with your GitHub username)
git clone https://github.com/<your-username>/etelabs.git
cd etelabs
```

If you cloned with SSH instead:

```bash
git clone git@github.com:<your-username>/etelabs.git
cd etelabs
```

---

## Local development setup

```bash
# Install dependencies
npm install

# Start the dev server
npm run dev
```

Open http://localhost:4321/etelabs/ (the base path is `/etelabs/` by default). The site hot-reloads as you edit files.

```bash
# Preview the production build locally
npm run build
npm run preview
```

---

## Available commands

| Command | What it does |
|---|---|
| `npm run dev` | Start the dev server on `http://localhost:4321/etelabs/` |
| `npm run build` | Build the static site to `dist/`, then build the Pagefind search index |
| `npm run preview` | Serve the built site locally on `http://localhost:4321/etelabs/` |
| `npm run astro` | Run the Astro CLI |
| `npm run new` | Scaffold a course and a lab interactively |
| `npm run new -- <course> <lab-slug> "<title>"` | Scaffold a lab non-interactively |

Search uses Pagefind, which only exists after `npm run build`. On the dev server, fuzzy search over `search-index.json` still works.

---

## Content structure

Everything lives under `src/content/courses/`. One folder per course, one Markdown file per lab.

```text
src/content/courses/
  dbms/
    _course.md            course info (title, code, description, order)
    01-er-model.md        lab, numbered for reading order
    02-relational-algebra.md
    library-schema.svg    optional image, relative to the lab file
  ml/
    _course.md
    01-linear-regression.md
  python/
    _course.md
    01-setup-and-first-script.md
```

### Course file (`_course.md`)

Frontmatter (YAML between `---`):

```md
---
code: CSE 2254            # optional, shown as a chip on the course card
title: Database Management Systems
description: One or two sentences for cards and search.
order: 1                  # position in the catalogue
draft: false              # true hides the course and all its labs
sample: false             # optional, marks the course as placeholder content
---
```

### Lab file

Frontmatter:

```md
---
title: Entities, relationships and the ER model
description: One sentence, shown in listings, search and previews.
updated: 2026-11-18
tags: [er-model, database-design]
cover: ./cover.png        # optional, relative to this Markdown file
coverAlt: Diagram of the library schema
order: 1                  # optional, overrides the number in the filename
draft: false
sample: false
---
```

Order of labs comes from the leading number in the filename (`01-`, `02-`), or from `order` when set. Previous/next links, the course page and the sidebar all follow the same order.

---

## Adding a new post / lab

### Option A: Interactive scaffolder (recommended)

```bash
npm run new
```

Answer the prompts for course slug, lab slug, title, description, tags and course code. It creates `src/content/courses/<course>/_course.md` (if new) and `src/content/courses/<course>/NN-<slug>.md`.

### Option B: Non-interactive

```bash
npm run new -- dbms 05-transactions "Transactions and isolation"
```

This creates `src/content/courses/dbms/05-transactions.md` under an existing `dbms` course.

### Option C: Manual

1. Create a folder `src/content/courses/<course-slug>/`.
2. Create `src/content/courses/<course-slug>/_course.md` with course frontmatter.
3. Create `src/content/courses/<course-slug>/01-<lab-slug>.md` with lab frontmatter and Markdown body.

Never edit `dist/` — it is regenerated on every build and is gitignored.

---

## Frontmatter reference

### Course (`_course.md`)

| Field | Type | Required | Description |
|---|---|---|---|
| `title` | string | yes | Course title |
| `description` | string | yes | Shown on cards and in search |
| `code` | string | no | Course code, shown as a chip (e.g. `CSE 2254`) |
| `order` | number | no | Catalogue position (default `1`) |
| `draft` | boolean | no | `true` hides the course and all its labs |
| `sample` | boolean | no | Marks the course as placeholder content |

### Lab

| Field | Type | Required | Description |
|---|---|---|---|
| `title` | string | yes | Lab title |
| `description` | string | yes | Shown in listings, search and previews |
| `updated` | date | no | Last update date (`YYYY-MM-DD`) |
| `tags` | array | no | Tags, e.g. `[er-model, database-design]` |
| `cover` | string | no | Relative path to an image (e.g. `./cover.png`) |
| `coverAlt` | string | no | Alt text for the cover image |
| `order` | number | no | Overrides the filename number for ordering |
| `draft` | boolean | no | `true` hides the lab |
| `sample` | boolean | no | Marks the lab as a placeholder |

---

## Markdown authoring guide

Standard Markdown works, with relative images resolved from the lab file's folder.

### Images

A paragraph holding a single image becomes a figure, and the alt text doubles as the visible caption:

```md
![Library schema after conversion. Publisher publishes Book, Book has BookCopy, and Loan resolves the many-to-many relationship.](./library-schema.svg)
```

- PNG and JPEG files are converted to WebP at build time.
- SVG files are passed through with their intrinsic width/height.
- Keep diagrams around 1000px wide so they stay sharp on high-density screens.
- Clicking a figure opens it in a zoomable viewer (click/scroll to zoom, drag to pan, `+` `-` `0` arrow keys, `Esc` to close).

### Code blocks

Fenced code blocks get syntax highlighting and a copy button. The header shows the language name unless you give it a title:

````md
```sql title="Students with no enrollments"
SELECT s.name FROM Students s
LEFT JOIN Enrolls e ON e.student_id = s.student_id
WHERE e.student_id IS NULL;
```
````

### Callouts

Use GitHub alert syntax; they render as tinted boxes:

```md
> [!NOTE]
> Explanatory aside.

> [!TIP]
> A shortcut or useful habit.

> [!IMPORTANT]
> Something the reader must not skip.

> [!WARNING]
> A common mistake.

> [!CAUTION]
> Data loss or a failing submission.
```

### Other features

- Headings (`##`, `###`) feed the on-page table of contents, sidebar scrollspy and search.
- Tables scroll sideways on narrow screens.
- Bengali text can be pasted into any Markdown file; the font stack picks up Bornomala for Bengali code points automatically.

---

## Publishing a lab

1. Set `draft: false` (the default once the lab is ready).
2. Run `npm run build` and check the page in `npm run preview`.
3. Commit `src/content/courses/...`. Do not commit `dist/`; the build recreates it.

Placeholder lessons carry `sample: true`. They show a small "Sample write-up" note on the article page and a "Sample course" chip on the course page. Remove sample labs once real notes are ready.

---

## Pushing changes to GitHub

Once you've added or edited labs locally:

```bash
# Stage everything (node_modules/ and dist/ are gitignored)
git add .

# Commit
git commit -m "Add dbms lab 05: transactions and isolation"

# Push to GitHub
git push origin main
```

If this is the first time pushing and you haven't set a remote yet:

```bash
git remote add origin https://github.com/<your-username>/etelabs.git
git branch -M main
git push -u origin main
```

Replace `<your-username>` with your GitHub username. After the push, GitHub Actions builds and deploys the site automatically (see below).

---

## Automatic deployment (site updates on push)

The site updates itself whenever you push to the `main` branch. No manual deploy step is needed.

### How it works

1. You push a new or updated lab to `main` on GitHub.
2. GitHub Actions runs the workflow in `.github/workflows/deploy.yml`.
3. The workflow installs dependencies, runs `npm run build`, and uploads the `dist/` folder.
4. The `actions/deploy-pages` action publishes `dist/` to GitHub Pages.
5. Your site is live at `https://<your-username>.github.io/etelabs/` (or your custom domain).

### One-time setup in GitHub

After creating the repository:

1. Go to your repo on GitHub → **Settings** → **Pages**.
2. Under **Build and deployment** → **Source**, select **GitHub Actions**.
3. Save. The next push to `main` will trigger the first deployment.
4. The site URL will appear on the Pages settings page and in the workflow run summary.

### Workflow file

`.github/workflows/deploy.yml` builds on every push to `main` and on manual `workflow_dispatch`. It uses:

- `SITE_URL` — canonical URL, Open Graph URL, RSS and sitemap (default `https://etelabs.github.io`).
- `BASE_PATH` — path prefix for GitHub Pages (default `/etelabs/`).

Override these as [repository secrets](https://docs.github.com/en/actions/security-guides/using-secrets-in-github-actions) or environment variables if you use a custom domain.

---

## Configuration & environment variables

`astro.config.mjs` reads two environment variables:

```bash
SITE_URL="https://example.com" BASE_PATH="/" npm run build
```

| Variable | Purpose | Default |
|---|---|---|
| `SITE_URL` | Canonical URL, Open Graph, RSS, sitemap | `https://ratuuul.github.io` |
| `BASE_PATH` | Path prefix for all internal links | `/etelabs` |

The build output goes to `dist/`. Deploy the contents of `dist/` to any static host after `npm run build`, or let GitHub Pages handle it via the action above.

`src/lib/site.ts` exposes helpers used throughout the site:

- `url(path)` — prefix an internal path with the base path.
- `absUrl(path)` — absolute URL for canonical / Open Graph / RSS.

---

## Project map

```text
src/
  content/courses/        Markdown courses and labs
  components/             Nav, Footer, SearchDialog, HeroCloud, CourseRail, icons
  layouts/BaseLayout.astro  Head, theme boot script, chrome
  pages/                  Routes, RSS, robots, search index endpoint
  scripts/                hero-cloud.ts (WebGL), site.ts, search.ts, zoom.ts
  styles/                 Design tokens and page styles
  lib/                    Site URLs, content helpers, rehype transforms
scripts/new-lab.mjs       Content scaffolder
ec.config.mjs             Expressive Code settings
astro.config.mjs          Astro config
.github/workflows/deploy.yml  GitHub Actions: build + deploy to Pages
```

---

## Design notes

- **Fonts:** Bricolage Grotesque (display, headings, chips, titles), Satoshi (UI and metadata), Literata (long-form reading), JetBrains Mono NF (code only), Bornomala (Bengali). All subset and served locally from `src/assets/fonts/`.
- **Theme:** light and dark, stored in `localStorage` under `etelabs-theme`, defaults to the system preference. Applied before first paint.
- **Hero:** the home page has no navigation and does not scroll. Its background is a WebGL shader with a CSS gradient fallback, capped to about 30 fps, paused offscreen and reduced to a single frame under `prefers-reduced-motion`.
- **Search:** `Ctrl`/`⌘` + `K` or `/` opens the dialog. `/search/` is the full page. Results merge Fuse.js fuzzy matches with Pagefind full-text hits.
- **Cursor:** SVG arrow with a white outline, cobalt on interactive elements, native I-beam in inputs.

---

## License & affiliation

Student-run and independent: not affiliated with or endorsed by RUET.
