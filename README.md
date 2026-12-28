# Annapurna Vadaparty — academic website

A plain static site: hand-written HTML, **one** shared stylesheet (`/style.css`), and a
small amount of vanilla JavaScript. No framework, no build step, no `fetch()`. It opens
correctly from `file://` for local preview and is meant to be dropped straight into a
GitHub Pages repo.

## Quick start

1. Put the contents of this folder at the **root** of the `apvadaparty.github.io` repo
   (so `index.html` is at the repo root).
2. Commit and push. GitHub Pages serves the site at `https://apvadaparty.github.io/`.
3. `.nojekyll` is included so Pages serves the files as-is.

All internal paths are **root-relative** (e.g. `/style.css`, `/teaching/`), which is
correct for a user/organization Pages site served from the domain root. If you ever move
the site into a *project* repo served from a subpath, those root-relative paths would need
a prefix — but for `apvadaparty.github.io` they are correct as written.

## File tree

```
/
├── index.html                      Home (the chalkboard and the prose bio)
├── style.css                       The one shared stylesheet
├── chalk-eraser.js                 Eraser and chalk that work on the banner
├── board-play.js                   Homepage: brain/book loop, and dragging the photo and sticky-note menu
├── chalk/                          Layers of the homepage tagline, for the loop
├── tools/check.py                  Checks the site against the rules (run it yourself)
├── tools/pubs.py                   Refreshes the publication list from OpenAlex
├── .nojekyll                       Tell Pages: serve as-is
├── research/index.html             Research: areas, lab affiliations, projects
├── research/publications.js        Publication DATA (generated) + its renderer
├── faq/index.html                  Student FAQ
├── blog/index.html                 Blog: list of posts
├── talks/index.html                Talks
├── story/index.html                Placeholder; not in the menu
└── teaching/
    ├── index.html                  Courses I instruct (JS) + TA/staff list (static)
    ├── teaching-methods/           Teaching Methods (home, schedule, about)
    ├── courses.js                  Data + renderer for the instructor-course list
    └── cse151b/                    A fully self-contained course (see "Archiving")
        ├── index.html              Course home
        ├── schedule.js             Schedule DATA
        ├── cse151b_syllabus.pdf
        ├── schedule/               The schedule grid (render-schedule.js draws ../schedule.js)
        ├── grading/index.html      Assessments & grading standards
        ├── assignments/            Assignment handouts
        ├── exams/                  Practice exams
        ├── project/index.html
        ├── gallery/                Student projects
        ├── slides/                 Lecture slides
        └── office-hours/index.html Help
```

## How the site works

**Routes are folders with an `index.html`.** Clean URLs (`/research/`, `/teaching/cse151b/schedule/`)
come for free; there is no router.

**Three regions are JavaScript-rendered.** Everything else is authored HTML.

1. The **schedule grid** on `teaching/cse151b/schedule/index.html`, rendered from
   `schedule.js` by `schedule/render-schedule.js` into `<div id="schedule">`.
2. The **instructor-course list** on `teaching/index.html`, rendered by `courses.js`
   into `<div id="course-list">`.
3. The **publication list** on `research/index.html`, rendered by
   `research/publications.js` into `<div id="pub-list">`.

Each region has a `<noscript>` fallback in the HTML, so with JavaScript off the schedule
points to the syllabus PDF, the course list still shows CSE 151B, and the publication list
still shows every paper. `courses.js` and `publications.js` each hold their data *and*
their render function; the schedule keeps them in the two files above.

The publication list is the only one whose data is **generated**: `python3 tools/pubs.py`
refreshes it from OpenAlex. See "Update the publication list" below.

**The top nav is hardcoded, identical on every page, between markers:**

```html
<!-- NAV:START ... -->   ...   <!-- NAV:END -->
```

The block is byte-identical across all pages **except** the single `aria-current="page"`
attribute that marks the current page. It uses root-relative hrefs, which is what lets the
block be identical at every folder depth. A nav change is a find-and-replace between the
markers, after which you re-apply `aria-current` on each page's current link.

**The course sub-nav is also marked**, between `<!-- COURSE-NAV:START -->` and
`<!-- COURSE-NAV:END -->`. It uses **relative** paths (not root-relative) on purpose, so a
whole course folder can be copied to an archive subfolder with nothing to rewrite (see
below). Relative paths depend on depth, so the block exists in **two forms**:

- a **course-home** form (`schedule/`, `assignments/`, …) on `cse151b/index.html`, and
- a **sub-page** form (`../schedule/`, `../assignments/`, …) on the seven sub-pages.

The seven sub-pages share one identical block; the home page has the other. This two-form
split is the deliberate cost of making archival copies self-contained — see the next
section. (The top nav does *not* have this problem because it is root-relative and points
at site-level pages, which is also what an archived copy should still link back to.)

## Common edits

**Add a course you instruct.** Add an object to `COURSES` in `teaching/courses.js` and
create its folder under `teaching/`. The hardcoded nav does not change. Update the
`<noscript>` list in `teaching/index.html` to match (it mirrors the rendered list).

**Add or edit a schedule week or item.** Edit `SCHEDULE.weeks` in
`teaching/cse151b/schedule.js`. Each day is `{ weekday, date, lanes: {...} }`; a lane
(`materials`, `duePre`, `lecture`, `discussion`, `assessment`, `due`) is a list of
`{ text, href? }`. An item **with** an `href` renders as a link; **without** one it renders as
plain text, which is how we avoid dead links.

**Change the nav.** Edit the block between `NAV:START`/`NAV:END` on one page, paste the
identical block onto the others, then set `aria-current="page"` on the right link per page.

**Update a reading.** Readings and videos live in the schedule: edit that day's `materials` in
`teaching/cse151b/schedule.js`.

**Update the publication list.** Run `python3 tools/pubs.py` (add `--dry-run` to preview).
It refetches from OpenAlex and rewrites both the `PUBS` array in `research/publications.js`
and the matching `<noscript>` list in `research/index.html`, so the two cannot drift. Only
the text between the `PUBS:START/END` and `PUBS-NOSCRIPT:START/END` markers is touched;
the render function around it is hand-written and is left alone.

Two things to know before editing it by hand:

- It reads an OpenAlex **author id**, not a name. Three researchers publish as "Annapurna
  Vadaparty" — a gynecologic oncologist and a cardiology researcher are the other two — so
  a name-based lookup pulls in their papers. Do not change `AUTHOR` in `tools/pubs.py`.
- arXiv preprints are left out on purpose. A paper that was a preprint and later appeared
  at a venue is kept, under the venue.

A record OpenAlex gets wrong is corrected in the `FIXES` table in `tools/pubs.py`, keyed by
DOI, so the correction survives the next refresh. Editing `PUBS` directly does not.

**Archive an offering.** Copy the whole `cse151b/` folder to, e.g., `cse151b/su26/`.
Because the course sub-nav, `schedule.js`, and `cse151b_syllabus.pdf` are all referenced with
relative paths, the copy works with no edits. Then edit the files at the **bare** route
(`cse151b/`) to become the new offering, and add a link to the archived one in the
"Previous offerings" list on the course home (there is a commented example there).

## Checking your work

```
python3 tools/check.py
```

Lists anything that breaks a yes/no rule: main headings, alt text, matching menus, broken
links, contrast, unused fonts. `FAIL` needs fixing; `LOOK` is a judgment call. It never
changes a file. Add `--shots some-folder` to also save computer- and phone-size
screenshots of the main pages (needs Playwright and Chrome).

## Design tokens

Defined as CSS custom properties at the top of `style.css`:

- `--bg #fafaf7` soft off-white background · `--band #f5f5f5` table header band
- `--text #333333` body text · `--heading #222222` headings
- `--accent #3a5a40` chalkboard green, the one accent: links and `h3`s
- `--accent-dark #2a4430` visited links · `--accent-soft #d4e5d6` hover backgrounds
- `--muted #595959` and `--faint #6a6a6a` secondary text · `--rule #eaeaea` hairlines

The course sites replace the accent: plum `#5f2c6b` for CSE 151B, forest green `#1a5c38` for
Teaching Methods. Type is Lato throughout. The homepage board has a few approved extras of
its own (yellow notes, Caveat handwriting, shadows); they are listed in `CLAUDE.md`.

Text/background pairs should meet WCAG AA for normal text. The schedule is a real `<table>`.
Skip link, visible keyboard focus, and `prefers-reduced-motion` are all in.

## Content & privacy decisions

- **Course staff are listed by name only** — no bios, photos, or contact details — per the
  privacy direction.
- **"Recitation" is rendered as "Discussion"** everywhere, by decision.
- **Populate, don't hallucinate.** A pre-lecture item is linked only when a real URL
  exists for it; otherwise it is plain text. Items the syllabus left as TODO are shown as a
  visibly-marked "to be finalized" (`.tbd`) rather than invented. The Research page's
  publication list is generated from OpenAlex rather than typed by hand, for the same reason.
- **Videos come only from the supplied pre-lecture video list** (verified titles + YouTube
  IDs), to avoid inventing video references.

## Gaps log

Everything below was unfinished, unspecified, or flagged in the source material. None of it
was invented; each is surfaced on the page as "to be finalized" or left as plain text.

**Marked "to be finalized" on the pages:**

- Schedule / readings — Week 2 Tue: the in-class **CNN activity** (syllabus TODO to create it).
- Schedule / readings — Week 2 Wed: **remaining topics for Exam 1** (syllabus TODO).
- Schedule / readings — Week 4 Mon: reading/video to prepare for **Jay McClelland's** guest talk (unspecified).
- Schedule / readings — Week 4 Wed: reading/video to prepare for **Gary Cottrell's** guest talk (unspecified).
- Course home — learning outcomes: the **"additional topics"** under advanced topics.
- Assignments — standards for **oral assessments**, **Learning Process & Resource Reflections**, and **pre-lecture homeworks for correctness** (empty in the syllabus).
- Assignments — the standards-based-grading **reference link** (Prof. Joe Politz); no URL was given, so the name is mentioned without a dead link.
- Assignments — the **oral-exam signup deadline** date.
- Project — the **Communication** track description and the **Kaggle competition** track description (both syllabus TODOs); the **draft rubric**.
- Office hours — **times and locations** (not present in the syllabus).

**Plain text by design (no link, because no URL was provided):** StatQuest chapters
(Ch. 1, 3 and Ch. 2), the 224N PyTorch colab tutorial, "LSTMs" (Week 3 Mon), the
PrairieLearn pre-lecture homeworks, and the pre-course / mid-quarter / end-quarter surveys.

**Flagged in the source video list (⚠️):** two videos carried a ⚠️ marker in the supplied
pre-lecture video file —

- *But what is a GPT? Visual intro to transformers | Chapter 5, Deep Learning* (`wjZofJX0v4M`)
- *Attention in transformers, step-by-step | Deep Learning Chapter 6* (`eMlx5fFNoYc`)

Their titles are used verbatim with the ⚠️ marker removed (it is not part of the title).
Worth a human double-check that each ID maps to the intended 3Blue1Brown chapter before the
quarter starts.

**Worth confirming:** the room code **"COA B30"** is reproduced literally from the syllabus
(no building-name expansion was invented). **Alexander Radulescu's** specific staff role was
not clearly specified, so the three staff are listed together by name under "Teaching staff."
