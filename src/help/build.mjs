/**
 * The build side of a front's help, shared by the Vite plugin (vite.mjs) and the `cq-help` command
 * (cli.mjs). It reads a front's `help/` folder, renders its Markdown to HTML and checks it. Plain
 * JavaScript, so Node runs it as it is from node_modules.
 *
 * A front's help folder:
 *
 *   help/topics.json         the order of the topics and their pages
 *   help/include.json        optional: topics taken from another front's repository
 *   help/<locale>/start.md   the Start tab's introduction
 *   help/<locale>/changelog.md
 *   help/<locale>/<page>.md  one file per page; English is the base
 *   help/img/                the pictures
 */
import fs from 'node:fs'
import path from 'node:path'
import MarkdownIt from 'markdown-it'

export const BASE_LOCALE = 'en'
export const ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
const DATE = /^\d{4}-\d{2}-\d{2}(?:\.\d+)?$/
const CALLOUTS = { TIP: 'tip', NOTE: 'note', WARNING: 'warning' }
/** Page ids the panel uses for itself; no page may take them. */
export const RESERVED = ['start', 'changelog', 'legacy', 'tutorials']

// ---- reading ---------------------------------------------------------------------------------

/** The frontmatter between `---` lines: `key: value` and `key: [a, b]`, nothing deeper. */
export function frontmatter(source) {
  const match = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/.exec(source)
  if (!match) return { data: {}, body: source }
  const data = {}
  for (const raw of match[1].split(/\r?\n/)) {
    const line = raw.replace(/\s+#.*$/, '').trim()
    if (!line) continue
    const colon = line.indexOf(':')
    if (colon < 1) continue
    const key = line.slice(0, colon).trim()
    const value = line.slice(colon + 1).trim()
    if (value.startsWith('[') && value.endsWith(']')) {
      data[key] = value.slice(1, -1).split(',').map((v) => unquote(v.trim())).filter(Boolean)
    } else {
      data[key] = unquote(value)
    }
  }
  return { data, body: source.slice(match[0].length) }
}

const unquote = (v) => (/^(['"]).*\1$/.test(v) ? v.slice(1, -1) : v)

/** A heading's text and its `{#id}`, when it has one. */
function headingParts(text) {
  const match = /^(.*?)\s*\{#([^}]*)\}\s*$/.exec(text)
  return match ? { title: match[1].trim(), id: match[2].trim() } : { title: text.trim(), id: null }
}

export function slugify(text) {
  return text.normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
}

/**
 * A page split in its parts: the `#` title, the text before the first `##` (the intro) and one
 * entry per `##` section. Fenced code is never read as a heading.
 */
export function splitPage(body) {
  const lines = body.split(/\r?\n/)
  const page = { title: '', titles: 0, intro: [], sections: [] }
  let fence = null
  let current = null
  lines.forEach((line, index) => {
    const fenceMatch = /^\s*(```+|~~~+)/.exec(line)
    if (fenceMatch) {
      if (!fence) fence = fenceMatch[1][0]
      else if (fenceMatch[1][0] === fence) fence = null
    }
    if (!fence && !fenceMatch) {
      const h1 = /^#\s+(.*)$/.exec(line)
      if (h1) {
        page.titles += 1
        if (!page.title) page.title = h1[1].trim()
        return
      }
      const h2 = /^##\s+(.*)$/.exec(line)
      if (h2) {
        const { title, id } = headingParts(h2[1])
        current = { title, id, explicit: Boolean(id), line: index + 1, lines: [] }
        if (!current.id) current.id = slugify(title)
        page.sections.push(current)
        return
      }
    }
    ;(current ? current.lines : page.intro).push(line)
  })
  return {
    title: page.title,
    titles: page.titles,
    intro: page.intro.join('\n').trim(),
    sections: page.sections.map((s) => ({ id: s.id, title: s.title, explicit: s.explicit, line: s.line, body: s.lines.join('\n').trim() })),
  }
}

/** Every `.md` file of one locale folder, by page id. */
function markdownFiles(folder) {
  if (!fs.existsSync(folder)) return []
  return fs.readdirSync(folder).filter((name) => name.endsWith('.md')).sort()
}

/**
 * The whole help folder, read and split, not rendered yet.
 * `{ dir, locales, topics, include, pages: { id: { locales: { en: {file, data, title, intro, sections} } } }, changelog: { en: … } }`
 */
export function readHelp(dir, { from } = {}) {
  const help = { dir, from, locales: [], topics: [], include: null, pages: {}, changelog: {}, problems: [] }
  const topicsFile = path.join(dir, 'topics.json')
  if (fs.existsSync(topicsFile)) {
    try { help.topics = JSON.parse(fs.readFileSync(topicsFile, 'utf8')) } catch (e) { help.problems.push(`topics.json: ${e.message}`) }
  }
  const includeFile = path.join(dir, 'include.json')
  if (fs.existsSync(includeFile)) {
    try {
      const raw = JSON.parse(fs.readFileSync(includeFile, 'utf8'))
      help.include = Array.isArray(raw) ? raw : [raw]
    } catch (e) { help.problems.push(`include.json: ${e.message}`) }
  }
  const locales = fs.existsSync(dir)
    ? fs.readdirSync(dir, { withFileTypes: true }).filter((d) => d.isDirectory() && /^[a-z]{2}(?:-[A-Z]{2})?$/.test(d.name)).map((d) => d.name)
    : []
  help.locales = [BASE_LOCALE, ...locales.filter((l) => l !== BASE_LOCALE).sort()].filter((l) => locales.includes(l))
  for (const locale of help.locales) {
    for (const name of markdownFiles(path.join(dir, locale))) {
      const id = name.slice(0, -3)
      const file = path.join(dir, locale, name)
      const source = fs.readFileSync(file, 'utf8')
      const { data, body } = frontmatter(source)
      const parts = { file, data, ...splitPage(body) }
      if (id === 'changelog') help.changelog[locale] = parts
      else (help.pages[id] ??= { id, locales: {} }).locales[locale] = parts
    }
  }
  return help
}

// ---- rendering -------------------------------------------------------------------------------

/**
 * The Markdown renderer: no raw HTML, GitHub's callouts as `help-callout help-callout--tip`,
 * tables wrapped in `help-table`, `docs:` links marked for the panel, outside links in a new tab,
 * and pictures from `help/img/` collected so the plugin can bundle them.
 */
export function createRenderer() {
  const md = new MarkdownIt({ html: false, linkify: false, typographer: false })

  md.core.ruler.after('block', 'cq_callouts', (state) => {
    const tokens = state.tokens
    for (let i = 0; i < tokens.length; i++) {
      if (tokens[i].type !== 'blockquote_open') continue
      const inline = tokens[i + 2]
      if (tokens[i + 1]?.type !== 'paragraph_open' || inline?.type !== 'inline') continue
      const marker = /^\[!(TIP|NOTE|WARNING)\]\s*/.exec(inline.content)
      if (!marker) continue
      inline.content = inline.content.slice(marker[0].length)
      const kind = CALLOUTS[marker[1]]
      tokens[i].tag = 'div'
      tokens[i].attrSet('class', `help-callout help-callout--${kind}`)
      let depth = 0
      for (let j = i; j < tokens.length; j++) {
        if (tokens[j].type === 'blockquote_open') depth++
        if (tokens[j].type === 'blockquote_close' && --depth === 0) { tokens[j].tag = 'div'; break }
      }
      // A marker alone on its first line leaves an empty paragraph behind it.
      if (!inline.content.trim()) {
        tokens[i + 1].hidden = true
        tokens[i + 3].hidden = true
      }
    }
  })

  // `### Title {#id}` inside a section: the heading gets its id, so `docs:page/id` lands on it.
  md.core.ruler.after('inline', 'cq_heading_ids', (state) => {
    const tokens = state.tokens
    for (let i = 0; i < tokens.length; i++) {
      if (tokens[i].type !== 'heading_open') continue
      const inline = tokens[i + 1]
      const match = /\s*\{#([a-z0-9]+(?:-[a-z0-9]+)*)\}\s*$/.exec(inline?.content ?? '')
      if (!match) continue
      tokens[i].attrSet('id', `cq-help-${match[1]}`)
      inline.content = inline.content.slice(0, match.index)
      const last = inline.children?.[inline.children.length - 1]
      if (last?.type === 'text') last.content = last.content.replace(/\s*\{#[^}]*\}\s*$/, '')
      ;(state.env.anchors ??= []).push(match[1])
    }
  })

  const defaults = (name) => md.renderer.rules[name] ?? ((tokens, idx, options, env, self) => self.renderToken(tokens, idx, options))
  const tableOpen = defaults('table_open')
  const tableClose = defaults('table_close')
  md.renderer.rules.table_open = (...args) => `<div class="help-table">${tableOpen(...args)}`
  md.renderer.rules.table_close = (...args) => `${tableClose(...args)}</div>`

  const linkOpen = defaults('link_open')
  md.renderer.rules.link_open = (tokens, idx, options, env, self) => {
    const token = tokens[idx]
    const href = token.attrGet('href') ?? ''
    if (href.startsWith('docs:')) {
      const link = docsLink(href, env)
      env.links?.push({ ...link, href })
      if (link.app) token.attrSet('data-docs-app', link.app)
      token.attrSet('data-docs', link.target)
      token.attrSet('href', link.app ? '#' : `?docs=${link.target}`)
    } else if (/^https?:/i.test(href)) {
      token.attrSet('target', '_blank')
      token.attrSet('rel', 'noopener noreferrer')
    }
    return linkOpen(tokens, idx, options, env, self)
  }

  md.renderer.rules.image = (tokens, idx, options, env) => {
    const token = tokens[idx]
    const src = token.attrGet('src') ?? ''
    const alt = md.utils.escapeHtml(token.content)
    if (/^(https?:|data:)/i.test(src)) return `<img src="${md.utils.escapeHtml(src)}" alt="${alt}" loading="lazy">`
    const name = imageName(src)
    const images = env.images ?? []
    let index = images.indexOf(name)
    if (index < 0) { images.push(name); index = images.length - 1 }
    return `<img src="__CQ_IMG_${index}__" alt="${alt}" loading="lazy">`
  }

  return md
}

/** `img/a.png`, `./img/a.png`, `../img/a.png` and `/img/a.png` all name `help/img/a.png`. */
export function imageName(src) {
  return decodeURI(src).replace(/^(\.\.?\/)+/, '').replace(/^\/+/, '').replace(/^img\//, '')
}

/**
 * A `docs:` link: `docs:page`, `docs:page/section`, or `docs:app:page[/section]`. A link of an
 * included page to a page that was not included goes to the front it came from (`env.from`).
 */
export function docsLink(href, env = {}) {
  const rest = href.slice('docs:'.length)
  const colon = rest.indexOf(':')
  if (colon > 0) return { app: rest.slice(0, colon), target: rest.slice(colon + 1) }
  const page = rest.split('/')[0]
  if (env.from && env.known && !env.known(page)) return { app: env.from, target: rest }
  return { app: null, target: rest }
}

/** Plain text for the search: the Markdown without its marks. */
export function plainText(markdown) {
  return markdown
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/^\s*>\s*\[!(TIP|NOTE|WARNING)\]/gim, '')
    .replace(/^\s*(#+|>|[-*+]|\d+\.)\s+/gm, '')
    .replace(/^\s*\|?[-:| ]+\|[-:| ]*$/gm, ' ')
    .replace(/\*\*|__|`/g, '')
    .replace(/\|/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

/** A release heading: `2027-01-01 · 2027 new year release!` → its date and its name. */
export function releaseParts(id, title) {
  const date = DATE.test(id) ? id.slice(0, 10) : null
  const name = date ? title.replace(/^\d{4}-\d{2}-\d{2}(?:\.\d+)?\s*(?:[·\-–—:]\s*)?/, '').trim() : title
  return { date, name }
}

// ---- checking --------------------------------------------------------------------------------

/**
 * Everything wrong with a help folder, as lines a person can act on. An empty list means it
 * passes. `known(page)` tells whether a page exists beyond this folder (pages included from
 * another front); without it, every `docs:` link must name a page of this folder.
 */
export function checkHelp(dir, { known } = {}) {
  const problems = []
  const rel = (file) => path.relative(dir, file).split(path.sep).join('/')
  if (!fs.existsSync(dir)) return [`${dir}: there is no help folder`]
  const help = readHelp(dir)
  problems.push(...help.problems)
  const md = createRenderer()

  // Files that do not belong in a help folder.
  walk(dir, (file) => {
    const name = rel(file)
    if (/\.(html?|json)$/i.test(name) && !['topics.json', 'include.json'].includes(name)) {
      problems.push(`${name}: a help folder holds Markdown and pictures only`)
    }
  })

  const base = (id) => help.pages[id]?.locales[BASE_LOCALE]
  if (!help.locales.includes(BASE_LOCALE)) problems.push('help/en is missing: English is the base')
  if (!help.pages.start?.locales[BASE_LOCALE]) problems.push('en/start.md is missing: it is the Start tab')

  // topics.json against the files.
  const listed = new Set()
  if (!Array.isArray(help.topics)) problems.push('topics.json: must be a list of { id, pages }')
  else {
    const topicIds = new Set()
    for (const topic of help.topics) {
      if (!topic || !ID.test(topic.id ?? '')) { problems.push(`topics.json: "${topic?.id}" is not an id`); continue }
      if (topicIds.has(topic.id)) problems.push(`topics.json: topic "${topic.id}" is listed twice`)
      topicIds.add(topic.id)
      if (!Array.isArray(topic.pages) || !topic.pages.length) { problems.push(`topics.json: topic "${topic.id}" has no pages`); continue }
      if (topic.pages[0] !== topic.id) problems.push(`topics.json: topic "${topic.id}" must start with its page "${topic.id}"`)
      for (const page of topic.pages) {
        if (listed.has(page)) problems.push(`topics.json: page "${page}" is listed twice`)
        listed.add(page)
        if (!base(page) && !help.include) problems.push(`topics.json: page "${page}" has no en/${page}.md`)
      }
    }
  }

  const exists = (page) => Boolean(base(page)) || page === 'start' || page === 'changelog' || Boolean(known?.(page))

  for (const [id, page] of Object.entries(help.pages)) {
    const en = base(id)
    if (!ID.test(id)) problems.push(`${id}.md: a page id is lowercase words joined by hyphens`)
    if (RESERVED.includes(id) && id !== 'start') problems.push(`${id}.md: "${id}" is kept for the panel`)
    if (!en) { problems.push(`${Object.keys(page.locales)[0]}/${id}.md: there is no English page`); continue }
    if (id !== 'start' && !en.data.moved && !listed.has(id)) problems.push(`en/${id}.md: not in topics.json`)
    for (const [locale, parts] of Object.entries(page.locales)) {
      const name = `${locale}/${id}.md`
      problems.push(...checkParts(name, parts, { md, dir, exists, moved: Boolean(en.data.moved) }))
      if (locale !== BASE_LOCALE) {
        const a = en.sections.map((s) => s.id).join(',')
        const b = parts.sections.map((s) => s.id).join(',')
        if (a !== b) problems.push(`${name}: its sections (${b || 'none'}) must be the English ones (${a || 'none'})`)
      }
    }
  }

  for (const [locale, parts] of Object.entries(help.changelog)) {
    const name = `${locale}/changelog.md`
    problems.push(...checkParts(name, parts, { md, dir, exists, changelog: true }))
    let previous = null
    parts.sections.forEach((section, index) => {
      if (section.id === 'soon') {
        if (index !== 0) problems.push(`${name}: SOON must be the first release`)
      } else if (!DATE.test(section.id)) {
        problems.push(`${name}: release "${section.title}" needs a {#yyyy-mm-dd} id`)
        return
      } else {
        if (previous && section.id >= previous) problems.push(`${name}: release ${section.id} is out of order (newest first)`)
        previous = section.id
      }
      // SOON is checked too: the release bot only dates its heading, so what fails once dated must fail here.
      const blocks = topLevelBlocks(section.body)
      const fixed = blocks.findIndex((b) => /\*\*Fixed\*\*|^#{3,}\s*Fixed\b/i.test(b))
      if (fixed >= 0 && fixed !== blocks.length - 1) problems.push(`${name}: in ${section.id}, *Fixed* must be the last bullet`)
    })
  }
  return problems
}

function checkParts(name, parts, { md, dir, exists, moved = false, changelog = false }) {
  const problems = []
  if (moved) return problems
  if (parts.titles !== 1) problems.push(`${name}: a page has exactly one # title (found ${parts.titles})`)
  const seen = new Set()
  for (const section of parts.sections) {
    if (!section.explicit) problems.push(`${name}:${section.line}: "## ${section.title}" needs an id: {#${slugify(section.title)}}`)
    else if (!ID.test(section.id) && !(changelog && (DATE.test(section.id) || section.id === 'soon'))) {
      problems.push(`${name}:${section.line}: "${section.id}" is not an id (lowercase words joined by hyphens)`)
    }
    if (seen.has(section.id)) problems.push(`${name}: section id "${section.id}" is used twice`)
    seen.add(section.id)
  }
  const sources = [parts.intro, ...parts.sections.map((s) => s.body)]
  const env = { images: [], links: [], anchors: [] }
  for (const source of sources) md.render(source, env)
  for (const anchor of env.anchors) {
    if (seen.has(anchor)) problems.push(`${name}: the id "${anchor}" is used twice`)
    seen.add(anchor)
  }
  for (const image of env.images) {
    if (!fs.existsSync(path.join(dir, 'img', image))) problems.push(`${name}: picture img/${image} does not exist`)
  }
  for (const link of env.links) {
    if (link.app) continue
    const [page] = link.target.split('/')
    if (!exists(page)) problems.push(`${name}: link ${link.href} goes to a page that does not exist`)
  }
  for (const source of sources) {
    const text = source.replace(/```[\s\S]*?```/g, '').replace(/`[^`\n]*`/g, '')
    const tag = /<\/?[a-zA-Z][^>\n]*>/.exec(text)
    if (tag) problems.push(`${name}: no HTML in a help page (${tag[0]})`)
  }
  return problems
}

/** The top-level bullets and `###` headings of a release, in order. */
function topLevelBlocks(body) {
  return body.split(/\r?\n/).filter((line) => /^([-*+]\s|#{3,}\s)/.test(line))
}

export function walk(dir, visit) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) walk(full, visit)
    else visit(full)
  }
}
