/**
 * The Vite plugin of a front's help: `cqHelp()` in the front's `vite.config`.
 *
 * It reads the front's `help/` folder (and the topics `help/include.json` takes from another
 * front's repository), renders every page to HTML at build time and serves it as
 * `virtual:cq-help`: the manifest (topics, titles and sections per language, the newest release)
 * and one lazy chunk per page and language, plus the search index as a lazy chunk. It writes no
 * file at a fixed public address: the chunks have hashed names and only the signed-in panel
 * loads them. Pictures under `help/img/` are bundled as hashed assets.
 */
import fs from 'node:fs'
import path from 'node:path'
import { BASE_LOCALE, createRenderer, plainText, readHelp, releaseParts } from './build.mjs'
import { fetchIncludes } from './include.mjs'

const PUBLIC_ID = 'virtual:cq-help'
const PREFIX = '\0cq-help'

/**
 * @param {object} [options]
 * @param {string} [options.dir]   the help folder, `help` beside the config by default
 * @param {boolean} [options.soon] show the changelog's `SOON` release (a test build)
 * @param {string} [options.ref]   the branch included topics are read from (`main` by default)
 * @param {string} [options.token] the GitHub token for included topics (`HELP_GITHUB_TOKEN` by default)
 * @param {boolean} [options.failOnInclude] stop when included topics cannot be read (true in a build)
 */
export default function cqHelp(options = {}) {
  let root = process.cwd()
  let dir = ''
  let command = 'build'
  let model = null

  async function load() {
    const local = readHelp(dir)
    const sources = [local]
    if (local.include) {
      const cache = path.join(root, 'node_modules', '.cq-help')
      const included = await fetchIncludes(local.include, {
        cache,
        ref: options.ref ?? 'main',
        token: options.token ?? process.env.HELP_GITHUB_TOKEN,
        fail: options.failOnInclude ?? command === 'build',
      })
      sources.push(...included)
    }
    model = buildModel(sources, { soon: Boolean(options.soon) })
  }

  return {
    name: 'cq-help',
    enforce: 'pre',
    configResolved(config) {
      root = config.root
      command = config.command
      dir = path.resolve(root, options.dir ?? 'help')
    },
    async buildStart() {
      await load()
      if (command === 'build') for (const file of model.images) this.addWatchFile(file)
    },
    resolveId(id) {
      if (id === PUBLIC_ID || id.startsWith(`${PUBLIC_ID}/`)) return PREFIX + id.slice(PUBLIC_ID.length)
      return null
    },
    load(id) {
      if (!id.startsWith(PREFIX)) return null
      const rest = id.slice(PREFIX.length)
      if (rest === '') return manifestModule(model)
      const [, kind, locale, page] = rest.split('/')
      if (kind === 'page') return contentModule(model.pages[`${locale}/${page}`])
      if (kind === 'changelog') return contentModule(model.changelogs[locale])
      if (kind === 'search') return `export default ${JSON.stringify(model.search[locale] ?? [])}`
      return null
    },
    configureServer(server) {
      server.watcher.add(dir)
      const reload = async (file) => {
        if (!path.resolve(file).startsWith(dir)) return
        await load()
        for (const mod of server.moduleGraph.idToModuleMap.values()) {
          if (mod.id?.startsWith(PREFIX)) server.moduleGraph.invalidateModule(mod)
        }
        server.ws.send({ type: 'full-reload' })
      }
      server.watcher.on('change', reload)
      server.watcher.on('add', reload)
      server.watcher.on('unlink', reload)
    },
  }
}

/**
 * Everything the virtual modules serve, from the front's own folder first and the included
 * folders after it. A page of the front's own wins over an included page with the same id, and a
 * topic with the same id is one tab: the front's own pages first, then the included ones.
 */
export function buildModel(sources, { soon = false } = {}) {
  const md = createRenderer()
  const [own] = sources
  const pages = new Map()
  const topics = []
  const topicById = new Map()

  for (const source of sources) {
    const allowed = source.from ? new Set(source.topics.flatMap((t) => t.pages)) : null
    for (const [id, page] of Object.entries(source.pages)) {
      if (pages.has(id)) continue
      if (allowed && !allowed.has(id)) continue
      pages.set(id, { ...page, dir: source.dir, from: source.from ?? null })
    }
    for (const topic of source.topics) {
      const known = topicById.get(topic.id)
      if (known) {
        known.pages.push(...topic.pages.filter((p) => !known.pages.includes(p)))
        continue
      }
      const entry = { id: topic.id, pages: [...topic.pages] }
      topicById.set(topic.id, entry)
      topics.push(entry)
    }
  }
  for (const topic of topics) topic.pages = topic.pages.filter((p) => pages.has(p))

  const known = (page) => pages.has(page) || page === 'start' || page === 'changelog'
  const images = new Set()
  const manifest = { locales: [...new Set(sources.flatMap((s) => s.locales))], topics, pages: {}, latest: null, changelog: [] }
  const out = { manifest, pages: {}, changelogs: {}, search: {}, images }

  /** Renders one part of a page; its pictures join the page's list (`files`) and numbering. */
  const render = (source, dir, from, files) => {
    const env = { images: [], links: [], from, known }
    const html = md.render(source, env)
    return html.replace(/__CQ_IMG_(\d+)__/g, (_, n) => {
      const file = path.join(dir, 'img', env.images[Number(n)])
      if (!fs.existsSync(file)) return ''
      images.add(file)
      let index = files.indexOf(file)
      if (index < 0) { files.push(file); index = files.length - 1 }
      return `__CQ_IMG_${index}__`
    })
  }

  for (const [id, page] of pages) {
    const base = page.locales[BASE_LOCALE] ?? Object.values(page.locales)[0]
    const entry = {
      id,
      titles: {},
      sections: {},
      summaries: {},
      screens: list(base.data.screens),
      aliases: list(base.data.aliases),
      moved: base.data.moved || undefined,
      from: page.from || undefined,
    }
    for (const [locale, parts] of Object.entries(page.locales)) {
      entry.titles[locale] = parts.title || id
      // `summary:` in the frontmatter: one line about the page, for the topic's card on Start.
      if (parts.data.summary) entry.summaries[locale] = parts.data.summary
      entry.sections[locale] = parts.sections.map((s) => ({ id: s.id, title: s.title }))
      const content = { id, locale, title: parts.title || id, from: page.from || undefined, intro: '', sections: [], files: [] }
      content.intro = render(parts.intro, page.dir, page.from, content.files)
      for (const section of parts.sections) {
        content.sections.push({ id: section.id, title: section.title, html: render(section.body, page.dir, page.from, content.files) })
      }
      out.pages[`${locale}/${id}`] = content
      ;(out.search[locale] ??= []).push(...searchEntries(id, parts))
    }
    manifest.pages[id] = entry
  }

  for (const [locale, parts] of Object.entries(own?.changelog ?? {})) {
    const content = { id: 'changelog', locale, title: parts.title, intro: '', sections: [], files: [] }
    content.intro = render(parts.intro, own.dir, null, content.files)
    for (const section of parts.sections) {
      if (section.id === 'soon' && !soon) continue
      const html = render(section.body, own.dir, null, content.files)
      content.sections.push({ id: section.id, title: section.title, ...releaseParts(section.id, section.title), html })
    }
    out.changelogs[locale] = content
    ;(out.search[locale] ??= []).push(...searchEntries('changelog', { ...parts, sections: parts.sections.filter((s) => s.id !== 'soon' || soon) }))
    if (locale === BASE_LOCALE) {
      manifest.changelog = content.sections.map((s) => ({ id: s.id, date: s.date, name: s.name }))
      manifest.latest = content.sections.find((s) => s.date)?.id ?? null
    }
  }
  // Search entries of other languages fall back to the English pages they lack.
  for (const locale of manifest.locales) {
    if (locale === BASE_LOCALE) continue
    const have = new Set((out.search[locale] ?? []).map((e) => e.page))
    out.search[locale] = [...(out.search[locale] ?? []), ...(out.search[BASE_LOCALE] ?? []).filter((e) => !have.has(e.page))]
  }
  return out
}

const list = (value) => (Array.isArray(value) ? value : value ? [value] : [])

/** One entry per section, plus the page's intro, for the search. */
function searchEntries(page, parts) {
  const title = parts.title || page
  const entries = []
  if (parts.intro) entries.push({ page, section: '', pageTitle: title, title, text: plainText(parts.intro) })
  for (const s of parts.sections) entries.push({ page, section: s.id, pageTitle: title, title: s.title, text: plainText(s.body) })
  return entries
}

/**
 * The manifest and the loaders of every chunk.
 *
 * A release dated after the reader's today is not shown, in any build: it appears on its own date,
 * so a release can be written and merged before it is due. The filter runs in the browser, on the
 * manifest (the dot follows the newest release already out), the changelog and the search.
 */
export function manifestModule(model) {
  const pageKeys = Object.keys(model.pages)
  const changelogKeys = Object.keys(model.changelogs)
  const searchKeys = Object.keys(model.search)
  return [
    `const now = new Date()`,
    `const today = now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0') + '-' + String(now.getDate()).padStart(2, '0')`,
    `const due = (date) => !date || date <= today`,
    `const dueId = (id) => !/^\\d{4}-\\d{2}-\\d{2}/.test(id) || due(id.slice(0, 10))`,
    `export const manifest = ${JSON.stringify(model.manifest)}`,
    `manifest.changelog = manifest.changelog.filter((r) => due(r.date))`,
    `manifest.latest = manifest.changelog.find((r) => r.date)?.id ?? null`,
    `const pages = {${pageKeys.map((k) => `${JSON.stringify(k)}: () => import(${JSON.stringify(`${PUBLIC_ID}/page/${k}`)})`).join(',')}}`,
    `const changelogs = {${changelogKeys.map((k) => `${JSON.stringify(k)}: () => import(${JSON.stringify(`${PUBLIC_ID}/changelog/${k}`)})`).join(',')}}`,
    `const search = {${searchKeys.map((k) => `${JSON.stringify(k)}: () => import(${JSON.stringify(`${PUBLIC_ID}/search/${k}`)})`).join(',')}}`,
    `const pick = (table, key, locale) => table[locale + '/' + key] ? [table[locale + '/' + key], false] : table[${JSON.stringify(BASE_LOCALE)} + '/' + key] ? [table[${JSON.stringify(BASE_LOCALE)} + '/' + key], locale !== ${JSON.stringify(BASE_LOCALE)}] : [null, false]`,
    `export async function loadPage(id, locale) { const [load, fallback] = pick(pages, id, locale); if (!load) return null; const m = await load(); return { ...m.default, fallback } }`,
    `export async function loadChangelog(locale) { const load = changelogs[locale] ?? changelogs[${JSON.stringify(BASE_LOCALE)}]; if (!load) return null; const m = await load(); return { ...m.default, sections: m.default.sections.filter((s) => due(s.date)), fallback: !changelogs[locale] && locale !== ${JSON.stringify(BASE_LOCALE)} } }`,
    `export async function loadSearch(locale) { const load = search[locale] ?? search[${JSON.stringify(BASE_LOCALE)}]; return load ? (await load()).default.filter((e) => e.page !== 'changelog' || dueId(e.section)) : [] }`,
  ].join('\n')
}

/** One page or changelog in one language, with its pictures imported as assets. */
function contentModule(content) {
  if (!content) return 'export default null'
  const imports = content.files.map((file, i) => `import img${i} from ${JSON.stringify(file.split(path.sep).join('/'))}`)
  const { files, ...data } = content
  return [
    ...imports,
    `const images = [${content.files.map((_, i) => `img${i}`).join(',')}]`,
    `const fix = (html) => html.replace(/__CQ_IMG_(\\d+)__/g, (_, n) => images[Number(n)] ?? '')`,
    `const data = ${JSON.stringify(data)}`,
    `data.intro = fix(data.intro)`,
    `for (const s of data.sections) s.html = fix(s.html)`,
    `export default data`,
  ].join('\n')
}

export { checkHelp, readHelp } from './build.mjs'
