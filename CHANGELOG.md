# Changelog

## 0.15.9

- **Help check**: `cq-help check` keeps *Fixed* the last bullet in **SOON** too, not only in a
  dated release. The release bot only dates SOON's heading, so a changelog with two *Fixed*
  bullets passed on `test` and failed the build on `main`; it now fails on `test`.

## 0.15.8

- **Help**: a page or the changelog that fails to load (a dropped connection, a build replaced
  under an open tab) is tried again twice, after 1 and 3 seconds, and then says *This page could
  not be loaded.* with *Try again*, instead of *Loading…* for good. `useHelpDocs` gives `failed`
  and `reload()`; new labels `loadFailed` and `tryAgain`.

## 0.15.7

- **Versions in the account panel**: `AccountMenu` takes `versions`, one chip each at the foot of
  the panel (`Web 1a2b3c4d`, `API 2026.12.14_5e6f7a8b`): a label and the value in mono, a dash
  until the value is known, vermilion with `tone: 'warn'`. The front reads the values; the text
  can be selected and copied.
- **PopButton**: inside an open modal dialog the panel opens in the dialog, in front of it, and
  Escape closes the panel without closing the dialog.

## 0.15.6

- **Help**: Start has no coloured band: the name, the line, the search and *What's new* sit on the
  panel's own background, and the strip about the newest release is gone. A topic's pages are a
  row of tabs above the title instead of a column on the left, so the text keeps the whole width
  (a select on a phone, as before). `--cq-help-hero` is gone.

## 0.15.5

- **Help Start**: laid out as a front page: a band with the front's name, its line, the search and
  *What's new*; a card per topic with its icon (`icons` of `useHelpDocs`), the `summary:` of its
  first page and its page count; the `{#paths}` section of `start.md` as cards; and a strip about
  the newest release. On a phone the cards are rows. New labels: `topics`, `pageCount`, `onePage`,
  `whatsNew`, `latestRelease`, `openChangelog`.

## 0.15.4

- **Changelog**: the `SOON` section is headed *Ready for the next release*. `HELP.md` says the release to
  production dates it, and drops the new year release example.

## 0.15.3

- **Changelog tab glyph**: a newspaper instead of sparkles, which people read as an AI assistant.

## 0.15.2

- **Pages by reader**: `useHelpDocs({ visible })` hides the pages a reader may not see (by role,
  for example) from the topics, the search and the screen pages; their address opens Start.

## 0.15.1

- **A release dated in the future waits for its date**: the changelog, the dot on its tab and the
  search leave out a release dated after the reader's today, in every build, test included.

## 0.15.0

- **Help in the front's repository, in Markdown**: a front writes its help as Markdown under
  `help/` (see `HELP.md`), and the panel shows it as tabs: **Start** (the introduction, a search over
  every page and the index), one tab per topic, the tutorials, and **Changelog** last.
- **`?docs=` in the address**: `?docs=<page>`, `?docs=<page>/<section>` and
  `?docs=changelog/<date>` open the help there from any screen. Opening the help adds `?docs` to
  the address, so the browser's Back closes it. Each section has **Copy link**, **Back** returns
  from a followed link, and **Widen** gives the help the whole window.
- New: `connectinq-ui/help/vite` (the Vite plugin, `virtual:cq-help`), `connectinq-ui/help/core`
  (`useHelpDocs`, `parseDocs`, `formatDocs`, `resolveLink`, `searchHelp`, no look),
  `connectinq-ui/help/client` (the types of `virtual:cq-help`), `HelpDocs.vue` and its pieces, and
  the `cq-help` command (`check`, `convert-book`). `markdown-it` is a dependency.
- `help/include.json` takes whole topics from another front's repository at build time. A page
  of the front's own replaces an included page with the same id, and a topic with the same id is
  one tab, the front's own pages first.
- `SupportPanel` takes `docs`, `docsLabels`, `locale`, `news` and `appName`. `book` is now optional
  and stays for one minor version, for the fronts that have not moved yet.

## 0.14.0

- **Switcher**: the supplier portal is no longer a platform entry. `PlatformKey` and `PLATFORM`
  lose `supplier_portal`, so a front that still names it no longer compiles. Its hosts,
  suppliers.produuz.it and test-suppliers.produuz.it, now redirect to the Planner.

## 0.13.2

- **Tickets**: an opened ticket shows what the person wrote when they sent it, as plain text under
  its title and above its screenshots, not as a message. The conversation with the team follows
  under its own *Conversation* heading, as an addition to the ticket. `TicketRow` gains
  `description`. A long description scrolls in place, so the box to write in stays in view.

## 0.13.1

- **Screenshots on tickets**: the *Add screenshots* tile is twice as wide as a thumbnail
  (152 px, 176 px on a phone), so its words fit in every language.

## 0.13.0

- **Screenshots on tickets**: `TicketForm` takes an `upload` prop (`TicketUpload`: `add`, `list`,
  `remove`, and the front's `max`, `maxBytes` and `types`). The form then has a screenshot field
  under the description: pictures pasted anywhere in the form, dropped or picked (the photo picker
  on a phone) show as thumbnails with a remove button. Each is made smaller in the browser first
  (at most 2560 px on the long side, WebP, or JPEG where the browser cannot write WebP; a small
  picture and a GIF are sent as they are), and refused with its reason when it is not a picture
  the front takes, too large, or one too many.
- The ticket is sent first and its screenshots after it, each with a progress bar; `send` then
  resolves to the new ticket's key. A screenshot that fails is marked and can be tried again
  without sending the ticket twice.
- `TicketThread` shows the ticket's screenshots above the messages (read with `upload.list`, again
  every 8 minutes for fresh addresses) and, while the ticket takes messages, adds and removes them.
  `TicketRow` gains `files` (a count shown in the list) and `filesRemoved`.
- `SupportPanel` and `HelpPanel` pass `upload` on. New words in the labels, all optional:
  `screenshots`, `addScreenshots`, `screenshotsHint`, `screenshotsKept`, `screenshotsRemoved`,
  `removeScreenshot`, `shotTooLarge`, `shotWrongType`, `shotTooMany`, `shotsFailed`,
  `shotsListFailed`, `retry`.
- `connectinq-ui/help` exports `putWithProgress()` (a PUT to a signed address with upload
  progress) and `formatBytes()`.

## 0.12.0

- **Text size**: Compact, Normal and Large (`connectinq-ui/size`). `applySize()` puts
  `data-cq-size` on `<html>` and the page is scaled with CSS `zoom`, 87.5 % and 112.5 %
  (tokens.css). A printed page is always at Normal. Compact on a touch screen draws Normal.
- When a size is applied, `applySize()` measures how the engine treats `zoom` (Chrome and Firefox
  scale viewport units and measured positions, Safari does not) and sets
  `--cq-viewport-scale`. Every viewport unit here is divided by it, so the frame, the dialogs and
  the panels still fill the window; `PopButton` and the guided tours place their panels with the
  new `rectToCss()` and `cssViewport()`. `screenToCss()` turns a pointer position or a window
  measure into CSS pixels, and `svgPoint()` maps a pointer into an SVG's units, since
  `getScreenCTM()` is wrong under `zoom` in Firefox and Safari.
- `AccountMenu`: a **Text size** row under the theme when the front passes `sizes`, with a letter
  at the size each button gives; it emits `size`. Compact is left out on a touch screen.
- The first-paint line for the size is in the README, beside the theme's.

## 0.11.1

- **Switch**: the knob is a square inside the square track, no longer a circle: lighter than
  the track when off, a light tint of the accent when on (`--cq-switch-knob`,
  `--cq-switch-knob-on`, with their dark-theme values).

## 0.11.0

- *produuz.it Manage* is renamed **produuz.it Manager**: the platform key is `manager` (it was
  `manage`), its mark `MARKS.produuzitManager` (`marks/produuzit-manager.svg`), drawn with the
  produuz.it mark's proportions (legs 2.24 beam sections long, the outline not shrunk).
- `SwitcherEntry.beta`: an application not finished yet carries a **BETA** tag beside its name in
  the switcher, the same word in every language. `PLATFORM.manager` has it.

## 0.10.0

- **A conversation about a ticket.** In `TicketForm` (and so in `SupportPanel`'s *Tickets* tab) a
  ticket in the person's list opens its conversation with the team when the front passes
  `loadThread` and `postMessage`: the messages, oldest first, the person's own on the right, and a
  box to write one more while the ticket is open (Ctrl or Cmd + Enter sends). The open conversation
  is read again every 10 s (`threadPollMs`), not while the page is hidden. A row shows how many
  messages it has, with a dot while the team's are unread. `focusTicket` opens that conversation.
- New `help/TicketThread.vue`, and the types `TicketThread` and `TicketMessageRow`; `TicketRow` has
  `messages` and `unread`. `TicketLabels` takes the conversation's words (`conversation`, `back`,
  `writeMessage`, `sendMessage`, `threadEmpty`, `threadClosed`, `threadFailed`, `messageFailed`),
  each with an English default.
- `SupportPanel` emits `thread-changed` when a conversation was read or written in, so the front
  can read the list again.
- The library still makes no call of its own: where the messages are kept is the front's business.

## 0.9.0

- `charts/HeatGrid.vue`: rows against buckets as a heat grid, one scale for the whole grid, the
  figure in the cell when it can be read and always in its tooltip; `heatLevel` is exported with
  it. Its ramp is four new tokens, `--cq-heat-1` … `--cq-heat-4`, with `--cq-heat-ink`.
- `charts/RateLine.vue`: a rate over time, 0 to 100 %, that breaks at a bucket with no value
  instead of drawing it as zero, with the 100 % target dashed and BarChart's tooltip.

## 0.8.2

- `lists/DataTable.vue`: a column's `hideBelow` works for any width. Only 1200, 1000 and 800 hid a
  column before; any other value was ignored, so the table grew wider than its place and the
  last columns (the row actions) were cut.

## 0.8.1

- `lists/DataTable.vue`: `selecting` shows the phone rows' checkboxes before anything is
  selected, so a front can offer a *Select* button (on a phone selection is a mode).

## 0.8.0

- `help/SupportPanel.vue`: the third tab is **Tickets** (it was *New ticket*): the person's own
  tickets, with **New ticket** as a row at the top that opens the form under it. `TicketForm`
  takes `startOpen` for a place that is only the form (`HelpPanel` uses it).
- `SupportPanel` and `HelpPanel` are **760 px wide** (they were 460 and 520), so screenshots,
  diagrams and infographics can be read in the help, and take the whole window below 1000 px.
- `help/SupportButton.vue`: the dot is for what is unread and addressed to the person (a
  notification, an answer to a ticket). A front no longer lights it for what is new in the help.

## 0.7.1

- `lists/RowActions.vue`: an action takes `disabled` and `reason`. It stays in its place, as a
  disabled button whose tooltip says why, or a disabled menu row with the reason under its label.

## 0.7.0

- **Lists and charts**, moved here from produuz.it Manage: `lists/DataTable.vue`, `PhoneRow.vue`,
  `FilterBar.vue`, `SelectionBar.vue`, `PickField.vue`, `RowActions.vue`, `DetailDrawer.vue`,
  `StatusChip.vue`, `DynamicForm.vue`, `AppLink.vue`, and `charts/BarChart.vue`, `StackRows.vue`,
  `ChartCard.vue`.
- A switch style for `input[role=switch]` in `base.css`.

## 0.6.1

- The unread dots of `SupportButton` and `NotificationList` stay round in a front whose own styles
  force square corners with `!important`.

## 0.6.0

- **Dark theme.** `tokens.css` has a dark set of the same `--cq-*` names, switched on by
  `data-cq-theme="dark"` on `<html>`: the page (`--cq-white`) and the text (`--cq-ink`) swap, the
  neutral ramp turns over, the accent, the cool ramp and the marks stay. New tokens
  `--cq-on-strong` (text on the cool ramp, red and vermilion, white in both themes) and
  `--cq-on-accent` (text on the oranges, brand black in both themes); the components use them
  where they used `--cq-white` or `--cq-ink` on a strong colour.
- `connectinq-ui/theme`: `applyTheme(choice)` (`light`, `dark` or `auto`, which follows the
  device), `resolveTheme`, `readLocalTheme` and `saveLocalTheme` for the copy a front keeps in the
  browser to paint the first screen. Where the choice is kept is the front's.
- `AccountMenu`: a *Theme* row (Light, Dark, Auto) when the front passes `themes`; it emits `theme`.
- **The TEST tag is black** (`--cq-test-tag`, white text; light with dark text on the dark theme),
  so no application's colour reads as test.
- **One button for notifications, help and tickets**: `help/SupportButton.vue` (one glyph of its
  own, two speech bubbles, and an orange dot while anything is unread, never a number) and
  `help/SupportPanel.vue` (a drawer with three tabs, *Notifications*, *Help* and *New ticket*,
  opened on Notifications unless the front asks for another tab). Built from three pieces that
  are also exported: `HelpBook.vue` (the chapters), `TicketForm.vue` (the form and, under it, the
  person's own tickets with their status) and `NotificationList.vue` (the rows, the dot, *Mark all
  as read*). New types `TicketRow` and `NotificationRow` in `connectinq-ui/help`.
- **Ticket, never issue.** The report form is *New ticket* in every front and language, in
  `HelpPanel` too, so it is not taken for an issue of the product itself.
- `HelpPanel` is drawn with `HelpBook` and `TicketForm`; its props are unchanged and it takes
  `tickets` too. The dots of `HelpButton` stay round under `base.css`.
- `connectinq-ui/platform`: *produuz.it Manage* (`manage`), with its mark (`MARKS.produuzitManage`,
  the produuz.it mark in the cool half of the palette).

## 0.5.2

- `HelpPanel`: the report form is called NEW ISSUE in every front and language, on its button and
  as its title. `labels.report` is no longer read and is optional.

## 0.5.1

- `HelpPanel`: the report form opens from a button at the top of the panel, beside Close, in the
  accent colour with an icon, instead of the last tab of the chapters. Its text is still the
  front's `labels.report`.

## 0.5.0

- The help of a front, made general: `HelpPanel` and `HelpButton` (`connectinq-ui/help/*.vue`)
  and `connectinq-ui/help` (the book's types, `helpHtml`, `useHelpNews`, `collectContext`,
  `safePath`). The front gives its book (chapters, sections and blocks of text, steps, lists,
  tips, notes and pictures), the chapter of the screen the person is on and its words; the panel
  opens on that chapter, has a *Tutorials* tab when the front fills the `tutorials` slot, and a
  *Report* tab when the front passes `send`: an issue or a suggestion, with the page, the
  browser, the screen and what the front adds, all shown before it is sent. Where the report
  goes is the front's: the panel calls `send` and says whether it worked.

## 0.4.1

- `CompanySwitch.vue`: the company the account works in, under the application's name in the side
  menu. Staff open it to change company (a searchable list, the current one checked, a STAFF chip);
  anyone else sees the name. The front loads the list on `open` and moves on `pick`. New token
  `--cq-staff` for the STAFF chip.

## 0.4.0

- `connectinq-ui/platform`: the products of the platform as the switcher draws them, in the
  menu's order (`PLATFORM`, `PLATFORM_ORDER`, `isPlatformKey`), and their marks as image URLs
  (`MARKS`: produuz.it, ConnectinQ, Saw Splitter, MOB Generator, QR reader), so every front
  draws the same switcher from one copy. The QR reader is a mark now, a plain QR in the
  produuz.it orange, and the supplier portal's tile uses the tokens.
- AppSwitcher: a logo is drawn with nothing behind it, so it sits on a dark theme and the tinted
  cell of the current tool shows through it; a glyph's `ink` may be a `var(--cq-*)` token.

## 0.3.0

- The guided tutorial of a ConnectinQ front, made general: `createTourEngine`
  (`connectinq-ui/tour`), `TourLayer`, `TourOffer` and `TourList` (`connectinq-ui/tour/*.vue`).
  A front gives its tours as data (steps that point at `data-tour` elements), which of its routes
  are tour pages, how to reach a step's page, and its words; the engine remembers the offer and
  each tour's outcome in localStorage under the front's key.
- Tokens `--cq-tour-dim`, `--cq-art-bg`, `--cq-art-ink`.
- Tests: `npm test` (Vitest) for the engine, the memory and the geometry.

## 0.2.1

- PopButton on a phone with `side: 'above'` opens its sheet above the button: the account panel
  at the foot of a drawer no longer opens off the screen.
- AccountMenu: the avatar takes the first letters of the first and last word of the name (or an
  `initials` prop), and its default slot gets `close`.
- SideMenu: `brand.title` for the mark's tooltip, `labels.deskOnly` for the desk-only mark, typed
  slots (`head` gets `side: 'right' | 'below'`), and an empty company row is hidden in the rail.
- The frame components carry their own button, count and spacer styles, so a front that loads
  only `tokens.css` draws them right, whatever its own `.icon-btn` or `.count` look like.
- `useFrame().scroller`: the element the screen scrolls in.

## 0.2.0

- The frame: `AppLayout` (the menu on the left, a top bar and a drawer on a phone, the tabs strip
  of the open section), `SideMenu` (sections and their screens as groups that open and close,
  a rail of icons when folded, a drawer with tall rows on a phone, links at the foot) and
  `AccountMenu` (the avatar, the name and a badge; a panel with who is signed in, the front's own
  blocks, the language and the sign-out). The data and the texts come from the front
  (`connectinq-ui/frame`: `FrameSection`, `FrameEntry`, `FrameTab`, `useFolded`, `useFrame`).

## 0.1.1

- ModalDialog marks its shape as `cq-dialog--center`, `--side`, `--sheet` or `--full`, and
  PopButton its phone sheet as `pop-panel--sheet`. The bare `center`, `side`, `sheet` and `full`
  classes met the apps' own classes of the same name (an app's `.center` centred a dialog's text).
- A dialog no longer inherits text alignment, caps, tracking or weight from where it is mounted.
- Two branches, `test` and `main`: the fronts' test builds install `#test`, their production
  builds `#main`.

## 0.1.0

- First version: tokens, base styles, ModalDialog, PopButton, AppSwitcher (entries with a logo
  or a glyph), ToastMessage, TestTag, display helpers.
