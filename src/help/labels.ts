/**
 * The words of the help panel (HelpDocs and its pieces). A front passes its own, in the reader's
 * language; English is used for any it leaves out. `{app}` is replaced by an application's name.
 */
export interface HelpDocsLabels {
  start: string
  changelog: string
  tutorials: string
  /** The phone's topic select, before a topic is chosen. */
  topic: string
  /** The page list of a topic with several pages. */
  pages: string
  contents: string
  search: string
  noResults: string
  /** The headings of the Start tab's search results and index. */
  results: string
  index: string
  /** Start: the heading of the topic cards, a card's page count, and the strip about the newest release. */
  topics: string
  pageCount: string
  /** The page count of a topic with one page. */
  onePage: string
  whatsNew: string
  latestRelease: string
  openChangelog: string
  copyLink: string
  linkCopied: string
  /** Shown above an English page the reader's language does not have. */
  inEnglish: string
  /** Shown on Start when `?docs=` names a page that does not exist. */
  missing: string
  /** The changelog's `SOON` release in a test build. */
  comingNext: string
  /** A page that moved to another front. */
  moved: string
  openIn: string
  /** The line under the title of a page taken from another front's help. */
  from: string
  loading: string
  /** A page that could not be loaded, and the button that tries again. */
  loadFailed: string
  tryAgain: string
  close: string
  back: string
  widen: string
  narrow: string
}

export const DEFAULT_DOCS_LABELS: HelpDocsLabels = {
  start: 'Start',
  changelog: 'Changelog',
  tutorials: 'Tutorials',
  topic: 'Topic',
  pages: 'Pages',
  contents: 'On this page',
  search: 'Search the help',
  noResults: 'Nothing found.',
  results: 'Results',
  index: 'Index',
  topics: 'Topics',
  pageCount: '{n} pages',
  onePage: '1 page',
  whatsNew: "What's new",
  latestRelease: 'Latest release: {date}',
  openChangelog: 'Open the changelog',
  copyLink: 'Copy link',
  linkCopied: 'Link copied',
  inEnglish: 'This page is in English.',
  missing: 'This help page does not exist (any more).',
  comingNext: 'Ready for the next release',
  moved: 'This page is now in the help of {app}.',
  openIn: 'Open in {app}',
  from: "From {app}'s help",
  loading: 'Loading…',
  loadFailed: 'This page could not be loaded.',
  tryAgain: 'Try again',
  close: 'Close',
  back: 'Back',
  widen: 'Widen',
  narrow: 'Narrow',
}

export function docsLabels(labels?: Partial<HelpDocsLabels>): HelpDocsLabels {
  return { ...DEFAULT_DOCS_LABELS, ...labels }
}
