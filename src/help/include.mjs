/**
 * Topics a front takes from another front's help (`help/include.json`), read from that front's
 * repository at build time through the GitHub API, with a read-only token:
 *
 *   { "from": "<app key>", "repo": "<owner>/<repo>", "topics": ["<topic id>", …] }
 *
 * `include.json` may hold one such entry or a list of them. The files are copied into a cache
 * folder and read from there like the front's own help. When they cannot be read, a build stops
 * (`fail`), so a front never ships with included pages missing; the dev server warns and goes on.
 */
import fs from 'node:fs'
import path from 'node:path'
import { readHelp } from './build.mjs'

const API = 'https://api.github.com'

export async function fetchIncludes(entries, { cache, ref = 'main', token, fail = true }) {
  const sources = []
  for (const entry of entries) {
    try {
      sources.push(await fetchOne(entry, { cache, ref: entry.ref ?? ref, token }))
    } catch (error) {
      const message = `cq-help: the topics of ${entry.repo} could not be read (${error.message})`
      if (fail) throw new Error(message)
      console.warn(message)
    }
  }
  return sources
}

async function fetchOne(entry, { cache, ref, token }) {
  if (!entry.from || !entry.repo || !Array.isArray(entry.topics)) throw new Error('include.json needs from, repo and topics')
  if (!token) throw new Error('HELP_GITHUB_TOKEN is not set')
  const headers = { Authorization: `Bearer ${token}`, 'User-Agent': 'cq-help', 'X-GitHub-Api-Version': '2022-11-28' }
  const get = async (url, accept) => {
    const response = await fetch(url, { headers: { ...headers, Accept: accept } })
    if (!response.ok) throw new Error(`${response.status} ${response.statusText} on ${url.replace(API, '')}`)
    return response
  }

  const tree = await (await get(`${API}/repos/${entry.repo}/git/trees/${encodeURIComponent(ref)}?recursive=1`, 'application/vnd.github+json')).json()
  if (tree.truncated) throw new Error('the repository tree is too large to list')
  const files = tree.tree.filter((item) => item.type === 'blob' && item.path.startsWith('help/'))

  const dir = path.join(cache, entry.from, 'help')
  fs.rmSync(dir, { recursive: true, force: true })
  const raw = async (file) => Buffer.from(await (await get(`${API}/repos/${entry.repo}/contents/${file}?ref=${encodeURIComponent(ref)}`, 'application/vnd.github.raw')).arrayBuffer())

  const topicsFile = files.find((f) => f.path === 'help/topics.json')
  if (!topicsFile) throw new Error('it has no help/topics.json')
  const topics = JSON.parse((await raw(topicsFile.path)).toString('utf8'))
  const wanted = topics.filter((t) => entry.topics.includes(t.id))
  const missing = entry.topics.filter((id) => !wanted.some((t) => t.id === id))
  if (missing.length) throw new Error(`topics not found: ${missing.join(', ')}`)
  const pages = new Set(wanted.flatMap((t) => t.pages))

  const save = async (file) => {
    const target = path.join(cache, entry.from, file)
    fs.mkdirSync(path.dirname(target), { recursive: true })
    fs.writeFileSync(target, await raw(file))
  }
  fs.mkdirSync(dir, { recursive: true })
  fs.writeFileSync(path.join(dir, 'topics.json'), JSON.stringify(wanted))
  const texts = files.filter((f) => /^help\/[a-z]{2}(?:-[A-Z]{2})?\/[^/]+\.md$/.test(f.path) && pages.has(path.basename(f.path, '.md')))
  await Promise.all(texts.map((f) => save(f.path)))

  // Only the pictures the included pages show.
  const wantedImages = new Set()
  for (const f of texts) {
    const text = fs.readFileSync(path.join(cache, entry.from, f.path), 'utf8')
    for (const m of text.matchAll(/!\[[^\]]*\]\(([^)\s]+)/g)) {
      if (!/^(https?:|data:)/.test(m[1])) wantedImages.add(m[1].replace(/^(\.\.?\/)+/, '').replace(/^\/+/, '').replace(/^img\//, ''))
    }
  }
  await Promise.all(files.filter((f) => f.path.startsWith('help/img/') && wantedImages.has(f.path.slice('help/img/'.length))).map((f) => save(f.path)))

  const source = readHelp(dir, { from: entry.from })
  source.topics = wanted
  return source
}
