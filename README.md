# connectinq-ui

The shared look of the ConnectinQ front-ends: design tokens, base styles, and a few Vue 3
components. Raleway and Roboto Mono, the ConnectinQ palette, square corners, no shadows except
on floating panels.

## What is in it

| Import | What |
|---|---|
| `connectinq-ui/tokens.css` | The colour, font and shadow tokens (`--cq-*`). The only file with colour literals. |
| `connectinq-ui/base.css` | Type, buttons (`.btn`, `.btn.primary`, `.icon-btn`), fields, cards, tables (`table.cq`), chips, banners, progress, dialog and toast styles. |
| `connectinq-ui/cq.css` | Both of the above. |
| `connectinq-ui/AppLayout.vue` | The frame: the menu on the left, a top bar with the menu as a drawer on a phone, the tabs strip of the open section. |
| `connectinq-ui/SideMenu.vue` | The menu: the mark and the name, sections and their screens (groups that open and close), a rail when folded, links and the account at the foot. |
| `connectinq-ui/AccountMenu.vue` | The user area: avatar, name, badge; a panel with who is signed in, the front's blocks, the language, the theme, the text size, the sign-out and the versions (`versions`). |
| `connectinq-ui/frame` | The frame's types (`FrameSection`, `FrameEntry`, `FrameTab`, `FrameBrand`), `useFolded(key)` and `useFrame()`. |
| `connectinq-ui/tour` | A guided tutorial: `createTourEngine` (which tour runs, its steps, going to a step's page, what is remembered), the memory and the geometry of a step. The front gives its tours, its pages and how to reach them. |
| `connectinq-ui/tour/TourLayer.vue` | The tutorial on the screen: the page dimmed, the step's element (`data-tour`) lit, a card beside it, keyboard, a drawing when the element is missing (`art` slot). |
| `connectinq-ui/tour/TourOffer.vue` | The first-visit offer, asked once. |
| `connectinq-ui/tour/TourList.vue` | The tours, one row each, with *Start* or *Again*. |
| `connectinq-ui/help` | The help of a front: the book's types (chapters, sections, blocks), `helpHtml`, `useHelpNews` (the dot until the newest entry is read), `collectContext` and `safePath` (what a report carries). |
| `connectinq-ui/help/HelpPanel.vue` | The help in a drawer: the book opened on the screen's chapter, a *Tutorials* tab (`tutorials` slot) and a *Report* tab for an issue or a suggestion when the front passes `send`. |
| `connectinq-ui/help/HelpButton.vue` | The `?` that opens it, with a dot while something new is unread. |
| `connectinq-ui/help/SupportButton.vue` | The one button for notifications, help and tickets: its own glyph (two speech bubbles) and an orange dot while anything is unread. |
| `connectinq-ui/help/vite`, `connectinq-ui/help/core`, `connectinq-ui/help/client` | The help written as Markdown in the front's `help/` folder: the Vite plugin that renders it at build time, the core with no look (`useHelpDocs`, `?docs=` in the address, the search) and the types of `virtual:cq-help`. How to write it: `HELP.md`. |
| `connectinq-ui/help/HelpDocs.vue` | The help as tabs (Start, topics, Changelog), drawn inside SupportPanel when the front passes `docs`. |
| `cq-help check`, `cq-help convert-book` | The check that runs in every front's build, and the one-off conversion of a JSON help book. |
| `connectinq-ui/help/SupportPanel.vue` | Its panel: *Notifications*, *Help* and *Tickets* tabs, opened on Notifications. Tickets lists the person's tickets, with *New ticket* at the top opening the form. 760 px wide, the whole window below 1000 px. The front passes the rows, the book and `send`, and reacts to the events. |
| `connectinq-ui/help/HelpBook.vue`, `TicketForm.vue`, `NotificationList.vue` | The three pieces of the panel, for a front that draws them elsewhere. |
| `connectinq-ui/help/TicketThread.vue` | The conversation about one ticket with the team, opened from `TicketForm`'s list when the front passes `loadThread` and `postMessage`. It shows the ticket first (its `description` as plain text, its screenshots), then the conversation under its own heading. |
| `connectinq-ui/help/TicketShots.vue` | The screenshot field of a ticket (thumbnails, progress, add by pick or drop), shown by `TicketForm` and `TicketThread` when the front passes `upload` (a `TicketUpload` from `connectinq-ui/help`: its `add`, `list` and `remove` calls and its limits). `send` then resolves to the new ticket's key. |
| `connectinq-ui/ModalDialog.vue` | A modal on the native `<dialog>`: centred, side drawer, bottom sheet or full screen. |
| `connectinq-ui/PopButton.vue` | A button that opens a floating panel (menus, switchers); a sheet on a phone. |
| `connectinq-ui/CompanySwitch.vue` | The company the account works in, in the side menu; staff change it from a searchable list. |
| `connectinq-ui/AppSwitcher.vue` | The application switcher. The front passes the entries and the texts (`connectinq-ui/switcher`). |
| `connectinq-ui/platform` | The platform's products as the switcher draws them (`PLATFORM`, in the menu's order) and their marks (`MARKS`). The front still decides which entries an account sees, and where each one lives. |
| `connectinq-ui/ToastMessage.vue` | One short message at the bottom of the screen. |
| `connectinq-ui/TestTag.vue` | The `TEST` tag of a build that does not talk to production. |
| `connectinq-ui/theme` | Light, dark or the device's choice: `applyTheme`, `resolveTheme`, and a browser copy for the first paint (`readLocalTheme`, `saveLocalTheme`). |
| `connectinq-ui/size` | Compact, Normal or Large: `applySize`, `resolveSize`, `canCompact`, a browser copy for the first paint (`readLocalSize`, `saveLocalSize`), and `rectToCss`, `screenToCss`, `cssViewport`, `svgPoint` for code that places things from measured positions. |
| `connectinq-ui/display` | `useIsPhone()` (below 600 px), `useIsWide()` (960 px and up). |
| `connectinq-ui/glyphs` | The SVG paths the components draw (Material Design Icons, Apache 2.0). |

Fonts are not bundled: the front loads Raleway (400, 600, 700, 800) and Roboto Mono (400, 500),
for example with `@fontsource`.

## Using it

The package ships its source (`.vue`, `.ts`, `.css`); the front's Vite compiles it. It has two
branches, as the fronts do: **`test`** and **`main`**. A front's `test` branch installs the
library's `test` branch, and its `main` (or `master`) branch installs the library's `main`:

```bash
# on the front's test branch
npm install --save-exact github:produuz-it/connectinq-ui#test
# on the front's main branch
npm install --save-exact github:produuz-it/connectinq-ui#main
```

The lock file pins the commit, so a front moves to the latest library commit only when someone
runs `npm update connectinq-ui` there and commits the lock. When a front merges `test` into
`main`, the dependency is switched back to `#main` in the same merge.

```ts
// main.ts
import 'connectinq-ui/cq.css'
```

The dark theme is `data-cq-theme="dark"` on `<html>`, set by `applyTheme`. To paint the first
screen in the right theme, put this before the bundle in `index.html`, with the front's key:

```html
<script>try{var t=localStorage.getItem('app-theme');if(t==='dark'||(t==='auto'&&matchMedia('(prefers-color-scheme: dark)').matches))document.documentElement.dataset.cqTheme='dark'}catch(e){}</script>
```

The text size is `data-cq-size="compact"` or `"large"` on `<html>`, set by `applySize`: the page
is scaled with CSS `zoom` (87.5 %, 112.5 %). Two things follow for a front's own code:

- **Viewport units** are divided by the factor `applySize` measures: write
  `calc(100dvh / var(--cq-viewport-scale, 1))`, never a bare `100dvh`, `100vh` or `100vw`.
- **Positions measured on screen** are turned into CSS pixels before they are used as a length or
  compared: `rectToCss()` for a `getBoundingClientRect()`, `screenToCss()` for a pointer position
  (`clientX`) or a window measure (`innerWidth`), `cssViewport()` for the window. A raw rect and a
  raw `clientX` are in different pixels in Safari. For a pointer on an SVG, `svgPoint()` replaces
  `getScreenCTM()`, which is wrong under `zoom` in Firefox and Safari.

To paint the first screen at the right size, put this beside the theme line, with the front's key:

```html
<script>try{var s=localStorage.getItem('app-size');if(s==='large'||(s==='compact'&&!matchMedia('(pointer: coarse)').matches))document.documentElement.dataset.cqSize=s}catch(e){}</script>
```

```ts
// vite.config.ts: the .vue files are compiled by the front, not pre-bundled
optimizeDeps: { exclude: ['connectinq-ui'] },
```

```ts
// vitest.config.ts: the same for the tests
test: { server: { deps: { inline: ['connectinq-ui'] } } },
```

Peer dependencies: `vue` 3.5, `vue-router` (PopButton closes on navigation) and `@lucide/vue`.

## Rules

- **Presentation only.** No business rules, no API calls, no hosts, no product data. What a
  front shows and to whom is decided in the front and passed in as props.
- **No colour literal outside `src/tokens.css`.**
- **Modern web guidance.** Every change follows
  [modern-web-guidance](https://github.com/GoogleChrome/modern-web-guidance): native elements
  and current web platform features instead of old patterns.
- **Browser support: Baseline Widely available.** Newer features only with the fallback the
  guide gives.
- Changes go to `test` first; `test` is merged into `main` when the fronts' `test` builds have
  been checked with it. A change that alters how a component looks or behaves gets a line in
  `CHANGELOG.md` and a version bump in `package.json`.
