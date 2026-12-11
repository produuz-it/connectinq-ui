<script setup lang="ts">
/**
 * The Start tab, the front page of the help:
 * - a band with the front's name and its introduction (`start.md`'s title and intro), the search,
 *   and *What's new*, which opens the changelog;
 * - while searching, the results and nothing else;
 * - otherwise a card per topic (its icon, title, the `summary:` of its first page and its page
 *   count), the `{#paths}` section of `start.md` as one card per `###` group, a strip about the
 *   newest release, the rest of `start.md`, and the index of every page, folded.
 * When `?docs=` named a page that does not exist, it says so and starts the search with the last
 * word of that address. The band's background is `--cq-help-hero`, which a front may set.
 */
import { computed, ref, watch } from 'vue'
import { LucideArrowRight, LucideNewspaper, LucideSearch } from '@lucide/vue'
import HelpArticle from './HelpArticle.vue'
import { lastWord, releaseDate, type HelpContent, type HelpDocs, type HelpSearchResult } from './core'
import type { HelpDocsLabels } from './labels'

const props = withDefaults(defineProps<{
  docs: HelpDocs
  labels: HelpDocsLabels
  locale: string
  content: HelpContent | null
  missing?: string
  phone?: boolean
}>(), { missing: undefined, phone: false })

const query = ref('')
const results = ref<HelpSearchResult[] | null>(null)
let ticket = 0

watch(() => props.missing, (value) => { if (value) query.value = lastWord(value) }, { immediate: true })
watch([query, () => props.locale], async ([text]) => {
  const mine = ++ticket
  if (text.trim().length < 2) { results.value = null; return }
  const found = await props.docs.search(text)
  if (mine === ticket) results.value = found
}, { immediate: true })

const topics = computed(() => props.docs.topics.value)

const index = computed(() => topics.value.map((topic) => ({
  ...topic,
  pages: topic.pages.map((page) => ({ ...page, sections: props.docs.manifest.pages[page.id]?.sections[props.locale] ?? props.docs.manifest.pages[page.id]?.sections.en ?? [] })),
})))

/** `{#paths}` of start.md: one card per `###` group (a heading, a line, a list of links). */
const paths = computed(() => {
  const section = props.content?.sections.find((s) => s.id === 'paths')
  if (!section) return null
  const groups = section.html.split(/(?=<h3[\s>])/).map((html) => html.trim()).filter((html) => html.startsWith('<h3'))
  return groups.length ? { title: section.title, groups } : null
})
const others = computed(() => props.content?.sections.filter((s) => s.id !== 'paths') ?? [])

const latest = computed(() => {
  const release = props.docs.manifest.changelog.find((r) => r.id === props.docs.manifest.latest)
  return release?.date ? releaseDate(release.date, props.locale) : ''
})

const count = (n: number) => (n === 1 ? props.labels.onePage : props.labels.pageCount.replace('{n}', String(n)))
const iconName = (icon: unknown) => (typeof icon === 'string' ? icon : '')

const go = (page: string, section?: string) => props.docs.go(section ? { kind: 'page', page, section } : page === 'changelog' ? { kind: 'changelog' } : { kind: 'page', page })
const openResult = (r: HelpSearchResult) => (r.page === 'changelog'
  ? props.docs.go({ kind: 'changelog', ...(r.section ? { release: r.section } : {}) })
  : r.page === 'start' ? undefined : go(r.page, r.section || undefined))
const openChangelog = () => props.docs.go({ kind: 'changelog' })
</script>

<template>
  <div class="hs" :class="{ phone }">
    <header class="hs-hero">
      <h2 class="hs-name">{{ content?.title }}</h2>
      <!-- The intro is the front's own Markdown, rendered at build time with no raw HTML. -->
      <div v-if="content?.intro" class="hs-tagline" @click="docs.click" v-html="content.intro" />
      <label class="hs-search">
        <LucideSearch :size="18" aria-hidden="true" />
        <input v-model="query" type="search" :placeholder="labels.search" :aria-label="labels.search" enterkeyhint="search">
      </label>
      <div class="hs-actions">
        <button type="button" class="hs-pill" @click="openChangelog">
          <LucideNewspaper :size="16" aria-hidden="true" />{{ labels.whatsNew }}<span v-if="latest" class="hs-pill-date">{{ latest }}</span>
        </button>
      </div>
    </header>

    <p v-if="missing" class="hs-missing">{{ labels.missing }}</p>

    <section v-if="results" class="hs-block" aria-live="polite">
      <h3 class="hs-title">{{ labels.results }}</h3>
      <p v-if="!results.length" class="hs-empty">{{ labels.noResults }}</p>
      <ul v-else class="hs-results">
        <li v-for="r in results" :key="`${r.page}/${r.section}`">
          <button type="button" class="hs-result" @click="openResult(r)">
            <span class="hs-where">{{ r.pageTitle }}<template v-if="r.section && r.title !== r.pageTitle"> › {{ r.title }}</template></span>
            <!-- The snippet is the build's plain text, escaped, with the words wrapped in <mark>. -->
            <span class="hs-snippet" v-html="r.snippet" />
          </button>
        </li>
      </ul>
    </section>

    <template v-else>
      <section class="hs-block">
        <h3 class="hs-title">{{ labels.topics }}</h3>
        <div class="hs-cards">
          <button v-for="topic in topics" :key="topic.id" type="button" class="hs-card" @click="go(topic.pages[0]?.id ?? topic.id)">
            <span v-if="topic.icon" class="hs-icon" aria-hidden="true">
              <component :is="topic.icon" v-if="typeof topic.icon !== 'string'" :size="20" />
              <i v-else :class="iconName(topic.icon)" />
            </span>
            <span class="hs-card-title">{{ topic.title }}</span>
            <span v-if="topic.summary" class="hs-card-text">{{ topic.summary }}</span>
            <span class="hs-card-foot">{{ count(topic.pages.length) }}<LucideArrowRight :size="14" aria-hidden="true" /></span>
          </button>
        </div>
      </section>

      <section v-if="paths" class="hs-block">
        <h3 class="hs-title">{{ paths.title }}</h3>
        <div class="hs-paths" @click="docs.click">
          <!-- Each group is the front's own Markdown, rendered at build time with no raw HTML. -->
          <div v-for="(html, i) in paths.groups" :key="i" class="hs-path" v-html="html" />
        </div>
      </section>

      <section class="hs-strip">
        <div>
          <h3 class="hs-strip-title">{{ labels.whatsNew }}</h3>
          <p v-if="latest" class="hs-strip-text">{{ labels.latestRelease.replace('{date}', latest) }}</p>
        </div>
        <button type="button" class="hs-button" @click="openChangelog">{{ labels.openChangelog }}</button>
      </section>

      <HelpArticle v-if="others.length" :sections="others" :labels="labels" :follow="docs.click" :phone="phone" />

      <details class="hs-block hs-all">
        <summary class="hs-title">{{ labels.index }}</summary>
        <div class="hs-index">
          <div v-for="topic in index" :key="topic.id" class="hs-topic">
            <button type="button" class="hs-topic-name" @click="go(topic.pages[0]?.id ?? topic.id)">{{ topic.title }}</button>
            <ul>
              <li v-for="page in topic.pages" :key="page.id">
                <button v-if="topic.pages.length > 1" type="button" class="hs-page" @click="go(page.id)">{{ page.title }}</button>
                <ul v-if="page.sections.length" class="hs-sections">
                  <li v-for="s in page.sections" :key="s.id">
                    <button type="button" class="hs-section" @click="go(page.id, s.id)">{{ s.title }}</button>
                  </li>
                </ul>
              </li>
            </ul>
          </div>
        </div>
      </details>
    </template>
  </div>
</template>

<style scoped>
/* The band: a soft mesh in the platform's colours, white text on it. A front may set its own. */
.hs-hero {
  --hero: var(--cq-help-hero,
    radial-gradient(120% 140% at 100% 0%, color-mix(in srgb, var(--cq-accent) 55%, transparent) 0%, transparent 46%),
    radial-gradient(90% 120% at 70% 100%, var(--cq-purple) 0%, transparent 60%),
    radial-gradient(110% 130% at 0% 100%, var(--cq-indigo) 0%, transparent 70%),
    linear-gradient(135deg, var(--cq-navy), var(--cq-purple-dark)));
  margin: 0 0 22px; padding: 26px 26px 22px; background: var(--hero); color: #ffffff;
}
.phone .hs-hero { margin: 0 -2px 18px; padding: 20px 16px 16px; }
/* Headings here are not a front's section headings: no capitals, no tracking. */
.hs-name, .hs-path :deep(h3), .hs-strip-title { text-transform: none; letter-spacing: normal; }
.hs-name { margin: 0 0 6px; font-size: 26px; font-weight: 800; line-height: 1.15; }
.phone .hs-name { font-size: 22px; }
.hs-tagline { max-width: 560px; margin: 0 0 16px; font-size: 15px; line-height: 1.5; color: rgba(255, 255, 255, 0.88); }
.hs-tagline :deep(p) { margin: 0 0 6px; }
.hs-tagline :deep(a) { color: #ffffff; font-weight: 700; }
.hs-search { display: flex; align-items: center; gap: 10px; max-width: 560px; padding: 0 12px; background: #ffffff; color: #565350;
  box-shadow: 0 6px 24px rgba(0, 0, 0, 0.22); }
.hs-search:focus-within { outline: 2px solid var(--cq-accent); }
.hs-search input { flex: 1; min-width: 0; height: 44px; padding: 0; border: 0; background: none; outline: none; color: #231f20; font: inherit; font-size: 15px; }
.hs-actions { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 14px; }
.hs-pill { display: inline-flex; align-items: center; gap: 6px; min-height: 34px; padding: 0 14px; border: 1px solid rgba(255, 255, 255, 0.55);
  background: rgba(255, 255, 255, 0.12); color: #ffffff; font: inherit; font-weight: 700; cursor: pointer; }
.phone .hs-pill { min-height: 44px; }
.hs-pill:hover { background: rgba(255, 255, 255, 0.22); }
.hs-pill-date { font-weight: 500; opacity: 0.85; }
.hs-pill-date::before { content: '·'; margin-right: 6px; }

.hs-missing { margin: 0 0 14px; padding: 9px 12px; border-left: 3px solid var(--cq-accent-hover); background: var(--cq-warn-tint); color: var(--cq-warn-ink); }
.hs-block { margin-bottom: 24px; }
.hs-title { margin: 0 0 10px; font-size: 12px; font-weight: 800; letter-spacing: 0.08em; text-transform: uppercase; }
.hs-empty { margin: 0; color: var(--cq-n500); }
.hs-results { margin: 0; padding: 0; list-style: none; }
.hs-result { display: flex; flex-direction: column; gap: 2px; width: 100%; padding: 8px 10px; border: 0; border-bottom: 1px solid var(--cq-n100);
  background: none; color: inherit; font: inherit; text-align: left; cursor: pointer; }
.hs-result:hover { background: var(--cq-hover); }
.hs-where { font-weight: 700; }
.hs-snippet { color: var(--cq-n600); font-size: 12px; }
.hs-snippet :deep(mark) { background: var(--cq-warn-tint); color: inherit; }

.hs-cards { display: grid; grid-template-columns: repeat(auto-fill, minmax(210px, 1fr)); gap: 12px; }
.phone .hs-cards { grid-template-columns: 1fr; }
.hs-card { display: flex; flex-direction: column; align-items: flex-start; gap: 6px; padding: 16px; border: 1px solid var(--cq-n100);
  background: var(--cq-n50); color: inherit; font: inherit; text-align: left; cursor: pointer; transition: border-color 0.15s, transform 0.15s; }
.hs-card:hover { border-color: var(--cq-accent); transform: translateY(-1px); }
.hs-card:focus-visible { outline: 2px solid var(--cq-accent); }
.hs-icon { display: inline-flex; align-items: center; justify-content: center; width: 36px; height: 36px; margin-bottom: 4px;
  background: var(--cq-current); color: var(--cq-accent-hover); font-size: 20px; }
.hs-card-title { font-size: 15px; font-weight: 800; }
.hs-card-text { color: var(--cq-n600); font-size: 13px; line-height: 1.45; }
.hs-card-foot { display: inline-flex; align-items: center; gap: 4px; margin-top: auto; padding-top: 4px; color: var(--cq-n500); font-size: 12px; font-weight: 700; }
.hs-card:hover .hs-card-foot { color: var(--cq-accent-hover); }
/* On a phone a card is a row: the icon on the left, the words beside it. */
.phone .hs-card { display: grid; grid-template-columns: 36px 1fr; column-gap: 12px; row-gap: 2px; align-items: start; padding: 12px 14px; text-align: left; }
.phone .hs-card .hs-icon { grid-row: span 3; margin-bottom: 0; }
.phone .hs-card .hs-card-foot { padding-top: 2px; }
.phone .hs-card:not(:has(.hs-icon)) { grid-template-columns: 1fr; }

/* Four paths: two by two rather than three and one. */
.hs-paths { display: grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: 12px; }
.phone .hs-paths { grid-template-columns: 1fr; }
.hs-path { padding: 16px 18px; border: 1px solid var(--cq-n100); }
.hs-path :deep(h3) { margin: 0 0 4px; font-size: 15px; font-weight: 800; }
.hs-path :deep(p) { margin: 0 0 10px; color: var(--cq-n600); font-size: 13px; line-height: 1.45; }
.hs-path :deep(ul) { margin: 0; padding: 0; list-style: none; }
.hs-path :deep(li) { font-size: 13px; line-height: 26px; }
.phone .hs-path :deep(li) { line-height: 40px; }
.hs-path :deep(a) { color: var(--cq-accent-hover); font-weight: 700; text-decoration: none; }
.hs-path :deep(a:hover) { text-decoration: underline; }

.hs-strip { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 24px; padding: 18px 20px;
  border: 1px solid var(--cq-n100); border-left: 3px solid var(--cq-accent); }
.hs-strip-title { margin: 0 0 2px; font-size: 15px; font-weight: 800; }
.hs-strip-text { margin: 0; color: var(--cq-n600); font-size: 13px; }
.hs-button { min-height: 36px; padding: 0 16px; border: 0; background: var(--cq-accent); color: var(--cq-on-accent); font: inherit; font-weight: 700; cursor: pointer; }
.phone .hs-button { min-height: 44px; }
.hs-button:hover { background: var(--cq-accent-hover); }

.hs-all > summary { cursor: pointer; }
.hs-all[open] > summary { margin-bottom: 10px; }
.hs-index { display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 14px 20px; }
.hs-topic ul { margin: 2px 0 0; padding-left: 0; list-style: none; }
.hs-topic .hs-sections { padding-left: 12px; }
.hs-topic-name, .hs-page, .hs-section { padding: 2px 0; border: 0; background: none; color: inherit; font: inherit; text-align: left; cursor: pointer; }
.phone .hs-topic-name, .phone .hs-page, .phone .hs-section { padding: 6px 0; }
.hs-topic-name { font-weight: 800; }
.hs-page { font-weight: 700; }
.hs-section { color: var(--cq-n600); }
.hs-topic-name:hover, .hs-page:hover, .hs-section:hover { color: var(--cq-accent-hover); text-decoration: underline; }
</style>
