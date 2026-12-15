<script setup lang="ts">
/**
 * A topic's open page. With more than one page in the topic, the pages are a row of tabs above
 * the title, which scrolls when they do not fit (a select on a phone), so the text keeps the
 * panel's whole width. The page shows its contents at the top, then its sections, each with
 * *Copy link*. The open section (`?docs=page/section`) is scrolled into view.
 */
import { computed, nextTick, watch } from 'vue'
import HelpArticle from './HelpArticle.vue'
import type { HelpContent, HelpDocs, HelpTopic } from './core'
import type { HelpDocsLabels } from './labels'

const props = withDefaults(defineProps<{
  docs: HelpDocs
  labels: HelpDocsLabels
  topic: HelpTopic | null
  page: string
  section?: string
  content: HelpContent | null
  appName?: (key: string) => string
  phone?: boolean
}>(), { section: undefined, appName: undefined, phone: false })

const pages = computed(() => props.topic?.pages ?? [])
const ready = computed(() => (props.content?.id === props.page ? props.content : null))
const fromLine = computed(() => (ready.value?.from ? props.labels.from.replace('{app}', props.appName?.(ready.value.from) ?? ready.value.from) : ''))

watch([() => props.section, ready], async ([section, content]) => {
  if (!content) return
  await nextTick()
  const el = (section ? document.getElementById(`cq-help-${section}`) : null) ?? document.getElementById('cq-help-top')
  el?.scrollIntoView({ block: 'start' })
}, { immediate: true })

const linkOf = (section: string) => props.docs.linkTo({ kind: 'page', page: props.page, section })
const goto = (section: string) => props.docs.go({ kind: 'page', page: props.page, section })
const pick = (event: Event) => props.docs.go({ kind: 'page', page: (event.target as HTMLSelectElement).value })
</script>

<template>
  <div class="hpg" :class="{ phone }">
    <nav v-if="pages.length > 1 && !phone" class="hpg-pages" :aria-label="labels.pages">
      <button v-for="p in pages" :key="p.id" type="button" :class="{ on: p.id === page }" :aria-current="p.id === page ? 'page' : undefined"
              @click="docs.go({ kind: 'page', page: p.id })">
        {{ p.title }}
      </button>
    </nav>
    <div class="hpg-main">
      <select v-if="pages.length > 1 && phone" class="hpg-select" :value="page" :aria-label="labels.pages" @change="pick">
        <option v-for="p in pages" :key="p.id" :value="p.id">{{ p.title }}</option>
      </select>
      <p v-if="!ready && docs.failed.value" class="hpg-loading">
        {{ labels.loadFailed }}
        <button type="button" class="btn" @click="docs.reload()">{{ labels.tryAgain }}</button>
      </p>
      <p v-else-if="!ready" class="hpg-loading">{{ labels.loading }}</p>
      <template v-else>
        <p v-if="ready.fallback" class="hpg-note">{{ labels.inEnglish }}</p>
        <h2 class="hpg-title">{{ ready.title }}</h2>
        <p v-if="fromLine" class="hpg-from">{{ fromLine }}</p>
        <nav v-if="ready.sections.length > 1" class="hpg-toc" :aria-label="labels.contents">
          <ol>
            <li v-for="s in ready.sections" :key="s.id">
              <button type="button" :class="{ on: s.id === section }" @click="goto(s.id)">{{ s.title }}</button>
            </li>
          </ol>
        </nav>
        <HelpArticle :intro="ready.intro" :sections="ready.sections" :link-of="linkOf" :labels="labels" :follow="docs.click" :phone="phone" />
      </template>
    </div>
  </div>
</template>

<style scoped>
.hpg-pages { display: flex; gap: 2px; margin: -4px 0 16px; overflow-x: auto; border-bottom: 1px solid var(--cq-n100); scrollbar-width: thin; }
.hpg-pages button { flex: none; padding: 10px 12px; border: 0; border-bottom: 2px solid transparent; background: none; color: var(--cq-n600);
  font: inherit; white-space: nowrap; cursor: pointer; }
.hpg-pages button:hover { color: var(--cq-ink); background: var(--cq-hover); }
.hpg-pages button.on { color: var(--cq-accent-hover); font-weight: 700; border-bottom-color: var(--cq-accent); }
.hpg-select { width: 100%; margin-bottom: 12px; }
.hpg-loading { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; color: var(--cq-n500); }
.hpg-note { margin: 0 0 10px; font-size: 12px; color: var(--cq-n500); }
.hpg-title { margin: 0 0 4px; font-size: 18px; font-weight: 800; }
.hpg-from { margin: 0 0 10px; font-size: 12px; color: var(--cq-n500); }
.hpg-toc { margin: 8px 0 18px; padding: 8px 12px; background: var(--cq-n50); }
.hpg-toc ol { margin: 0; padding-left: 18px; }
.hpg-toc button { padding: 1px 0; border: 0; background: none; color: inherit; font: inherit; font-weight: 600; text-align: left; cursor: pointer;
  text-decoration: underline; text-decoration-color: var(--cq-n300); }
.phone .hpg-toc button { padding: 6px 0; }
.hpg-toc button:hover, .hpg-toc button.on { color: var(--cq-accent-hover); }
</style>
