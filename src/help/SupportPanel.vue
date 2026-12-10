<script setup lang="ts">
/**
 * The panel behind the one button for notifications, help and tickets: a drawer on the right,
 * 760 px wide so the help's screenshots, diagrams and infographics can be read in place, and the
 * whole window below 1000 px. Three tabs, **Notifications**, **Help** and **Tickets**.
 *
 * - It always opens on Notifications, unless the front asks for another tab when it opens it
 *   (`startTab`, such as the ticket a notification was about).
 * - Help is the front's help (HelpDocs, from `docs`, built by useHelpDocs): Start, one tab per
 *   topic and Changelog, kept in the address as `?docs=`. Opening Help adds `?docs` to the
 *   address (so the browser's Back closes it), an address with `?docs` opens the panel on Help,
 *   and closing the panel or leaving the tab takes it away. **Back** returns from a followed link
 *   and **Widen** gives the help the whole window, remembered in this browser. A front that has
 *   not moved to `docs` yet passes `book` (HelpBook, the old chapters) instead.
 * - The front's tutorials, when it fills the `tutorials` slot, are a tab of the help.
 * - Tickets is the person's own tickets, with *New ticket* at the top, which opens the form
 *   (TicketForm). Both read the same in every front and language (`TICKETS`): a *ticket*, never
 *   an *issue*, so it is not taken for an issue of the product itself. With `loadThread` and
 *   `postMessage` each ticket opens its conversation with the team (TicketThread).
 *
 * The front loads the notifications and the tickets when the panel opens (`opened`), words them,
 * and reacts to `notification-open`, `read-all`, `news-seen`, `ticket-sent` and `thread-changed`
 * (a conversation was read or written in: the list's counts are stale). The panel makes
 * no call of its own. A native <dialog> opened with `showModal()`; a click on the backdrop closes it.
 */
import { computed, onMounted, ref, watch } from 'vue'
import { LucideArrowLeft, LucideMaximize2, LucideMinimize2, LucideX } from '@lucide/vue'
import { useIsPhone } from '../display'
import HelpBook from './HelpBook.vue'
import HelpDocsView from './HelpDocs.vue'
import { docsLabels, type HelpDocsLabels } from './labels'
import type { HelpDocs } from './core'
import NotificationList from './NotificationList.vue'
import TicketForm, { type TicketLabels } from './TicketForm.vue'
import type { HelpBook as Book, NotificationRow, ReportContext, ReportDraft, TicketRow, TicketThread, TicketUpload } from './index'

export type SupportTab = 'notifications' | 'help' | 'ticket'

export interface SupportLabels extends TicketLabels {
  /** The panel's name, also the button's tooltip. */
  title: string
  close: string
  notifications: string
  help: string
  contents: string
  tutorials: string
  /** The notifications' words. */
  none: string
  loading: string
  readAll: string
  unread: string
}

const props = withDefaults(defineProps<{
  labels: SupportLabels
  /** The front's help (useHelpDocs). */
  docs?: HelpDocs
  /** The help's words; English for any left out. */
  docsLabels?: Partial<HelpDocsLabels>
  /** The reader's language, for the dates of the changelog. */
  locale?: string
  /** The changelog has a release the person has not opened. */
  news?: boolean
  /** An application's name, for links to another front's help. */
  appName?: (key: string) => string
  /** The old help book, for a front that has not moved to `docs`. */
  book?: Book
  /** The chapter of the screen the person is on. */
  chapter?: string
  /** The chapter of what is new: opening it emits `news-seen`. */
  newsChapter?: string
  imageUrl?: (name: string) => string
  notifications: NotificationRow[]
  notificationsLoading?: boolean
  notificationsError?: string
  notificationsMore?: string
  /** Sends a ticket; without it there is no Tickets tab. */
  send?: (draft: ReportDraft, context: ReportContext) => Promise<string | void>
  context?: () => ReportContext
  tickets?: TicketRow[]
  focusTicket?: string
  /** Reads a ticket's conversation and marks it read; with `postMessage`, a ticket opens its conversation. */
  loadThread?: (key: string) => Promise<TicketThread>
  postMessage?: (key: string, text: string) => Promise<void>
  /** How often an open conversation is read again, in milliseconds (10 s when not given). */
  threadPollMs?: number
  /** Lets tickets carry screenshots (TicketForm); `send` then resolves to the new ticket's key. */
  upload?: TicketUpload
  /** The tab to open on next time; Notifications when not given. */
  startTab?: SupportTab
}>(), {
  docs: undefined, docsLabels: undefined, locale: 'en', news: false, appName: undefined, book: undefined,
  chapter: undefined, newsChapter: undefined, imageUrl: undefined, notificationsLoading: false, notificationsError: undefined,
  notificationsMore: undefined, send: undefined, context: undefined, tickets: undefined, focusTicket: undefined, startTab: undefined,
  loadThread: undefined, postMessage: undefined, threadPollMs: undefined, upload: undefined,
})

/** The name of the ticket tab, the same in every front and language. */
const TICKETS = 'Tickets'

const emit = defineEmits<{
  opened: []
  'notification-open': [key: string]
  'read-all': []
  'news-seen': []
  'ticket-sent': []
  'thread-changed': [key: string]
}>()
const open = defineModel<boolean>({ default: false })
const tab = defineModel<SupportTab>('tab', { default: 'notifications' })

const phone = useIsPhone()
const dialog = ref<HTMLDialogElement | null>(null)
const chapterView = ref('')

function sync() {
  const el = dialog.value
  if (!el) return
  if (open.value && !el.open) el.showModal()
  else if (!open.value && el.open) el.close()
}
onMounted(sync)
watch(open, sync, { flush: 'post' })
function onBackdrop(event: MouseEvent) {
  if (event.target === dialog.value) open.value = false
}

watch(open, (isOpen, wasOpen) => {
  if (!isOpen) {
    if (wasOpen && props.docs?.active.value) void props.docs.close()
    return
  }
  tab.value = props.docs?.active.value ? 'help'
    : props.startTab && (props.startTab !== 'ticket' || props.send) ? props.startTab : 'notifications'
  const chapters = props.book?.chapters ?? []
  chapterView.value = props.chapter && chapters.some((c) => c.id === props.chapter) ? props.chapter : (chapters[0]?.id ?? '')
  emit('opened')
}, { immediate: true })

// The help lives in the address: `?docs` opens the panel on Help, the browser's Back closes it.
watch(() => props.docs?.active.value ?? false, (active, was) => {
  if (active && !open.value) open.value = true
  if (active && tab.value !== 'help') tab.value = 'help'
  if (!active && was && open.value && tab.value === 'help') open.value = false
}, { immediate: true })
watch(tab, (now, before) => {
  if (!open.value || !props.docs) return
  if (now === 'help' && !props.docs.active.value) void props.docs.open()
  if (before === 'help' && now !== 'help' && props.docs.active.value) void props.docs.close()
})

const helpLabels = computed(() => docsLabels({ tutorials: props.labels.tutorials, close: props.labels.close, contents: props.labels.contents, ...props.docsLabels }))

const WIDE_KEY = 'cq.help.wide'
const wide = ref(false)
try { wide.value = localStorage.getItem(WIDE_KEY) === '1' } catch { wide.value = false }
function toggleWide() {
  wide.value = !wide.value
  try { localStorage.setItem(WIDE_KEY, wide.value ? '1' : '0') } catch { /* forgotten next time */ }
}
const onHelp = computed(() => tab.value === 'help' && Boolean(props.docs))

watch([tab, chapterView], ([t, c]) => {
  if (open.value && t === 'help' && !props.docs && props.newsChapter && c === props.newsChapter) emit('news-seen')
})

const tabs = computed(() => [
  { key: 'notifications' as const, label: props.labels.notifications },
  { key: 'help' as const, label: props.labels.help },
  ...(props.send ? [{ key: 'ticket' as const, label: TICKETS }] : []),
])
</script>

<template>
  <dialog ref="dialog" class="cq-support" :class="{ phone, wide: wide && onHelp }" :aria-label="labels.title" @close="open = false" @click="onBackdrop">
    <div v-if="open" class="sp">
      <header class="sp-head">
        <button v-if="onHelp && docs?.canBack.value" type="button" class="sp-icon" :title="helpLabels.back" :aria-label="helpLabels.back"
                @click="docs?.back()">
          <LucideArrowLeft :size="18" />
        </button>
        <h2 class="sp-title">{{ labels.title }}</h2>
        <button v-if="onHelp && !phone" type="button" class="sp-icon" :title="wide ? helpLabels.narrow : helpLabels.widen"
                :aria-label="wide ? helpLabels.narrow : helpLabels.widen" :aria-pressed="wide" @click="toggleWide">
          <LucideMinimize2 v-if="wide" :size="16" />
          <LucideMaximize2 v-else :size="16" />
        </button>
        <button type="button" class="sp-icon" :title="labels.close" :aria-label="labels.close" @click="open = false">
          <LucideX :size="18" />
        </button>
      </header>
      <nav class="sp-tabs" role="tablist">
        <button v-for="t in tabs" :key="t.key" type="button" role="tab" :class="{ on: tab === t.key, ticket: t.key === 'ticket' }"
                :aria-selected="tab === t.key" @click="tab = t.key">
          {{ t.label }}
        </button>
      </nav>

      <div v-if="tab === 'notifications'" class="sp-body">
        <NotificationList :rows="notifications" :labels="labels" :loading="notificationsLoading" :error="notificationsError"
                          :more="notificationsMore" :phone="phone"
                          @open="(key) => emit('notification-open', key)" @read-all="emit('read-all')" />
      </div>
      <HelpDocsView v-else-if="tab === 'help' && docs" :docs="docs" :labels="helpLabels" :locale="locale" :news="news"
                    :app-name="appName" :phone="phone" @news-seen="emit('news-seen')">
        <template v-if="$slots.tutorials" #tutorials><slot name="tutorials" /></template>
      </HelpDocsView>
      <HelpBook v-else-if="tab === 'help' && book" v-model:view="chapterView" :book="book" :labels="labels" :image-url="imageUrl" :phone="phone">
        <template v-if="$slots.tutorials" #tutorials><slot name="tutorials" /></template>
      </HelpBook>
      <div v-else-if="tab === 'ticket' && send" class="sp-body padded">
        <TicketForm :labels="labels" :send="send" :context="context" :tickets="tickets" :focus="focusTicket" :phone="phone"
                    :load-thread="loadThread" :post-message="postMessage" :poll-ms="threadPollMs" :upload="upload"
                    @sent="emit('ticket-sent')" @thread-changed="(key) => emit('thread-changed', key)" />
      </div>
    </div>
  </dialog>
</template>

<style scoped>
.cq-support {
  margin: 0 0 0 auto; padding: 0; width: 760px; max-width: calc(100vw / var(--cq-viewport-scale, 1)); height: calc(100dvh / var(--cq-viewport-scale, 1)); max-height: calc(100dvh / var(--cq-viewport-scale, 1));
  border: 0; border-left: 1px solid var(--cq-n200); background: var(--cq-white); color: var(--cq-ink);
  box-shadow: var(--cq-float-shadow); font-family: var(--cq-font); font-size: 13px; line-height: 1.5;
  text-align: start; text-transform: none; letter-spacing: normal; font-weight: 400; overscroll-behavior: contain;
}
.cq-support.phone { width: calc(100vw / var(--cq-viewport-scale, 1)); border-left: 0; box-shadow: none; }
/* A narrow window gives the panel all of it: a tablet upright, a split screen. */
.cq-support.wide { width: calc(100vw / var(--cq-viewport-scale, 1)); }
@media (max-width: 999px) { .cq-support { width: calc(100vw / var(--cq-viewport-scale, 1)); border-left: 0; box-shadow: none; } }
.cq-support::backdrop { background: var(--cq-scrim); }
.sp { position: relative; display: flex; flex-direction: column; height: 100%; min-height: 0; }
.sp-head { flex: none; display: flex; align-items: center; gap: 10px; min-height: 52px; padding: 6px 8px 6px 18px; }
.sp-title { flex: 1; min-width: 0; margin: 0; font-size: 13px; font-weight: 800; letter-spacing: 0.06em; text-transform: uppercase; }
.sp-icon {
  flex: none; display: inline-grid; place-items: center; width: 36px; height: 36px; padding: 0;
  border: 1px solid transparent; background: none; color: var(--cq-ink); cursor: pointer;
}
.sp-icon:hover { background: var(--cq-n50); }
.phone .sp-icon { width: 44px; height: 44px; }
.sp-tabs { flex: none; display: flex; border-bottom: 1px solid var(--cq-n200); }
.sp-tabs button {
  flex: 1 1 auto; height: 42px; padding: 0 10px; border: 0; border-bottom: 3px solid transparent; background: none;
  color: var(--cq-n500); font: inherit; font-size: 11px; font-weight: 800; letter-spacing: 0.06em; text-transform: uppercase;
  white-space: nowrap; cursor: pointer;
}
.phone .sp-tabs button { height: 48px; }
.sp-tabs button:hover { color: var(--cq-ink); }
.sp-tabs button.on { color: var(--cq-ink); border-bottom-color: var(--cq-accent); }
.sp-body { flex: 1; min-height: 0; overflow-y: auto; }
.sp-body.padded { padding: 16px 18px 24px; }
</style>
