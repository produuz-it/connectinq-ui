#!/usr/bin/env node
/**
 * `cq-help`, the command line of a front's help.
 *
 *   cq-help check [help]
 *     Checks the help folder and stops the build on any problem (see checkHelp in build.mjs).
 *
 *   cq-help convert-book --book en=src/help/en.json [--book nl=src/help/nl.json] [--out help]
 *                        [--news new] [--archive whats-new.md] [--images public/help] [--ext .jpg]
 *                        [--screens] [--first release]
 *     One-off: turns a front's JSON help book into Markdown pages. Every chapter becomes a page
 *     and a topic of its own; the `start` chapter becomes the Start tab. The *What's new* chapter
 *     (`--news`) is not converted into the changelog: its English text goes to `--archive`.
 *     `--screens` writes each chapter's id as the screen it opens from (when chapters were named
 *     after the routes). `--images` is the folder the book's pictures were served from, `--ext` the
 *     extension the book left out of their names. `--first` names a chapter that goes first in
 *     topics.json.
 */
import fs from 'node:fs'
import path from 'node:path'
import { BASE_LOCALE, checkHelp } from './build.mjs'

const [command, ...rest] = process.argv.slice(2)

function options(args) {
  const out = { _: [], book: [] }
  for (let i = 0; i < args.length; i++) {
    const arg = args[i]
    if (!arg.startsWith('--')) { out._.push(arg); continue }
    const key = arg.slice(2)
    const next = args[i + 1]
    if (next === undefined || next.startsWith('--')) { out[key] = true; continue }
    if (Array.isArray(out[key])) out[key].push(next)
    else out[key] = next
    i++
  }
  return out
}

if (command === 'check') {
  const dir = path.resolve(rest[0] ?? 'help')
  const problems = checkHelp(dir)
  if (problems.length) {
    console.error(`cq-help check: ${problems.length} problem${problems.length === 1 ? '' : 's'} in ${path.relative(process.cwd(), dir) || '.'}`)
    for (const problem of problems) console.error(`  - ${problem}`)
    process.exit(1)
  }
  console.log(`cq-help check: ${path.relative(process.cwd(), dir) || '.'} is fine`)
} else if (command === 'convert-book') {
  convertBook(options(rest))
} else {
  console.error('Usage: cq-help check [help] | cq-help convert-book --book en=<file> …')
  process.exit(2)
}

// ---- convert-book ----------------------------------------------------------------------------

function convertBook(opts) {
  const out = path.resolve(opts.out ?? 'help')
  const news = opts.news ?? 'new'
  const books = Object.fromEntries(opts.book.map((pair) => {
    const [locale, file] = pair.split('=')
    return [locale, JSON.parse(fs.readFileSync(file, 'utf8'))]
  }))
  if (!books[BASE_LOCALE]) throw new Error('convert-book needs the English book: --book en=<file>')
  const images = new Set()
  const ext = opts.ext && opts.ext !== true ? opts.ext : ''

  for (const [locale, book] of Object.entries(books)) {
    fs.mkdirSync(path.join(out, locale), { recursive: true })
    for (const chapter of book.chapters) {
      if (chapter.id === news) continue
      const head = locale === BASE_LOCALE && opts.screens && chapter.id !== 'start' ? `---\nscreens: [${chapter.id}]\n---\n\n` : ''
      const text = `${head}# ${chapter.title}\n\n${chapter.sections.map((s) => section(s, images, ext)).join('\n\n')}\n`
      fs.writeFileSync(path.join(out, locale, `${chapter.id}.md`), text)
    }
  }

  const english = books[BASE_LOCALE]
  const topics = english.chapters.filter((c) => c.id !== news && c.id !== 'start').map((c) => ({ id: c.id, pages: [c.id] }))
  if (opts.first) topics.sort((a, b) => Number(b.id === opts.first) - Number(a.id === opts.first))
  fs.writeFileSync(path.join(out, 'topics.json'), `${JSON.stringify(topics, null, 2)}\n`)

  const newsChapter = english.chapters.find((c) => c.id === news)
  if (newsChapter && opts.archive) {
    fs.mkdirSync(path.dirname(path.resolve(opts.archive)), { recursive: true })
    const text = `# ${newsChapter.title}\n\n${newsChapter.sections.map((s) => section(s, new Set(), ext)).join('\n\n')}\n`
    fs.writeFileSync(path.resolve(opts.archive), text)
  }

  if (images.size) {
    fs.mkdirSync(path.join(out, 'img'), { recursive: true })
    for (const name of images) {
      const from = opts.images ? path.join(opts.images, name) : null
      if (from && fs.existsSync(from)) fs.copyFileSync(from, path.join(out, 'img', path.basename(name)))
      else console.warn(`convert-book: picture ${name} not found; copy it into ${path.join(out, 'img')}`)
    }
  }
  console.log(`convert-book: ${Object.keys(books).join(', ')} written to ${path.relative(process.cwd(), out) || '.'}`)
}

function section(s, images, ext) {
  const blocks = s.blocks.map((b) => {
    if ('p' in b) return b.p
    if ('steps' in b) return b.steps.map((x, i) => `${i + 1}. ${x}`).join('\n')
    if ('list' in b) return b.list.map((x) => `- ${x}`).join('\n')
    if ('tip' in b) return `> [!TIP]\n> ${b.tip}`
    if ('note' in b) return `> [!NOTE]\n> ${b.note}`
    if ('img' in b) {
      images.add(b.img + ext)
      return `![${b.caption}](img/${path.basename(b.img + ext)})`
    }
    return ''
  })
  return `## ${s.title} {#${s.id}}\n\n${blocks.filter(Boolean).join('\n\n')}`
}
