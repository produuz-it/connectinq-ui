<script setup lang="ts">
/**
 * The Start tab: a search over every page, the front's introduction (`start.md`), and the index
 * of every topic with its pages and their sections. When `?docs=` named a page that does not
 * exist, it says so and starts the search with the last word of that address.
 */
import { computed, ref, watch } from 'vue'
import { LucideSearch } from '@lucide/vue'
import HelpArticle from './HelpArticle.vue'
import { lastWord, type HelpContent, type HelpDocs, type HelpSearchResult } from './core'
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

const index = computed(() => props.docs.topics.value.map((topic) => ({
  ...topic,
  pages: topic.pages.map((page) => ({ ...page, sections: props.docs.manifest.pages[page.id]?.sections[props.locale] ?? props.docs.manifest.pages[page.id]?.sections.en ?? [] })),
})))

const go = (page: string, section?: string) => props.docs.go(section ? { kind: 'page', page, section } : page === 'changelog' ? { kind: 'changelog' } : { kind: 'page', page })
const openResult = (r: HelpSearchResult) => (r.page === 'changelog'
  ? props.docs.go({ kind: 'changelog', ...(r.section ? { release: r.section } : {}) })
  : r.page === 'start' ? undefined : go(r.page, r.section || undefined))
</script>

<template>
  <div class="hs" :class="{ phone }">
    <p v-if="missing" class="hs-missing">{{ labels.missing }}</p>

    <label class="hs-search">
      <LucideSearch :size="16" aria-hidden="true" />
      <input v-model="query" type="search" :placeholder="labels.search" :aria-label="labels.search" enterkeyhint="search">
    </label>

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

    <HelpArticle v-if="content" :intro="content.intro" :sections="content.sections" :labels="labels" :follow="docs.click" :phone="phone" />

    <section class="hs-block">
      <h3 class="hs-title">{{ labels.index }}</h3>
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
    </section>
  </div>
</template>

<style scoped>
.hs-missing { margin: 0 0 14px; padding: 9px 12px; border-left: 3px solid var(--cq-accent-hover); background: var(--cq-warn-tint); color: var(--cq-warn-ink); }
.hs-search { display: flex; align-items: center; gap: 8px; margin: 4px 0 16px; padding: 0 10px; border: 1px solid var(--cq-n300); background: var(--cq-white); color: var(--cq-n500); }
.hs-search:focus-within { border-color: var(--cq-accent); }
.hs-search input { flex: 1; min-width: 0; height: 36px; padding: 0; border: 0; background: none; outline: none; }
.phone .hs-search input { height: 44px; }
.hs-block { margin-bottom: 20px; }
.hs-title { margin: 0 0 8px; font-size: 12px; font-weight: 800; letter-spacing: 0.08em; text-transform: uppercase; }
.hs-empty { margin: 0; color: var(--cq-n500); }
.hs-results { margin: 0; padding: 0; list-style: none; }
.hs-result { display: flex; flex-direction: column; gap: 2px; width: 100%; padding: 8px 10px; border: 0; border-bottom: 1px solid var(--cq-n100);
  background: none; color: inherit; font: inherit; text-align: left; cursor: pointer; }
.hs-result:hover { background: var(--cq-hover); }
.hs-where { font-weight: 700; }
.hs-snippet { color: var(--cq-n600); font-size: 12px; }
.hs-snippet :deep(mark) { background: var(--cq-warn-tint); color: inherit; }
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
