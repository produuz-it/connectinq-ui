<script setup lang="ts">
/**
 * A front's help, as tabs: **Start** first, one tab per topic, the front's tutorials when it fills
 * the `tutorials` slot, and **Changelog** last. On a phone the tabs are one row of three controls:
 * Start, a topic select and Changelog. What is open lives in the address (`?docs=`), kept by
 * `docs` (useHelpDocs from connectinq-ui/help/core). Drawn inside SupportPanel and HelpPanel.
 */
import { computed, watch } from 'vue'
import { LucideHouse, LucideNewspaper } from '@lucide/vue'
import HelpChangelog from './HelpChangelog.vue'
import HelpPage from './HelpPage.vue'
import HelpStart from './HelpStart.vue'
import type { HelpDocs } from './core'
import type { HelpDocsLabels } from './labels'

const props = withDefaults(defineProps<{
  docs: HelpDocs
  labels: HelpDocsLabels
  locale: string
  /** The changelog has a release the person has not opened: a dot on its tab. */
  news?: boolean
  appName?: (key: string) => string
  phone?: boolean
}>(), { news: false, appName: undefined, phone: false })

const emit = defineEmits<{ 'news-seen': [] }>()

const view = computed(() => props.docs.view.value)
const content = computed(() => props.docs.content.value)
const topics = computed(() => props.docs.topics.value)
const currentTopic = computed(() => (view.value.kind === 'page' ? view.value.topic : ''))
const topic = computed(() => topics.value.find((t) => t.id === currentTopic.value) ?? null)
const hasChangelog = computed(() => props.docs.manifest.changelog.length > 0)

watch(() => view.value.kind, (kind) => { if (kind === 'changelog') emit('news-seen') }, { immediate: true })

const movedApp = computed(() => (view.value.kind === 'moved' ? (props.appName?.(view.value.app) ?? view.value.app) : ''))
/** The phone's select holds the tutorials too, so the row stays three controls. */
const TUTORIALS = '__tutorials'
const pickTopic = (event: Event) => {
  const id = (event.target as HTMLSelectElement).value
  if (id === TUTORIALS) { void props.docs.go({ kind: 'tutorials' }); return }
  const first = topics.value.find((t) => t.id === id)?.pages[0]?.id
  if (first) void props.docs.go({ kind: 'page', page: first })
}
</script>

<template>
  <div class="hd" :class="{ phone }">
    <nav v-if="!phone" class="hd-tabs" :aria-label="labels.contents">
      <button type="button" class="fixed" :class="{ on: view.kind === 'start' }" @click="docs.go({ kind: 'start' })">
        <LucideHouse :size="14" aria-hidden="true" />{{ labels.start }}
      </button>
      <button v-for="t in topics" :key="t.id" type="button" :class="{ on: t.id === currentTopic }"
              :aria-current="t.id === currentTopic ? 'page' : undefined" @click="docs.go({ kind: 'page', page: t.pages[0]?.id ?? t.id })">
        {{ t.title }}
      </button>
      <button v-if="$slots.tutorials" type="button" :class="{ on: view.kind === 'tutorials' }" @click="docs.go({ kind: 'tutorials' })">
        {{ labels.tutorials }}
      </button>
      <button v-if="hasChangelog" type="button" class="fixed" :class="{ on: view.kind === 'changelog' }" @click="docs.go({ kind: 'changelog' })">
        <LucideNewspaper :size="14" aria-hidden="true" />{{ labels.changelog }}
        <span v-if="news" class="hd-dot" aria-hidden="true" />
      </button>
    </nav>
    <nav v-else class="hd-row" :aria-label="labels.contents">
      <button type="button" :class="{ on: view.kind === 'start' }" :aria-label="labels.start" @click="docs.go({ kind: 'start' })">
        <LucideHouse :size="16" aria-hidden="true" /><span>{{ labels.start }}</span>
      </button>
      <select :value="view.kind === 'tutorials' ? TUTORIALS : currentTopic" :aria-label="labels.topic" @change="pickTopic">
        <option value="" disabled>{{ labels.topic }}</option>
        <option v-for="t in topics" :key="t.id" :value="t.id">{{ t.title }}</option>
        <option v-if="$slots.tutorials" :value="TUTORIALS">{{ labels.tutorials }}</option>
      </select>
      <button v-if="hasChangelog" type="button" :class="{ on: view.kind === 'changelog' }" :aria-label="labels.changelog" @click="docs.go({ kind: 'changelog' })">
        <LucideNewspaper :size="16" aria-hidden="true" /><span>{{ labels.changelog }}</span>
        <span v-if="news" class="hd-dot" aria-hidden="true" />
      </button>
    </nav>

    <div class="hd-body">
      <span id="cq-help-top" />
      <HelpStart v-if="view.kind === 'start'" :docs="docs" :labels="labels" :locale="locale"
                 :content="content?.id === 'start' ? content : null" :missing="view.missing" :phone="phone" />
      <HelpPage v-else-if="view.kind === 'page'" :docs="docs" :labels="labels" :topic="topic" :page="view.page" :section="view.section"
                :content="content" :app-name="appName" :phone="phone" />
      <HelpChangelog v-else-if="view.kind === 'changelog'" :docs="docs" :labels="labels" :locale="locale" :release="view.release"
                     :content="content" :phone="phone" />
      <slot v-else-if="view.kind === 'tutorials'" name="tutorials" />
      <div v-else-if="view.kind === 'moved'" class="hd-moved">
        <p>{{ labels.moved.replace('{app}', movedApp) }}</p>
        <p @click="docs.click">
          <a class="btn" href="#" :data-docs-app="view.app" :data-docs="view.page">{{ labels.openIn.replace('{app}', movedApp) }} ↗</a>
        </p>
      </div>
    </div>
  </div>
</template>

<style scoped>
.hd { display: flex; flex-direction: column; flex: 1; min-height: 0; }
.hd-tabs { flex: none; display: flex; flex-wrap: wrap; gap: 6px; padding: 12px 18px; border-bottom: 1px solid var(--cq-n100); }
.hd-tabs button {
  position: relative; display: inline-flex; align-items: center; gap: 6px; height: 30px; padding: 0 10px;
  border: 1px solid var(--cq-n100); background: var(--cq-white); color: var(--cq-ink); font: inherit; font-size: 12px; font-weight: 700; cursor: pointer;
}
.hd-tabs button.fixed { border-color: var(--cq-n300); }
.hd-tabs button:hover { border-color: var(--cq-ink); }
.hd-tabs button.on, .hd-row button.on { background: var(--cq-ink); border-color: var(--cq-ink); color: var(--cq-white); }
.hd-row { flex: none; display: grid; grid-template-columns: auto minmax(0, 1fr) auto; gap: 6px; padding: 10px 12px; border-bottom: 1px solid var(--cq-n100); }
.hd-row button {
  position: relative; display: inline-flex; align-items: center; gap: 6px; height: 44px; padding: 0 10px;
  border: 1px solid var(--cq-n300); background: var(--cq-white); color: var(--cq-ink); font: inherit; font-size: 12px; font-weight: 700; cursor: pointer;
}
.hd-row select { height: 44px; min-width: 0; }
.hd-dot { position: absolute; top: 3px; right: 3px; width: 7px; height: 7px; border-radius: 50% !important; background: var(--cq-accent-hover); }
.hd-body { flex: 1; min-height: 0; overflow-y: auto; padding: 16px 18px 24px; }
.phone .hd-body { padding: 14px 14px 24px; }
.hd-moved p { margin: 0 0 12px; }
</style>
