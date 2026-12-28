import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { nextTick, ref } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'
// @ts-expect-error plain JavaScript, run by Node in a front's build
import { checkHelp, readHelp } from '../src/help/build.mjs'
// @ts-expect-error plain JavaScript, run by Node in a front's build
import { buildModel, manifestModule } from '../src/help/vite.mjs'
import {
  HELP_RETRY_DELAYS, findAlias, formatDocs, lastWord, parseDocs, releaseDate, resolveLink, searchHelp, useHelpDocs,
  type HelpManifest, type HelpSource,
} from '../src/help/core'

describe('?docs= in the address', () => {
  it('reads every form', () => {
    expect(parseDocs('')).toEqual({ kind: 'screen' })
    expect(parseDocs(null)).toEqual({ kind: 'screen' })
    expect(parseDocs('start')).toEqual({ kind: 'start' })
    expect(parseDocs('quantities')).toEqual({ kind: 'page', page: 'quantities' })
    expect(parseDocs('quantities/how-each-file-counts')).toEqual({ kind: 'page', page: 'quantities', section: 'how-each-file-counts' })
    expect(parseDocs('changelog')).toEqual({ kind: 'changelog' })
    expect(parseDocs('changelog/2027-01-01')).toEqual({ kind: 'changelog', release: '2027-01-01' })
    expect(parseDocs('legacy/guide/quantities', '#saved')).toEqual({ kind: 'legacy', path: 'guide/quantities', hash: 'saved' })
  })

  it('writes what it reads', () => {
    for (const value of ['start', 'quantities', 'quantities/a-b', 'changelog', 'changelog/2027-01-01', 'tutorials']) {
      expect(formatDocs(parseDocs(value))).toBe(value)
    }
  })

  it('follows links to this front and to another', () => {
    expect(resolveLink('docs:quantities/a')).toEqual({ internal: { kind: 'page', page: 'quantities', section: 'a' } })
    const appUrl = (app: string) => (app === 'manager' ? 'https://manager.example/' : undefined)
    expect(resolveLink('docs:manager:machine-setups', appUrl)).toEqual({ external: 'https://manager.example/?docs=machine-setups', app: 'manager' })
    expect(resolveLink('docs:nowhere:x', appUrl)).toEqual({ unknown: 'docs:nowhere:x' })
  })

  it('finds a page by an old address', () => {
    const manifest = { pages: { quantities: { id: 'quantities', aliases: ['guide/quantities'] } } } as unknown as HelpManifest
    expect(findAlias(manifest, '/guide/quantities.html')).toBe('quantities')
    expect(findAlias(manifest, 'guide/quantities/')).toBe('quantities')
    expect(findAlias(manifest, 'guide/other')).toBeNull()
  })

  it('takes the last word of an unknown address', () => {
    expect(lastWord('guide/machine_files/mob2')).toBe('mob2')
  })

  it('writes a release date in the reader language', () => {
    expect(releaseDate('2027-01-01', 'en-GB')).toBe('1 January 2027')
  })
})

describe('the search', () => {
  const entries = [
    { page: 'quantities', section: 'saved', pageTitle: 'Quantities', title: 'Saved', text: 'Your numbers are stored on the project.' },
    { page: 'files', section: 'list', pageTitle: 'Files', title: 'The list', text: 'Every file of the project, with its quantities.' },
  ]
  it('needs every word and puts title matches first', () => {
    expect(searchHelp(entries, 'quantities').map((r) => r.page)).toEqual(['quantities', 'files'])
    expect(searchHelp(entries, 'project stored').map((r) => r.page)).toEqual(['quantities'])
    expect(searchHelp(entries, 'x')).toEqual([])
  })
  it('marks the words, escaped', () => {
    const [hit] = searchHelp([{ ...entries[0]!, text: 'a <b> stored c' }], 'stored')
    expect(hit?.snippet).toBe('a &lt;b&gt; <mark>stored</mark> c')
  })
})

// ---- the build -------------------------------------------------------------------------------

let dir = ''
function write(file: string, text: string) {
  const full = path.join(dir, file)
  fs.mkdirSync(path.dirname(full), { recursive: true })
  fs.writeFileSync(full, text)
}

beforeAll(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cq-help-'))
  write('topics.json', JSON.stringify([{ id: 'quantities', pages: ['quantities', 'files'] }]))
  write('en/start.md', '# Help\n\nWelcome.\n')
  write('en/quantities.md', [
    '---', 'screens: [quantities]  # the route', 'aliases: [guide/quantities]', 'summary: How many of each design go in each batch.', '---', '',
    '# Quantities', '', 'The matrix.', '',
    '## How each file counts {#how-each-file-counts}', '',
    '> [!TIP]', '> Unique IDs.', '',
    '| A | B |', '|---|---|', '| 1 | 2 |', '',
    'See [Files](docs:files/list), [Manager](docs:manager:x) and [web](https://example.com).', '',
    '![The matrix](img/m.png)', '',
    '```', '## not a heading', '```', '',
  ].join('\n'))
  write('en/files.md', '# Files\n\n## The list {#list}\n\nText.\n')
  write('nl/quantities.md', '# Hoeveelheden\n\n## Hoe {#how-each-file-counts}\n\nTekst.\n')
  write('en/changelog.md', '# Changelog\n\n## SOON {#soon}\n\n- Next.\n\n## 2027-01-01 · 2027 new year release! {#2027-01-01}\n\n- 🎉 **New** x\n- 🐛 **Fixed** y\n')
  write('img/m.png', 'png')
})
afterAll(() => fs.rmSync(dir, { recursive: true, force: true }))

describe('the build', () => {
  it('passes the check', () => {
    expect(checkHelp(dir)).toEqual([])
  })

  it('reports what is wrong', () => {
    write('en/broken.md', '# Broken\n\n## No id\n\n<b>bold</b> [x](docs:nowhere) ![p](img/none.png)\n')
    write('notes.html', '<p></p>')
    const problems: string[] = checkHelp(dir)
    fs.rmSync(path.join(dir, 'en/broken.md'))
    fs.rmSync(path.join(dir, 'notes.html'))
    expect(problems.join('\n')).toMatch(/notes\.html: a help folder holds Markdown/)
    expect(problems.join('\n')).toMatch(/broken\.md: not in topics\.json/)
    expect(problems.join('\n')).toMatch(/"## No id" needs an id: \{#no-id\}/)
    expect(problems.join('\n')).toMatch(/no HTML/)
    expect(problems.join('\n')).toMatch(/docs:nowhere goes to a page that does not exist/)
    expect(problems.join('\n')).toMatch(/img\/none\.png does not exist/)
  })

  it('keeps *Fixed* the last bullet, in SOON as in a dated release', () => {
    const changelog = fs.readFileSync(path.join(dir, 'en/changelog.md'), 'utf8')
    const twoFixed = '- 🐛 **Fixed** a\n- 🐛 **Fixed** b\n'
    try {
      write('en/changelog.md', `# Changelog\n\n## SOON {#soon}\n\n- 🎉 **New** x\n${twoFixed}`)
      expect(checkHelp(dir)).toEqual(['en/changelog.md: in soon, *Fixed* must be the last bullet'])
      write('en/changelog.md', `# Changelog\n\n## 2027-01-02 {#2027-01-02}\n\n- 🎉 **New** x\n${twoFixed}`)
      expect(checkHelp(dir)).toEqual(['en/changelog.md: in 2027-01-02, *Fixed* must be the last bullet'])
      write('en/changelog.md', '# Changelog\n\n## SOON {#soon}\n\n- 🎉 **New** x\n- 🐛 **Fixed** a. b\n')
      expect(checkHelp(dir)).toEqual([])
    } finally {
      write('en/changelog.md', changelog)
    }
  })

  it('renders pages, callouts, tables, links and pictures', () => {
    const model = buildModel([readHelp(dir)], { soon: false })
    const page = model.pages['en/quantities']
    expect(page.title).toBe('Quantities')
    expect(model.manifest.pages.quantities.summaries).toEqual({ en: 'How many of each design go in each batch.' })
    expect(model.manifest.pages.files.summaries).toEqual({})
    expect(page.sections.map((s: { id: string }) => s.id)).toEqual(['how-each-file-counts'])
    const html: string = page.sections[0].html
    expect(html).toContain('<div class="help-callout help-callout--tip">')
    expect(html).toContain('<div class="help-table"><table>')
    expect(html).toContain('href="?docs=files/list" data-docs="files/list"')
    expect(html).toContain('data-docs-app="manager" data-docs="x"')
    expect(html).toContain('target="_blank" rel="noopener noreferrer"')
    expect(html).toContain('src="__CQ_IMG_0__"')
    expect(html).toContain('## not a heading')
    expect(page.files).toHaveLength(1)
    expect(model.manifest.pages.quantities.screens).toEqual(['quantities'])
    expect(model.manifest.pages.quantities.titles).toEqual({ en: 'Quantities', nl: 'Hoeveelheden' })
  })

  it('keeps SOON for a test build only, and reads the newest release', () => {
    const live = buildModel([readHelp(dir)], { soon: false })
    expect(live.changelogs.en.sections.map((s: { id: string }) => s.id)).toEqual(['2027-01-01'])
    expect(live.manifest.latest).toBe('2027-01-01')
    expect(live.changelogs.en.sections[0].name).toBe('2027 new year release!')
    const test = buildModel([readHelp(dir)], { soon: true })
    expect(test.changelogs.en.sections.map((s: { id: string }) => s.id)).toEqual(['soon', '2027-01-01'])
  })

  it('shows a release only from its date, in every build', () => {
    const model = buildModel([readHelp(dir)], { soon: true })
    model.manifest.changelog = [
      { id: '2999-01-01', date: '2999-01-01', name: 'Later' },
      { id: '2000-01-01', date: '2000-01-01', name: 'Long ago' },
    ]
    // The module as the browser runs it, without its exports: the loaders are never called here.
    const code = (manifestModule(model) as string).replace(/^export /gm, '')
    const generated = { manifest: new Function(`${code}\nreturn manifest`)() }
    expect(generated.manifest.changelog.map((r: { id: string }) => r.id)).toEqual(['2000-01-01'])
    expect(generated.manifest.latest).toBe('2000-01-01')
  })

  it('lets a front own page win over an included one, and points other links home', () => {
    const own = readHelp(dir)
    const other = fs.mkdtempSync(path.join(os.tmpdir(), 'cq-help-inc-'))
    fs.mkdirSync(path.join(other, 'en'), { recursive: true })
    fs.writeFileSync(path.join(other, 'en', 'files.md'), '# Their files\n')
    fs.writeFileSync(path.join(other, 'en', 'reports.md'), '# Reports\n\nSee [setup](docs:machine-setups).\n')
    const included = readHelp(other, { from: 'other' })
    included.topics = [{ id: 'reports', pages: ['reports', 'files'] }]
    const model = buildModel([own, included], {})
    expect(model.pages['en/files'].title).toBe('Files')
    expect(model.manifest.pages.reports.from).toBe('other')
    expect(model.pages['en/reports'].intro).toContain('data-docs-app="other" data-docs="machine-setups"')
    expect(model.manifest.topics.map((t: { id: string }) => t.id)).toEqual(['quantities', 'reports'])

    // A topic of the same id is one tab: the front's own pages, then the included ones.
    fs.writeFileSync(path.join(other, 'en', 'planning.md'), '# Planning\n')
    const again = readHelp(other, { from: 'other' })
    again.topics = [{ id: 'quantities', pages: ['quantities', 'planning'] }]
    const merged = buildModel([own, again], {})
    expect(merged.manifest.topics).toEqual([{ id: 'quantities', pages: ['quantities', 'files', 'planning'] }])
    expect(merged.manifest.pages.quantities.from).toBeUndefined()
    fs.rmSync(other, { recursive: true, force: true })
  })
})

// ---- the open help ---------------------------------------------------------------------------

describe('useHelpDocs', () => {
  const manifest: HelpManifest = {
    locales: ['en'],
    topics: [{ id: 'quantities', pages: ['quantities', 'files'] }],
    pages: {
      start: { id: 'start', titles: { en: 'Help' }, sections: { en: [] }, screens: [], aliases: [] },
      quantities: { id: 'quantities', titles: { en: 'Quantities' }, summaries: { en: 'The matrix.' }, sections: { en: [{ id: 'saved', title: 'Saved' }] }, screens: ['matrix'], aliases: ['guide/quantities'] },
      files: { id: 'files', titles: { en: 'Files' }, sections: { en: [] }, screens: [], aliases: [] },
      setups: { id: 'setups', titles: { en: 'Setups' }, sections: { en: [] }, screens: [], aliases: [], moved: 'manager' },
    },
    latest: '2027-01-01',
    changelog: [{ id: '2027-01-01', date: '2027-01-01', name: 'x' }],
  }
  const source: HelpSource = {
    manifest,
    loadPage: async (id, locale) => ({ id, locale, title: id, fallback: false, intro: '', sections: [] }),
    loadChangelog: async (locale) => ({ id: 'changelog', locale, title: 'Changelog', fallback: false, intro: '', sections: [] }),
    loadSearch: async () => [],
  }
  async function setup(path = '/', visible?: (page: string) => boolean) {
    const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/', name: 'home', component: {} }, { path: '/matrix', name: 'matrix', component: {} }] })
    await router.push(path)
    const docs = useHelpDocs({ router, source, locale: ref('en'), ...(visible ? { visible } : {}) })
    return { router, docs }
  }

  it('opens on the page of the screen, and closes', async () => {
    const { router, docs } = await setup('/matrix?project=p1')
    expect(docs.active.value).toBe(false)
    await docs.open()
    expect(router.currentRoute.value.query).toEqual({ project: 'p1', docs: 'quantities' })
    expect(docs.view.value).toEqual({ kind: 'page', topic: 'quantities', page: 'quantities' })
    await docs.close()
    expect(router.currentRoute.value.query).toEqual({ project: 'p1' })
  })

  it('goes back after following a link', async () => {
    const { router, docs } = await setup('/?docs=start')
    await docs.go({ kind: 'page', page: 'files' })
    expect(docs.canBack.value).toBe(true)
    await docs.back()
    expect(router.currentRoute.value.query.docs).toBe('start')
  })

  it('turns an old address into the new one', async () => {
    const { router, docs } = await setup('/?docs=legacy/guide/quantities#saved')
    await nextTick()
    await new Promise((r) => setTimeout(r, 0))
    expect(router.currentRoute.value.query.docs).toBe('quantities/saved')
    expect(docs.view.value).toEqual({ kind: 'page', topic: 'quantities', page: 'quantities', section: 'saved' })
  })

  it('says an unknown page does not exist, and forwards a moved one', async () => {
    const { docs, router } = await setup('/?docs=nothing-here')
    expect(docs.view.value).toEqual({ kind: 'start', missing: 'nothing-here' })
    await router.replace({ query: { docs: 'setups' } })
    expect(docs.view.value).toEqual({ kind: 'moved', page: 'setups', app: 'manager' })
  })

  it('hides the pages a reader may not see, and follows a change of who reads', async () => {
    const manager = ref(false)
    const searchable: HelpSource = {
      ...source,
      loadSearch: async () => [
        { page: 'quantities', section: '', pageTitle: 'Quantities', title: 'Quantities', text: 'counts' },
        { page: 'files', section: '', pageTitle: 'Files', title: 'Files', text: 'counts' },
      ],
    }
    const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/', name: 'home', component: {} }] })
    await router.push('/?docs=files')
    const docs = useHelpDocs({ router, source: searchable, locale: ref('en'), visible: (page) => manager.value || page !== 'files' })
    expect(docs.topics.value[0]?.pages.map((p) => p.id)).toEqual(['quantities'])
    expect(docs.view.value).toEqual({ kind: 'start', missing: 'files' })
    expect((await docs.search('counts')).map((r) => r.page)).toEqual(['quantities'])
    manager.value = true
    expect(docs.topics.value[0]?.pages.map((p) => p.id)).toEqual(['quantities', 'files'])
    expect(docs.view.value).toEqual({ kind: 'page', topic: 'quantities', page: 'files' })
  })

  it('gives each topic its summary and the front\'s icon', async () => {
    const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/', name: 'home', component: {} }] })
    await router.push('/')
    const docs = useHelpDocs({ router, source, locale: ref('en'), icons: { quantities: 'mdi-counter' } })
    expect(docs.topics.value[0]).toMatchObject({ id: 'quantities', title: 'Quantities', summary: 'The matrix.', icon: 'mdi-counter' })
    const plain = useHelpDocs({ router, source, locale: ref('nl') })
    expect(plain.topics.value[0]).toMatchObject({ summary: 'The matrix.', icon: undefined })
  })

  it('loads what it shows', async () => {
    const { docs } = await setup('/?docs=files')
    await new Promise((r) => setTimeout(r, 0))
    expect(docs.content.value?.id).toBe('files')
  })

  it('tries a failed load again, then says it failed until asked to reload', async () => {
    vi.useFakeTimers()
    try {
      let fails = HELP_RETRY_DELAYS.length + 1
      const flaky: HelpSource = {
        ...source,
        loadPage: async (id, locale) => {
          if (fails-- > 0) throw new Error('Failed to fetch dynamically imported module')
          return { id, locale, title: id, fallback: false, intro: '', sections: [] }
        },
      }
      const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/', name: 'home', component: {} }] })
      await router.push('/?docs=files')
      const docs = useHelpDocs({ router, source: flaky, locale: ref('en') })
      await vi.runAllTimersAsync()
      expect(docs.failed.value).toBe(true)
      expect(docs.content.value).toBeNull()
      docs.reload()
      await vi.runAllTimersAsync()
      expect(docs.failed.value).toBe(false)
      expect(docs.content.value?.id).toBe('files')
    } finally {
      vi.useRealTimers()
    }
  })

  it('loads after a retry, and drops a load the reader has left', async () => {
    vi.useFakeTimers()
    try {
      let filesFails = 1
      const flaky: HelpSource = {
        ...source,
        loadPage: async (id, locale) => {
          if (id === 'files' && filesFails-- > 0) throw new Error('offline')
          return { id, locale, title: id, fallback: false, intro: '', sections: [] }
        },
      }
      const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/', name: 'home', component: {} }] })
      await router.push('/?docs=files')
      const docs = useHelpDocs({ router, source: flaky, locale: ref('en') })
      await vi.advanceTimersByTimeAsync(0)
      await router.replace({ query: { docs: 'quantities' } })
      await vi.runAllTimersAsync()
      expect(docs.content.value?.id).toBe('quantities')
      expect(docs.failed.value).toBe(false)
      await router.replace({ query: { docs: 'files' } })
      await vi.runAllTimersAsync()
      expect(docs.content.value?.id).toBe('files')
    } finally {
      vi.useRealTimers()
    }
  })
})
