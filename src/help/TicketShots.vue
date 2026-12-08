<script setup lang="ts">
/**
 * The screenshots of a ticket: a row of thumbnails, each with a remove button, a bar while it is
 * sent and a mark when it failed, then a tile to add more. The tile takes a click (on a phone it
 * opens the photo picker) or a drop; a paste is caught by the form or the conversation around it,
 * which pass the files on. The component only draws: it emits `add` and `remove`, and the parent
 * decides what is sent.
 */
import { computed, ref } from 'vue'
import { LucideTriangleAlert, LucideImagePlus, LucideX } from '@lucide/vue'
import { shotWords, type ShotLabels } from './screenshots'

export interface ShotItem {
  key: string
  name: string
  /** What the thumbnail shows: an object URL of a local file, or the address the front gave. */
  src: string | null
  /** Set while it is sent: from 0 to 1. */
  progress?: number | null
  failed?: boolean
  /** False keeps it without a remove button even where others have one. */
  removable?: boolean
}

const props = withDefaults(defineProps<{
  labels: ShotLabels
  items: ShotItem[]
  /** The MIME types the picker offers. */
  types: string[]
  canAdd: boolean
  canRemove: boolean
  /** Lines about pictures that were not taken. */
  messages?: string[]
  phone?: boolean
}>(), { messages: () => [], phone: false })

const emit = defineEmits<{ add: [files: File[]]; remove: [key: string] }>()

const words = computed(() => shotWords(props.labels))
const hint = computed(() => [words.value.screenshotsHint, words.value.screenshotsKept].filter(Boolean).join(' '))
const over = ref(false)

function picked(event: Event) {
  const input = event.target as HTMLInputElement
  const files = Array.from(input.files ?? [])
  input.value = ''
  if (files.length) emit('add', files)
}

function dropped(event: DragEvent) {
  over.value = false
  const files = Array.from(event.dataTransfer?.files ?? [])
  if (files.length && props.canAdd) emit('add', files)
}

function dragging(event: DragEvent) {
  if (!props.canAdd || !event.dataTransfer?.types.includes('Files')) return
  event.preventDefault()
  event.dataTransfer.dropEffect = 'copy'
  over.value = true
}
</script>

<template>
  <div class="ts" :class="{ phone }">
    <span class="ts-label">{{ words.screenshots }}</span>
    <div class="ts-row">
      <figure v-for="item in items" :key="item.key" class="ts-shot" :class="{ failed: item.failed }">
        <a v-if="item.src && item.progress == null" :href="item.src" target="_blank" rel="noopener" :title="item.name">
          <img :src="item.src" :alt="item.name" loading="lazy">
        </a>
        <img v-else-if="item.src" :src="item.src" :alt="item.name">
        <span v-else class="ts-none" :title="item.name">{{ item.name }}</span>
        <span v-if="item.progress != null && !item.failed" class="ts-bar" role="progressbar" :aria-label="item.name"
              aria-valuemin="0" aria-valuemax="100" :aria-valuenow="Math.round(item.progress * 100)">
          <i :style="{ width: `${Math.round(item.progress * 100)}%` }" />
        </span>
        <span v-if="item.failed" class="ts-fail" :title="item.name"><LucideTriangleAlert :size="16" /></span>
        <button v-if="canRemove && item.removable !== false && item.progress == null" type="button" class="ts-x" :title="words.removeScreenshot"
                :aria-label="`${words.removeScreenshot}: ${item.name}`" @click="emit('remove', item.key)">
          <LucideX :size="12" />
        </button>
      </figure>
      <label v-if="canAdd" class="ts-add" :class="{ over }" :title="words.addScreenshots"
             @dragenter="dragging" @dragover="dragging" @dragleave="over = false" @drop.prevent="dropped">
        <input type="file" multiple :accept="types.join(',')" class="ts-input" @change="picked">
        <LucideImagePlus :size="20" />
        <span>{{ words.addScreenshots }}</span>
      </label>
    </div>
    <small v-if="canAdd" class="ts-hint">{{ hint }}</small>
    <p v-for="line in messages" :key="line" class="ts-msg" role="alert">{{ line }}</p>
  </div>
</template>

<style scoped>
.ts { display: flex; flex-direction: column; gap: 6px; }
.ts-label { font-size: 11px; font-weight: 800; letter-spacing: 0.08em; text-transform: uppercase; }
.ts-row { display: flex; flex-wrap: wrap; gap: 8px; }
.ts-shot, .ts-add {
  position: relative; box-sizing: border-box; width: 76px; height: 76px; margin: 0;
  border: 1px solid var(--cq-n200); background: var(--cq-n50);
}
.phone .ts-shot, .phone .ts-add { width: 88px; height: 88px; }
/* The add tile is twice as wide as a thumbnail, so its words fit in every language. */
.ts-add { width: 152px; }
.phone .ts-add { width: 176px; }
.ts-shot a { display: block; width: 100%; height: 100%; }
.ts-shot a:focus-visible { outline: 2px solid var(--cq-accent); outline-offset: 1px; }
.ts-shot img { display: block; width: 100%; height: 100%; object-fit: cover; }
.ts-shot.failed { border-color: var(--cq-danger); }
.ts-shot.failed img { opacity: 0.45; }
.ts-none {
  display: block; padding: 6px; font-size: 10.5px; color: var(--cq-n500); overflow: hidden; overflow-wrap: anywhere;
}
.ts-bar { position: absolute; left: 4px; right: 4px; bottom: 4px; height: 4px; background: var(--cq-n200); }
.ts-bar i { display: block; height: 100%; background: var(--cq-accent); transition: width 0.15s; }
@media (prefers-reduced-motion: reduce) { .ts-bar i { transition: none; } }
.ts-fail { position: absolute; inset: 0; display: grid; place-items: center; color: var(--cq-danger); }
.ts-x {
  position: absolute; top: -7px; right: -7px; display: grid; place-items: center; width: 20px; height: 20px; padding: 0;
  border: 1px solid var(--cq-n300); border-radius: 50%; background: var(--cq-white); color: var(--cq-ink); cursor: pointer;
}
.phone .ts-x { width: 28px; height: 28px; top: -9px; right: -9px; }
.ts-x:hover { border-color: var(--cq-ink); }
.ts-x:focus-visible { outline: 2px solid var(--cq-accent); outline-offset: 1px; }
.ts-add {
  display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 4px; padding: 4px;
  border-style: dashed; background: var(--cq-white); color: var(--cq-n500); font-size: 10px; font-weight: 800;
  letter-spacing: 0.04em; text-transform: uppercase; text-align: center; line-height: 1.2; cursor: pointer;
}
.ts-add:hover, .ts-add.over { border-color: var(--cq-ink); color: var(--cq-ink); }
.ts-add.over { background: var(--cq-selected); }
.ts-add:focus-within { outline: 2px solid var(--cq-accent); outline-offset: 1px; }
.ts-input { position: absolute; width: 1px; height: 1px; opacity: 0; overflow: hidden; clip-path: inset(50%); }
.ts-hint { font-size: 11.5px; color: var(--cq-n500); }
.ts-msg { margin: 0; padding: 6px 10px; border-left: 3px solid var(--cq-accent-hover); background: var(--cq-warn-tint);
  color: var(--cq-warn-ink); font-size: 12px; }
</style>
