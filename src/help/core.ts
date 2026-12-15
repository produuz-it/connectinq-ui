/**
 * The core of a front's help, with no look: what `?docs=` in the address means, the links inside
 * the help, the search, and `useHelpDocs`, which keeps the open page in step with the address.
 * The panel of the fronts on connectinq-ui (HelpDocs.vue) is built on it, and so is any front
 * that draws its help its own way. No components and no CSS here.
 *
 * The help itself comes from the front's build: `import * as source from 'virtual:cq-help'`
 * (the Vite plugin, connectinq-ui/help/vite), passed to `useHelpDocs` as `source`.
 */
import { computed, ref, shallowRef, watch, type Component, type ComputedRef, type Ref } from 'vue'
import type { RouteLocationNormalizedLoaded, Router } from 'vue-router'

// ---- what the build serves -------------------------------------------------------------------

export interface HelpSectionHead { id: string; title: string }

export interface HelpManifestPage {
  id: string
  /** The title in each language that has the page. */
  titles: Record<string, string>
  sections: Record<string, HelpSectionHead[]>
  /** One line about the page in each language that has one (`summary:` in its frontmatter). */
  summaries?: Record<string, string>
  /** Route names: the help opens on this page from those screens. */
  screens: string[]
  /** Old addresses of the page: earlier ids, old site paths. */
  aliases: string[]
  /** The front the page moved to; the page is then only a forward. */
  moved?: string
  /** The front whose help the page was taken from (include.json). */
  from?: string
}

export interface HelpRelease { id: string; date: string | null; name: string }

export interface HelpManifest {
  locales: string[]
  topics: { id: string; pages: string[] }[]
  pages: Record<string, HelpManifestPage>
  /** The newest dated release of the changelog: the dot follows it. */
  latest: string | null
  changelog: HelpRelease[]
}

export interface HelpContentSection { id: string; title: string; html: string; date?: string | null; name?: string }

export interface HelpContent {
  id: string
  locale: string
  title: string
  /** The English page shown because the reader's language has none. */
  fallback: boolean
  from?: string
  intro: string
  sections: HelpContentSection[]
}

export interface HelpSearchEntry { page: string; section: string; pageTitle: string; title: string; text: string }

export interface HelpSource {
  manifest: HelpManifest
  loadPage(id: string, locale: string): Promise<HelpContent | null>
  loadChangelog(locale: string): Promise<HelpContent | null>
  loadSearch(locale: string): Promise<HelpSearchEntry[]>
}

// ---- the address -----------------------------------------------------------------------------

/** What `?docs=` asks for, before it is looked up. */
export type DocsTarget =
  | { kind: 'start' }
  | { kind: 'screen' }
  | { kind: 'page'; page: string; section?: string }
  | { kind: 'changelog'; release?: string }
  | { kind: 'tutorials' }
  | { kind: 'legacy'; path: string; hash?: string }

/** `?docs` → the screen's page; `start`, `changelog[/id]`, `tutorials`, `legacy/…`, `page[/section]`. */
export function parseDocs(value: string | null | undefined, hash = ''): DocsTarget {
  const raw = (value ?? '').trim().replace(/^\/+|\/+$/g, '')
  if (!raw) return { kind: 'screen' }
  if (raw === 'start') return { kind: 'start' }
  if (raw === 'tutorials') return { kind: 'tutorials' }
  if (raw === 'changelog' || raw.startsWith('changelog/')) {
    const release = raw.slice('changelog/'.length)
    return raw === 'changelog' ? { kind: 'changelog' } : { kind: 'changelog', release }
  }
  if (raw === 'legacy' || raw.startsWith('legacy/')) {
    const anchor = hash.replace(/^#/, '')
    return { kind: 'legacy', path: raw.slice('legacy'.length).replace(/^\//, ''), ...(anchor ? { hash: anchor } : {}) }
  }
  const [page = '', section] = raw.split('/')
  return section ? { kind: 'page', page, section } : { kind: 'page', page }
}

/** The `?docs=` value of a target. */
export function formatDocs(target: DocsTarget): string {
  switch (target.kind) {
    case 'start': return 'start'
    case 'screen': return ''
    case 'tutorials': return 'tutorials'
    case 'changelog': return target.release ? `changelog/${target.release}` : 'changelog'
    case 'legacy': return `legacy/${target.path}`
    case 'page': return target.section ? `${target.page}/${target.section}` : target.page
  }
}

/** An old address, as a page's `aliases` hold it: no slashes at the ends, no `.html`, no `index`. */
export function normalizePath(value: string): string {
  return value.replace(/[?#].*$/, '').replace(/\.html?$/, '').replace(/^\/+|\/+$/g, '').replace(/(^|\/)index$/, '').toLowerCase()
}

/** The page whose aliases hold an old address, or null. */
export function findAlias(manifest: HelpManifest, oldPath: string): string | null {
  const wanted = normalizePath(oldPath)
  for (const page of Object.values(manifest.pages)) {
    if (page.aliases.some((alias) => normalizePath(alias) === wanted)) return page.id
  }
  return manifest.pages[wanted] ? wanted : null
}

/** What a `docs:` link does: a target in this front, or the address of another front's help. */
export type ResolvedLink = { internal: DocsTarget } | { external: string; app: string } | { unknown: string }

/** `docs:page[/section]`, or `docs:app:page[/section]` with `appUrl(app)` giving that front's address. */
export function resolveLink(href: string, appUrl?: (app: string) => string | undefined): ResolvedLink {
  if (!href.startsWith('docs:')) return { unknown: href }
  const rest = href.slice('docs:'.length)
  const colon = rest.indexOf(':')
  if (colon < 0) return { internal: parseDocs(rest) }
  const app = rest.slice(0, colon)
  const base = appUrl?.(app)
  if (!base) return { unknown: href }
  return { external: withDocs(base, rest.slice(colon + 1)), app }
}

/** A front's address with `?docs=` set. */
export function withDocs(base: string, value: string): string {
  const url = new URL(base, typeof window === 'undefined' ? 'https://localhost/' : window.location.href)
  url.searchParams.set('docs', value)
  return url.toString().replace(/%2F/g, '/')
}

// ---- the search ------------------------------------------------------------------------------

export interface HelpSearchResult extends HelpSearchEntry {
  /** One line of the text around the first word found, as HTML with the words in <mark>. */
  snippet: string
}

const fold = (text: string) => text.normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase()
const escapeHtml = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

/**
 * The sections that hold every word of the query, best first: a word in the section's title
 * counts more than one in the page's title, which counts more than one in the text.
 */
export function searchHelp(entries: HelpSearchEntry[], query: string, limit = 20): HelpSearchResult[] {
  const words = fold(query).split(/[^\p{L}\p{N}]+/u).filter((w) => w.length > 1)
  if (!words.length) return []
  const scored: { entry: HelpSearchEntry; score: number }[] = []
  for (const entry of entries) {
    const title = fold(entry.title)
    const pageTitle = fold(entry.pageTitle)
    const text = fold(entry.text)
    let score = 0
    let all = true
    for (const word of words) {
      const s = (title.includes(word) ? 10 : 0) + (pageTitle.includes(word) ? 4 : 0) + (text.includes(word) ? 1 : 0)
      if (!s) { all = false; break }
      score += s
    }
    if (all) scored.push({ entry, score })
  }
  scored.sort((a, b) => b.score - a.score)
  return scored.slice(0, limit).map(({ entry }) => ({ ...entry, snippet: snippet(entry.text, words) }))
}

function snippet(text: string, words: string[]): string {
  const folded = fold(text)
  const at = Math.max(0, Math.min(...words.map((w) => folded.indexOf(w)).filter((i) => i >= 0)))
  const start = Math.max(0, at - 40)
  const end = Math.min(text.length, at + 120)
  let piece = escapeHtml(text.slice(start, end))
  for (const word of words) {
    piece = piece.replace(new RegExp(`(${word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi'), '<mark>$1</mark>')
  }
  return `${start > 0 ? '…' : ''}${piece}${end < text.length ? '…' : ''}`
}

// ---- the open help ---------------------------------------------------------------------------

/** What the help shows, looked up against the manifest. */
export type HelpView =
  | { kind: 'start'; missing?: string }
  | { kind: 'page'; topic: string; page: string; section?: string }
  | { kind: 'changelog'; release?: string }
  | { kind: 'tutorials' }
  | { kind: 'moved'; page: string; app: string }

export interface HelpTopic {
  id: string
  title: string
  /** The topic's first page's `summary:`, for its card on Start. */
  summary: string
  /** The front's icon for the topic (`icons` of useHelpDocs): a component, or a name the front draws. */
  icon?: Component | string
  pages: { id: string; title: string }[]
}

export interface HelpDocs {
  manifest: HelpManifest
  /** `?docs` is in the address: the help is open. */
  active: ComputedRef<boolean>
  view: ComputedRef<HelpView>
  /** The open page or changelog, loaded; null while it loads. */
  content: Ref<HelpContent | null>
  loading: Ref<boolean>
  /** The open page or changelog could not be loaded, after the retries: `reload()` tries again. */
  failed: Ref<boolean>
  topics: ComputedRef<HelpTopic[]>
  canBack: ComputedRef<boolean>
  /** Opens the help (a history push), on a target or on the page of the screen. */
  open(target?: DocsTarget): Promise<void>
  /** Moves inside the open help (replaces the history entry); Back returns to where it was. */
  go(target: DocsTarget): Promise<void>
  back(): Promise<void>
  /** Closes the help: `docs` leaves the address. */
  close(): Promise<void>
  /** Loads the open page or changelog again, after it failed. */
  reload(): void
  /** The page of a screen, by route name; `start` for a screen no page names. */
  screenPage(routeName?: string): string
  /** The whole address of a target, to copy and send. */
  linkTo(target: DocsTarget): string
  /** A click inside a help page: follows `docs:` links. Returns true when it handled the click. */
  click(event: MouseEvent): boolean
  search(query: string): Promise<HelpSearchResult[]>
  titleOf(page: string): string
}

export interface HelpDocsOptions {
  router: Router
  source: HelpSource
  locale: Ref<string> | ComputedRef<string>
  /** The address of another front, for `docs:app:page` links and moved pages. */
  appUrl?: (app: string) => string | undefined
  /** The front has tutorials, so `?docs=tutorials` opens them. */
  tutorials?: boolean
  /**
   * The screen a route is, as pages name it in `screens`: the route's name unless the front says
   * otherwise (a section of its menu, for example).
   */
  screen?: (route: RouteLocationNormalizedLoaded) => string | undefined
  /**
   * The pages this reader may see (by role, for example). A hidden page leaves the topics, the
   * search and the screen pages, and its address opens the Start tab. Read inside computed
   * values, so it may depend on reactive state. Start and the changelog are always shown.
   */
  visible?: (page: string) => boolean
  /** An icon per topic id for the topic cards on Start, usually the icon of that menu section. */
  icons?: Record<string, Component | string>
}

export function useHelpDocs(options: HelpDocsOptions): HelpDocs {
  const { router, source, locale } = options
  const manifest = source.manifest
  const route = router.currentRoute
  const history = ref<string[]>([])

  const active = computed(() => 'docs' in route.value.query)
  const raw = computed(() => {
    const value = route.value.query.docs
    return Array.isArray(value) ? (value[0] ?? '') : (value ?? '')
  })

  const shown = (page: string) => page === 'start' || page === 'changelog' || !options.visible || options.visible(page)
  const topicOf = (page: string) => (shown(page) ? manifest.topics.find((t) => t.pages.includes(page))?.id ?? null : null)

  const screenPage = (routeName?: string) => {
    const name = routeName ?? (options.screen ? options.screen(route.value) : typeof route.value.name === 'string' ? route.value.name : '')
    if (!name) return 'start'
    const page = Object.values(manifest.pages).find((p) => p.screens.includes(name) && !p.moved && topicOf(p.id))
    return page?.id ?? 'start'
  }

  const view = computed<HelpView>(() => lookup(parseDocs(raw.value, route.value.hash)))

  function lookup(target: DocsTarget): HelpView {
    switch (target.kind) {
      case 'start': return { kind: 'start' }
      case 'tutorials': return options.tutorials ? { kind: 'tutorials' } : { kind: 'start', missing: 'tutorials' }
      case 'screen': return lookup({ kind: 'page', page: screenPage() })
      case 'changelog':
        return manifest.changelog.length || target.release === undefined
          ? { kind: 'changelog', ...(target.release ? { release: target.release } : {}) }
          : { kind: 'start', missing: formatDocs(target) }
      case 'legacy': {
        const path = normalizePath(target.path)
        if (path === 'changelog' || path.startsWith('changelog/')) return { kind: 'changelog' }
        const page = findAlias(manifest, path)
        if (!page) return { kind: 'start', missing: target.path }
        return lookup({ kind: 'page', page, ...(target.hash ? { section: target.hash } : {}) })
      }
      case 'page': {
        if (target.page === 'start') return { kind: 'start' }
        const page = manifest.pages[target.page] ?? (findAlias(manifest, target.page) ? manifest.pages[findAlias(manifest, target.page)!] : undefined)
        if (!page) return { kind: 'start', missing: formatDocs(target) }
        if (page.moved) return { kind: 'moved', page: page.id, app: page.moved }
        const topic = topicOf(page.id)
        if (!topic && page.id !== 'start') return { kind: 'start', missing: formatDocs(target) }
        return { kind: 'page', topic: topic ?? 'start', page: page.id, ...(target.section ? { section: target.section } : {}) }
      }
    }
  }

  /** A legacy address is replaced by the form it resolved to, so a copied link is the new one. */
  watch(view, (v) => {
    const target = parseDocs(raw.value, route.value.hash)
    if (!active.value || target.kind !== 'legacy') return
    if (v.kind === 'page') void replace(formatDocs({ kind: 'page', page: v.page, ...(v.section ? { section: v.section } : {}) }), true)
    else if (v.kind === 'changelog') void replace('changelog', true)
  }, { immediate: true })

  // ---- loading what the view shows ----
  // A page is a chunk of its own, so loading it can fail (a dropped connection, a build replaced
  // under an open tab). It is tried again after each delay, and then reported as failed instead of
  // saying Loading… for good.
  const content = shallowRef<HelpContent | null>(null)
  const loading = ref(false)
  const failed = ref(false)
  const attempt = ref(0)
  let ticket = 0
  const contentKey = () => (view.value.kind === 'page' ? `page:${view.value.page}` : view.value.kind === 'changelog' ? 'changelog' : view.value.kind === 'start' ? 'page:start' : '')
  watch([contentKey, locale, active, attempt], async ([key, lang, isActive]) => {
    if (!isActive || !key) { content.value = null; failed.value = false; return }
    const mine = ++ticket
    const current = () => mine === ticket
    loading.value = true
    failed.value = false
    try {
      const loaded = await loadWithRetries(() => (key === 'changelog' ? source.loadChangelog(lang) : source.loadPage(key.slice('page:'.length), lang)), current)
      if (current()) {
        content.value = loaded
        failed.value = loaded === null
      }
    } catch {
      if (current()) failed.value = true
    } finally {
      if (current()) loading.value = false
    }
  }, { immediate: true })

  function reload() {
    attempt.value++
  }

  // ---- moving ----
  function query(value: string | null) {
    const q = { ...route.value.query }
    if (value === null) delete q.docs
    else q.docs = value
    return q
  }
  async function replace(value: string | null, dropHash = false) {
    await router.replace({ query: query(value), hash: dropHash || value === null ? '' : route.value.hash })
  }

  async function open(target?: DocsTarget) {
    history.value = []
    const value = target ? formatDocs(target) : screenPage()
    if (active.value) await replace(value, true)
    else await router.push({ query: query(value), hash: '' })
  }
  async function go(target: DocsTarget) {
    if (active.value) history.value = [...history.value, raw.value]
    await replace(formatDocs(target), true)
  }
  async function back() {
    const previous = history.value[history.value.length - 1]
    if (previous === undefined) return
    history.value = history.value.slice(0, -1)
    await replace(previous, true)
  }
  async function close() {
    history.value = []
    if (active.value) await replace(null)
  }

  function linkTo(target: DocsTarget) {
    const href = router.resolve({ query: query(formatDocs(target)), hash: '' }).href
    return new URL(href, window.location.href).toString().replace(/%2F/g, '/')
  }

  function click(event: MouseEvent) {
    const anchor = (event.target as HTMLElement | null)?.closest?.('a[data-docs]') as HTMLAnchorElement | null
    if (!anchor || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey) return false
    const target = anchor.dataset.docs ?? ''
    const app = anchor.dataset.docsApp
    event.preventDefault()
    if (app) {
      const resolved = resolveLink(`docs:${app}:${target}`, options.appUrl)
      if ('external' in resolved) window.open(resolved.external, '_blank', 'noopener')
      return true
    }
    void go(parseDocs(target))
    return true
  }

  const topics = computed<HelpTopic[]>(() => manifest.topics
    .map((t) => ({ id: t.id, pages: t.pages.filter(shown) }))
    .filter((t) => t.pages.length)
    .map((t) => ({
      id: t.id,
      title: titleOf(t.pages[0]!),
      summary: summaryOf(t.pages[0]!),
      icon: options.icons?.[t.id],
      pages: t.pages.map((p) => ({ id: p, title: titleOf(p) })),
    })))

  function summaryOf(page: string) {
    const summaries = manifest.pages[page]?.summaries
    return summaries?.[locale.value] ?? summaries?.en ?? ''
  }

  function titleOf(page: string) {
    const titles = manifest.pages[page]?.titles
    return titles?.[locale.value] ?? titles?.en ?? page
  }

  let index: Promise<HelpSearchEntry[]> | null = null
  let indexLocale = ''
  async function search(text: string) {
    if (!index || indexLocale !== locale.value) {
      indexLocale = locale.value
      index = source.loadSearch(locale.value)
    }
    return searchHelp((await index).filter((e) => shown(e.page)), text)
  }

  return {
    manifest, active, view, content, loading, failed, topics,
    canBack: computed(() => history.value.length > 0),
    open, go, back, close, reload, screenPage, linkTo, click, search, titleOf,
  }
}

/** The waits before each new try of a load that failed, in milliseconds. */
export const HELP_RETRY_DELAYS = [1000, 3000]

/** Runs `load`, trying again after each delay while `current()` says it is still wanted. */
async function loadWithRetries<T>(load: () => Promise<T>, current: () => boolean): Promise<T> {
  for (let i = 0; ; i++) {
    try {
      return await load()
    } catch (error) {
      const delay = HELP_RETRY_DELAYS[i]
      if (delay === undefined || !current()) throw error
      await new Promise((resolve) => setTimeout(resolve, delay))
      if (!current()) throw error
    }
  }
}

// ---- small helpers for the panels ------------------------------------------------------------

/** The date of a release in the reader's language: `1 January 2027`. */
export function releaseDate(date: string | null | undefined, locale: string): string {
  if (!date) return ''
  const [y, m, d] = date.split('-').map(Number)
  if (!y || !m || !d) return date
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
}

/** The last word of an unknown address: what the search field starts with. */
export function lastWord(value: string): string {
  return value.split(/[^\p{L}\p{N}]+/u).filter(Boolean).pop()?.replace(/[-_]/g, ' ') ?? ''
}
