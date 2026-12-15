<script setup lang="ts">
/**
 * The Changelog tab: the front's releases, newest first, each titled with its date in the
 * reader's language and its name. A test build shows `SOON` at the top as *Ready for the next release*.
 */
import { computed, nextTick, watch } from 'vue'
import HelpArticle from './HelpArticle.vue'
import { releaseDate, type HelpContent, type HelpDocs } from './core'
import type { HelpDocsLabels } from './labels'

const props = withDefaults(defineProps<{
  docs: HelpDocs
  labels: HelpDocsLabels
  locale: string
  release?: string
  content: HelpContent | null
  phone?: boolean
}>(), { release: undefined, phone: false })

const ready = computed(() => (props.content?.id === 'changelog' ? props.content : null))
const sections = computed(() => (ready.value?.sections ?? []).map((s) => ({
  ...s,
  heading: s.id === 'soon' ? props.labels.comingNext
    : s.date ? [releaseDate(s.date, props.locale), s.name].filter(Boolean).join(' · ') : s.title,
})))

watch([() => props.release, ready], async ([release, content]) => {
  if (!content || !release) return
  await nextTick()
  document.getElementById(`cq-help-${release}`)?.scrollIntoView({ block: 'start' })
}, { immediate: true })

const linkOf = (release: string) => props.docs.linkTo({ kind: 'changelog', release })
</script>

<template>
  <div class="hc">
    <p v-if="!ready && docs.failed.value" class="hc-loading">
      {{ labels.loadFailed }}
      <button type="button" class="btn" @click="docs.reload()">{{ labels.tryAgain }}</button>
    </p>
    <p v-else-if="!ready" class="hc-loading">{{ labels.loading }}</p>
    <template v-else>
      <p v-if="ready.fallback" class="hc-note">{{ labels.inEnglish }}</p>
      <HelpArticle :intro="ready.intro" :sections="sections" :link-of="linkOf" :labels="labels" :follow="docs.click" :phone="phone" />
    </template>
  </div>
</template>

<style scoped>
.hc-loading { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; color: var(--cq-n500); }
.hc-note { margin: 0 0 10px; font-size: 12px; color: var(--cq-n500); }
.hc :deep(.ha-head) { font-size: 13px; letter-spacing: 0.04em; }
</style>
