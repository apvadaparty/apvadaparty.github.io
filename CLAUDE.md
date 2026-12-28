# CLAUDE.md — apvadaparty.github.io

Operating guide for this site. Read this before making changes. The goal is a site
the owner can understand and maintain by hand — **do not regenerate large portions
for a small change.** Make the smallest edit that does the job, and match what is
already there.

See `README.md` for the file tree and step-by-step edit recipes; this file is the
"rules of the road."

---

## What this site is

- A **plain static site** on **GitHub Pages**, served at the domain root
  `https://apvadaparty.github.io/`.
- **Hand-written HTML + one shared stylesheet (`/style.css`) + a little vanilla JS.**
- **No framework, no bundler, no npm, no build step, no `fetch()`.** "Client-side JS"
  means a few small, hand-readable `.js` files — never React or similar.
- **Root-relative paths** (`/style.css`, `/teaching/`). Correct because this is a
  user/organization Pages site at the root. Do not switch to relative-path hacks.
- **Routes are folders with an `index.html`** (`/research/`, `/teaching/cse151b/schedule/`).
  Clean URLs, no router.
- Opens correctly from `file://` — keep it that way (no `fetch`, no build).

---

## Style requirements (the look and feel)

**Do not make it look or feel AI-generated.** The style is academic, intentional,
and minimalist — not shiny. No emojis-as-decoration, no fancy buttons.

**Wording about Annapurna:** in any new or edited site text, avoid third-person pronouns.
Use first person, use the name, or rephrase the sentence. This includes captions, alt
text, page descriptions, and code comments.

**Forbidden:**
- gradient hero sections
- rounded-corner card grids
- drop shadows
- emoji bullets
- oversized centered headings
- pill / badge components
- "Get Started"–style CTA language

**Required:**
- left-aligned body text
- a restrained palette: near-black text on off-white, **one** accent color
- a real typographic hierarchy from a deliberate type choice (a serif, or a clean
  system/sans stack — chosen on purpose, not default)
- genuine `<table>` elements for tabular data
- links that visibly read as links

**Current realization of the palette/type (keep consistent unless asked to change):**
- Background: **soft off-white `#fafaf7`**; header/table band `#f5f5f5`.
- Main accent: **chalkboard green `#3a5a40`** (with `#2a4430` for stronger/visited).
  Minimal number of accent colors.
- The course sites each swap in their own single accent: CSE 151B is plum `#5f2c6b`,
  Teaching Methods is forest green `#1a5c38`.
- Type: **Lato** throughout, loaded from Google Fonts. (Caveat is for the homepage board
  only; see the exceptions below.)
- Greys for secondary text are contrast-checked **against the `#fafaf7` page background**:
  `--muted #595959` (6.7:1), `--faint #6a6a6a` (5.17:1, AA). Do not lighten these past AA —
  `--faint` has only 0.67 of headroom over the 4.5:1 floor. (The older 7:1 / 5.4:1 figures
  were measured against pure white.)

### Homepage exceptions (approved by the owner — do not "fix" these)

The homepage chalkboard is meant to look like real objects on a real board. These apply to
the **homepage only**; every other page follows the rules above.

- **Shadows and small gradients** on things that imitate real objects: the polaroid,
  sticky notes, magnets, and ledge. Nowhere else.
- **Yellow**, for the sticky-note menu only.
- **Caveat** (handwriting), for the sticky notes and the name on the polaroid only.
- **More JavaScript than usual**, in `board-play.js` (the brain/book loop, dragging,
  coloring in). The page must still look right and its menu must still work without it.

Rules for working on it:

- **The big homepage board and the slim banner on the other pages are different.** The
  `BANNER` block in `index.html` is its own version; do not copy one over the other. The
  other personal pages (research, teaching, story, faq, blog, talks) share one banner.
- **The eraser and chalk are drawn once per page** (`chalk-tray-deco`) and again as the
  cursors in `style.css`. If you change how one looks, change all of them.
- **Phones get their own homepage layout** (860px and below: plain links, a short board, and
  the polaroid beside the intro). Check every homepage change at phone width too.
- **Motion** stops when the pointer leaves, and stays off for people who have asked their
  device for reduced motion.

---

## Accessibility (required, not optional)

- **Semantic HTML** and landmarks (`<header>`, `<main id="main">`, `<nav>`, `<footer>`).
- A **skip link** to `#main` on every page; `<html lang="en">`; a single `<h1>` per page.
- **Tables:** real `<table>` with `<th scope="col|row">`.
- **Images:** meaningful `alt` text.
- **Contrast:** meet **WCAG AA** minimum (4.5:1 normal text, 3:1 large). When picking
  any new color, verify the ratio before using it.
- **Links must not rely on color alone** (the green sits near body-text luminance):
  links in prose/lists carry an underline; grouped nav bars may stay underline-free
  because they read as navigation.
- **Keyboard:** everything reachable and operable; **visible focus states**
  (`:focus-visible` outline) — do not remove them.
- Each `<nav>` has an `aria-label`; the current page's link has `aria-current="page"`,
  styled visibly.

---

## Maintainability & compatibility

- Keep it **understandable, modular, and small** so the owner can edit it directly.
- **Mobile-friendly** across device sizes (the layout already reflows; test narrow
  widths — the schedule grid stacks below 700px).
- **Browser-friendly** across common browsers; stick to widely-supported CSS/JS.
- All styling lives in the **one** `style.css`. Do not add per-page `<style>` blocks
  or inline styles for theming.

---

## Navigation — hardcoded, NOT data-driven

The top nav and the course sub-nav are **plain HTML written directly in each page**,
not injected by JS — so they work with JS off and appear in view-source (no `<noscript>`
needed).

- **Top nav** (personal site pages): `Home · Teaching · Student FAQ · Research · Talks · Blog`, wrapped in
  `<!-- NAV:START — keep identical across all pages --> … <!-- NAV:END -->`. The homepage
  shows this same block as sticky notes; that is styling only.
- **Course sub-nav** (CSE 151B pages): `Home · Schedule · Grading ·
  Assignments · Exams · Project · Gallery · Help`, wrapped in
  `<!-- COURSE-NAV:START … --> … <!-- COURSE-NAV:END -->`.
- The block between markers must be **identical** across the pages that use it
  (only `aria-current="page"` differs per page). Changing the nav is a mechanical
  **find-and-replace between the markers** — not a hunt.
- Mark the current page with `aria-current="page"` and keep its visible styling.

**Intentional exception:** the CSE 151B course pages **omit the personal top nav**
entirely, so the course site stays about the course, not the owner. They carry only
the course sub-nav (which starts with `Home`, the course home). Do not re-add the
personal nav to course pages.

---

## Data-driven (JS-rendered) parts — schedule, course list, publications ONLY

Exactly **three** regions are rendered from data at load time; everything else is
authored HTML.

1. **Schedule grid** — `teaching/cse151b/schedule/index.html`, rendered from
   `teaching/cse151b/schedule.js` (`const SCHEDULE = …`) by `schedule/render-schedule.js`
   into `<div id="schedule">`.
2. **Instructor course list** — `teaching/index.html`, rendered by `teaching/courses.js`
   (`const COURSES = …`) into its placeholder.
3. **Publication list** — `research/index.html`, rendered by `research/publications.js`
   (`const PUBS = …`) into `<div id="pub-list">`.

Rules:
- Each data set lives in **one `.js` file**, loaded via `<script src>`. `courses.js` and
  `publications.js` also hold their small vanilla render function; the schedule's is in
  `render-schedule.js`.
- **Load the data file by a RELATIVE path** (`src="publications.js"`, `src="../schedule.js"`),
  never root-relative — a root-relative `src` 404s under `file://` and the region renders
  empty, which `<noscript>` does *not* rescue. (Decorative scripts may stay root-relative:
  losing one of those costs an effect, not the content.)
- **No `fetch()`** — so `file://` preview works by just opening the file.
- `courses.js` is the **single source of truth** for which courses exist; the Teaching
  list renders from it. Adding a course does **not** touch the hardcoded nav.
- **All three regions keep a `<noscript>` fallback:** the schedule's points to the syllabus
  PDF; the course list's is a plain static `<ul>` of course names + links; the publication
  list's is a static `<ol>` of every paper — so no page is ever blank without JS.

**The publication list is the one GENERATED region.** `python3 tools/pubs.py` refreshes it
from OpenAlex (Google Scholar has no API, blocks scripts, and truncates author lists to
"et al."), rewriting the `PUBS` array in `research/publications.js` *and* the `<noscript>`
list in `research/index.html` — only between their `PUBS:START/END` and
`PUBS-NOSCRIPT:START/END` markers. The render function outside the markers is hand-written
and is never touched. This is owner-run tooling like `tools/check.py`, **not** a build step:
the generated file is committed, and Pages serves it as-is. Two standing constraints: it
keys on an OpenAlex **author id**, because three researchers publish under the owner's name;
and arXiv preprints are excluded, though a preprint that later appeared at a venue is kept
under the venue. Corrections to a bad OpenAlex record go in the `FIXES` table in
`tools/pubs.py`, keyed by DOI, so they survive the next refresh — editing `PUBS` does not.

---

## Common edit operations

(Keep `README.md` in sync with these.)

- **Add a course:** add an entry to `teaching/courses.js`; create its folder/pages if
  it's a full course. The Teaching list updates itself; the nav does not change.
- **Add a schedule week:** append an object to `SCHEDULE.weeks` in `schedule.js`.
- **Add/edit a schedule item:** edit that day's `lanes` (each lane is a list of text + optional `href`).
- **Change the nav:** find-and-replace the block between `NAV:START/END`
  (or `COURSE-NAV:START/END`) across the relevant pages.
- **Update a reading:** edit the day's `materials` in `teaching/cse151b/schedule.js`.
- **Update the publication list:** run `python3 tools/pubs.py` (`--dry-run` to preview).

---

## Workflow

- **Preview locally:** `python3 -m http.server 8000` from the repo root → `localhost:8000`.
  (The Python server sends no-cache, so edits show on plain refresh.)
- **Run `python3 tools/check.py` after every change** and fix anything marked `FAIL`.
  `LOOK` items are judgment calls: tell the owner, do not silently change them. Only
  Python is needed; it is not a build step and no page depends on it.
- **Commit/push only when the owner asks.** Pushing to `main` auto-triggers the Pages
  build; the live site updates in ~1 min.
- **GitHub Pages caches** `style.css` (`max-age=600`), so after a push the owner may
  need a hard refresh (Cmd+Shift+R) to see CSS changes.
- Keep diffs small and readable; preserve the existing comment style and CSS variables.
