# Writing a front's help

How the help of every ConnectinQ front is written and kept. Each front's `CLAUDE.md` points here.

## Where it lives

A front's help is Markdown in the front's own repository, under `help/`:

```
help/
  topics.json        the order of the topics and their pages (no words, no language)
  include.json       optional: topics taken from another front's repository
  en/
    start.md         the Start tab: its title, a line about the front, and its sections
    changelog.md     the front's changelog
    <page>.md        one file per page
  nl/                optional: a page here replaces the English one in Dutch
  img/               the pictures, named by what they show
```

`topics.json`:

```json
[
  { "id": "generate", "pages": ["generate"] },
  { "id": "machine-files", "pages": ["machine-files", "mob2", "btl"] }
]
```

A topic's id is its first page's id, and its title is that page's title.

The panel shows **Start** first, one tab per topic, and **Changelog** last. Start is the front page
of the help: `start.md`'s title and first paragraph, the search and *What's new*; then a card per
topic (its icon, the `summary:` of its first page, its page count); then the `{#paths}` section of
`start.md`, one card per `###` group; then the other sections of `start.md`, and the index. A
topic with more than one page shows its pages as a row of tabs above the title (a select on a
phone).

```markdown
# produuz.it Manager

One line about what the front is for.

## Start where you work {#paths}

### Starting a project

From the IFC files to the units to build.

- [Projects](docs:project-list)
- [Production counts](docs:quantities)
```

 `?docs=<page>`, `?docs=<page>/<section>` and
`?docs=changelog/<date>` in the address open it on that page, section or release, from any screen.

## A page

```markdown
---
screens: [quantities]              # route names: the help opens on this page from those screens
aliases: [guide/quantities]        # old addresses of the page: earlier ids, old site paths
summary: How many of each design go in each batch.   # a topic's first page: its card on Start
---

# Quantities

What the screen is for, in one or two sentences.

## How each file counts {#how-each-file-counts}

1. Open **Files** and pick an IFC.
2. …

> [!TIP]
> A unit ID must be unique within the project.

See [Update designs](docs:update-designs).
```

- One `#` title. Each `##` is a section and carries its id: `{#lowercase-words}`. `###` goes inside
  a section.
- Allowed: paragraphs, lists, numbered steps, tables, code blocks, pictures, and the callouts
  `> [!TIP]`, `> [!NOTE]` and `> [!WARNING]`. No HTML.
- Links to the help: `docs:page`, `docs:page/section`, and `docs:<app>:page` for another front's
  help. Outside links open in a new tab.
- Pictures: `![What it shows](img/name.png)`.
- A page that moved to another front keeps a stub with only `moved: <app>` in its frontmatter.

## The changelog

`help/en/changelog.md`, newest first:

```markdown
# Changelog

## SOON {#soon}

- 🧮 **Quantities**: …

## 2026-12-15 {#2026-12-15}

- 📖 **Help**: …
- 🐛 **Fixed**: …
```

- New entries go under `## SOON {#soon}`. Only a test build shows it, as *Ready for the next
  release*.
- A release is `## yyyy-mm-dd {#yyyy-mm-dd}`. Nobody writes it by hand: the release to production
  renames `SOON` to that day's date. A second release on the same day is `{#yyyy-mm-dd.2}`. The
  panel writes the date in the reader's language.
- A release dated after today is not shown, in any build.
- The changelog keeps the front's whole history: when a front moves its help here, its old
  releases come with it.
- One bullet per topic, with an emoji. *Fixed* is always the last bullet.
- The dot on the Changelog tab follows the newest dated release. Nothing is bumped by hand.

## The rules

1. **Where.** A front's help is in its own repository, under `help/`. Internal documents (proposals,
   plans, old changelogs) never go there.
2. **When.** A change a user can see updates its page and adds a changelog bullet **in the same
   pull request**. The reviewer checks both.
3. **How it reads.** Written for the person using the screen. Short sentences, one task per
   section. Labels in bold, written exactly as the screen writes them. No file names, functions or
   internal terms.
4. **Pictures.** Made-up data, never a customer. Named by what they show. A screen that changes gets
   its picture redone. A changelog bullet about a visible change gets one, with before and after
   when something is replaced.
5. **Ids are forever.** A page or section id never changes. A renamed page gets a new id and keeps
   the old one in `aliases`.
6. **Languages.** English first. A translation is a separate file with the same section ids. Where
   there is none, the English page shows, with a line saying so.
7. **Included pages are edited at their source.** A page another front includes is changed in the
   repository it comes from, never in the front that shows it.
8. **Moving a page** to another front leaves a `moved:` stub behind.
9. **Nothing public.** The help is shown only inside a signed-in front. It is not published
   anywhere else: no site, no export, no file at a fixed address.
10. **The check** runs in every build and is never skipped.

## The tools

| Piece | What it does |
|---|---|
| `connectinq-ui/help/vite` | The Vite plugin: `cqHelp({ soon })` in `vite.config`. It renders the Markdown at build time and serves `virtual:cq-help`: the manifest, one lazy chunk per page and language, and the search index. Pictures are bundled as hashed assets. |
| `connectinq-ui/help/core` | No look: `parseDocs`, `formatDocs`, `resolveLink`, `searchHelp`, and `useHelpDocs`, which keeps the open page in step with `?docs=`. |
| `connectinq-ui/help/SupportPanel.vue` | The panel of the fronts on connectinq-ui. It takes `docs` (from `useHelpDocs`). |
| `cq-help check` | In the front's `build` script, before the build. It stops on a missing page or picture, a broken `docs:` link, a section without an id, sections that differ between languages, releases out of order, *Fixed* not last, HTML, or a file that is not Markdown or a picture. |
| `cq-help convert-book` | One-off: turns a JSON help book into `help/`, its *What's new* into the changelog with its whole history. |

In a front:

```ts
// vite.config.ts
import cqHelp from 'connectinq-ui/help/vite'
plugins: [vue(), cqHelp({ soon: mode === 'test' })]

// env.d.ts
/// <reference types="connectinq-ui/help/client" />

// the support panel
import * as helpSource from 'virtual:cq-help'
import { useHelpDocs } from 'connectinq-ui/help/core'
const docs = useHelpDocs({ router, source: helpSource, locale, appUrl })
```

`useHelpDocs` watches the address, so it lives as long as the component that calls it. A front
that keeps one instance for the whole app makes it in a scope of its own,
`effectScope(true).run(() => useHelpDocs(...))`: made in a component's setup, it stops loading
pages when that component unmounts.

A front whose readers do not all use every screen passes `visible`: the pages it does not return
leave the topics, the search and the screen pages, and their address opens Start. It is read
inside computed values, so it may follow the signed-in role:

```js
useHelpDocs({ router, source: helpSource, locale, visible: (page) => isManager.value || VIEWER_PAGES.has(page) })
```

Each topic's card on Start takes an icon from `icons`, by topic id: a component (a Lucide icon, or a
glyph that takes `size`) or an icon font class such as `mdi-counter`. A topic with none has no icon.

```ts
useHelpDocs({ router, source: helpSource, locale, icons: { quantities: LucideTable, project: LucideFolderOpen } })
```

```json
"build": "cq-help check && vue-tsc --noEmit && vite build"
```

### Pages from another front

`help/include.json` takes whole topics from another front's repository at build time:

```json
{ "from": "<app key>", "repo": "<owner>/<repo>", "topics": ["<topic>", "…"] }
```

The plugin reads them through the GitHub API with `HELP_GITHUB_TOKEN` (read-only, contents of that
repository only), from the branch `ref` names. A build stops when they cannot be read. They look like
the front's own pages, with a line naming the help they come from. A page the front writes itself
with the same id replaces the included one, and a topic with the same id is one tab: the front's own
pages first, then the included ones. Their links to pages that were not included go to the other
front's help.
