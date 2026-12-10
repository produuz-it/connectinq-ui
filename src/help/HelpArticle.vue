<script setup lang="ts">
/**
 * One help page as the build rendered it: its intro and its sections, each section heading with
 * a *Copy link* button. Links to other help pages are followed in place (`docs.click`), and a
 * picture opens large. The HTML comes from the front's own Markdown, rendered at build time with
 * no raw HTML allowed. Drawn by HelpStart, HelpPage and HelpChangelog.
 */
import { ref } from 'vue'
import { LucideLink } from '@lucide/vue'
import type { HelpContentSection } from './core'

const props = withDefaults(defineProps<{
  intro?: string
  sections: (HelpContentSection & { heading?: string })[]
  /** The address of a section, to copy; no button when not given. */
  linkOf?: (section: string) => string
  labels: { copyLink: string; linkCopied: string; close: string }
  /** Follows a link inside the help; returns true when it did. */
  follow?: (event: MouseEvent) => boolean
  phone?: boolean
}>(), { intro: '', linkOf: undefined, follow: undefined, phone: false })

const copied = ref('')
async function copy(id: string) {
  if (!props.linkOf) return
  try {
    await navigator.clipboard.writeText(props.linkOf(id))
    copied.value = id
    window.setTimeout(() => { if (copied.value === id) copied.value = '' }, 1600)
  } catch { /* the browser refused: nothing to show */ }
}

const enlarged = ref<{ src: string; alt: string } | null>(null)
function onClick(event: MouseEvent) {
  const target = event.target as HTMLElement
  if (target instanceof HTMLImageElement) {
    enlarged.value = { src: target.src, alt: target.alt }
    return
  }
  props.follow?.(event)
}
</script>

<template>
  <div class="ha" :class="{ phone }" @click="onClick">
    <div v-if="intro" class="ha-text" v-html="intro" />
    <section v-for="s in sections" :id="`cq-help-${s.id}`" :key="s.id" class="ha-section">
      <h3 class="ha-head">
        <span>{{ s.heading ?? s.title }}</span>
        <button v-if="linkOf" type="button" class="ha-copy" :title="copied === s.id ? labels.linkCopied : labels.copyLink"
                :aria-label="labels.copyLink" @click.stop="copy(s.id)">
          <LucideLink :size="14" aria-hidden="true" />
          <span v-if="copied === s.id" class="ha-copied">{{ labels.linkCopied }}</span>
        </button>
      </h3>
      <div class="ha-text" v-html="s.html" />
    </section>

    <div v-if="enlarged" class="ha-big" role="button" tabindex="0" :aria-label="labels.close"
         @click.stop="enlarged = null" @keydown.enter="enlarged = null" @keydown.esc="enlarged = null">
      <figure>
        <img :src="enlarged.src" :alt="enlarged.alt">
        <figcaption>{{ enlarged.alt }}</figcaption>
      </figure>
    </div>
  </div>
</template>

<style scoped>
.ha-section { margin-bottom: 22px; scroll-margin-top: 8px; }
.ha-head { display: flex; align-items: center; gap: 6px; margin: 0 0 8px; font-size: 12px; font-weight: 800; letter-spacing: 0.08em; text-transform: uppercase; }
.ha-copy {
  display: inline-flex; align-items: center; gap: 4px; height: 24px; min-width: 24px; padding: 0 4px; border: 0; background: none;
  color: var(--cq-n400); cursor: pointer; font: inherit; font-size: 11px; letter-spacing: normal; text-transform: none; font-weight: 600;
}
.phone .ha-copy { height: 36px; min-width: 36px; justify-content: center; }
.ha-copy:hover { color: var(--cq-ink); background: var(--cq-hover); }
.ha-copied { color: var(--cq-good-ink); }
.ha-text :deep(p) { margin: 0 0 10px; }
.ha-text :deep(ul), .ha-text :deep(ol) { margin: 0 0 10px; padding-left: 20px; }
.ha-text :deep(li) { margin: 2px 0; }
.ha-text :deep(h3), .ha-text :deep(h4) { margin: 14px 0 6px; font-size: 13px; font-weight: 800; }
.ha-text :deep(a) { color: inherit; font-weight: 600; text-decoration: underline; text-decoration-color: var(--cq-n300); }
.ha-text :deep(a:hover) { color: var(--cq-accent-hover); }
.ha-text :deep(a[data-docs-app])::after { content: ' ↗'; }
.ha-text :deep(code) { font-family: var(--cq-mono); font-size: 12px; background: var(--cq-n50); padding: 1px 4px; }
.ha-text :deep(pre) { margin: 0 0 10px; padding: 10px 12px; overflow-x: auto; background: var(--cq-n50); border: 1px solid var(--cq-n100); }
.ha-text :deep(pre code) { padding: 0; background: none; }
.ha-text :deep(img) { display: block; max-width: 100%; height: auto; border: 1px solid var(--cq-n100); cursor: zoom-in; }
.ha-text :deep(.help-callout) { margin: 0 0 10px; padding: 9px 12px; border-left: 3px solid var(--cq-accent); background: var(--cq-n50); }
.ha-text :deep(.help-callout--note) { border-left-color: var(--cq-n400); }
.ha-text :deep(.help-callout--warning) { border-left-color: var(--cq-accent-hover); background: var(--cq-warn-tint); color: var(--cq-warn-ink); }
.ha-text :deep(.help-callout p:last-child) { margin-bottom: 0; }
.ha-text :deep(.help-table) { margin: 0 0 12px; overflow-x: auto; }
.ha-text :deep(table) { border-collapse: collapse; min-width: 100%; font-size: 12px; }
.ha-text :deep(th), .ha-text :deep(td) { padding: 6px 8px; border-bottom: 1px solid var(--cq-n100); text-align: left; vertical-align: top; }
.ha-text :deep(th) { font-weight: 800; border-bottom-color: var(--cq-n300); white-space: nowrap; }
.ha-big { position: fixed; inset: 0; z-index: 2; display: grid; place-items: center; padding: 16px; background: var(--cq-white); cursor: zoom-out; }
.ha-big figure { margin: 0; }
.ha-big img { display: block; max-width: 100%; max-height: calc(100dvh / var(--cq-viewport-scale, 1) - 80px); height: auto; }
.ha-big figcaption { margin-top: 4px; font-size: 12px; color: var(--cq-n500); }
</style>
