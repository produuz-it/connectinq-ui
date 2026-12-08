<script setup lang="ts">
/**
 * Tickets: the problems and suggestions the person sends to the team behind the front. *New
 * ticket* is a row at the top: it opens the form under it, with what the browser says about
 * where the person is (`collectContext`) and what the front adds (`context`), all shown before
 * it is sent. Below, when the front passes `tickets`, the person's own tickets with their
 * status. Where a ticket goes is the front's business: the form calls `send` and says whether it
 * worked. `startOpen` shows the form at once, for a place that is only the form.
 *
 * With `loadThread` and `postMessage`, a ticket in the list opens its conversation with the team
 * (TicketThread) in place of the form and the list; a row shows how many messages it has, with a
 * dot while the team's are unread. `focus` (the ticket a notification was about) opens that
 * conversation at once.
 *
 * With `upload`, the form has a screenshot field: pictures pasted (anywhere in the form),
 * dropped or picked are made smaller and shown as thumbnails. The ticket is sent first and its
 * screenshots after it, so a screenshot that fails never loses the text: `send` then returns the
 * new ticket's key, the failed ones are marked and can be tried again. A ticket's conversation
 * shows its screenshots and takes more while it is open.
 *
 * It is a *ticket* in every front and language, never an *issue*, so it is not taken for an issue
 * of the product itself.
 */
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { LucideChevronDown, LucideChevronUp, LucideImage, LucideMessageSquare, LucidePlus } from '@lucide/vue'
import TicketThreadView, { type ThreadLabels } from './TicketThread.vue'
import TicketShots, { type ShotItem } from './TicketShots.vue'
import {
  collectContext, type ReportContext, type ReportDraft, type ReportKind, type TicketRow, type TicketThread,
} from './index'
import { pastedFiles, prepareShots, refusalLines, shotWords, type ShotLabels, type TicketUpload } from './screenshots'

export interface TicketLabels extends ThreadLabels, ShotLabels {
  reportIntro: string
  issue: string
  suggestion: string
  reportTitle: string
  reportDescription: string
  reportDetails: string
  send: string
  sending: string
  sent: string
  sendAnother: string
  failed: string
  /** The head of the person's tickets, and what it says when there are none. */
  yourTickets?: string
  noTickets?: string
}

const props = withDefaults(defineProps<{
  labels: TicketLabels
  /** Sends the ticket; with `upload`, it resolves to the new ticket's key, for its screenshots. */
  send: (draft: ReportDraft, context: ReportContext) => Promise<string | void>
  context?: () => ReportContext
  /** The person's own tickets, newest first; without it there is no list. */
  tickets?: TicketRow[]
  /** A ticket to show lit, the one a notification was about. */
  focus?: string
  /** Reads a ticket's conversation (and marks it read); without it the rows open nothing. */
  loadThread?: (key: string) => Promise<TicketThread>
  /** Sends a message about a ticket. */
  postMessage?: (key: string, text: string) => Promise<void>
  /** How often an open conversation is read again, in milliseconds. */
  pollMs?: number
  /** Lets a ticket carry screenshots; without it there is no screenshot field. */
  upload?: TicketUpload
  phone?: boolean
  /** The form is open from the start. */
  startOpen?: boolean
}>(), {
  context: undefined, tickets: undefined, focus: undefined, loadThread: undefined, postMessage: undefined,
  pollMs: undefined, upload: undefined, phone: false, startOpen: false,
})

/** The name of the action, the same in every front and language. */
const NEW_TICKET = 'New ticket'

const emit = defineEmits<{ sent: []; 'thread-changed': [key: string] }>()

const threads = computed(() => Boolean(props.loadThread && props.postMessage))
const openKey = ref<string | null>(null)
const openRow = computed(() => props.tickets?.find((t) => t.key === openKey.value) ?? null)
// The ticket a notification was about opens once, as soon as it is in the list.
let focusOpened = ''
watch(() => [props.focus, props.tickets] as const, ([focus, tickets]) => {
  if (!threads.value || !focus || focus === focusOpened || !tickets?.some((t) => t.key === focus)) return
  focusOpened = focus
  openKey.value = focus
}, { immediate: true })

function openThread(key: string) {
  if (threads.value) openKey.value = key
}

const kind = ref<ReportKind>('issue')
const title = ref('')
const description = ref('')
const details = ref<ReportContext>({})
// `partial`: the ticket is sent, but not every screenshot.
const state = ref<'idle' | 'sending' | 'sent' | 'failed' | 'partial'>('idle')
const adding = ref(props.startOpen)
const titleInput = ref<HTMLInputElement | null>(null)

function refreshContext() {
  details.value = collectContext(props.context ? props.context() : {})
}
refreshContext()

// ---- screenshots ----------------------------------------------------------------------
interface LocalShot extends ShotItem { file: File; done: boolean }
const shots = ref<LocalShot[]>([])
const shotMessages = ref<string[]>([])
const preparing = ref(0)
/** The ticket once it is sent, so trying the screenshots again does not send it twice. */
const sentKey = ref<string | null>(null)
const shotWordsNow = computed(() => shotWords(props.labels))
let shotSeq = 0

// A screenshot already kept stays on the ticket: only one not sent yet can be taken out here.
const shotItems = computed<ShotItem[]>(() => shots.value.map(({ key, name, src, progress, failed, done }) => ({ key, name, src, progress, failed, removable: !done })))
const canAddShot = computed(() => Boolean(props.upload) && state.value !== 'sending' && preparing.value === 0
  && shots.value.length < (props.upload?.max ?? 0))

async function addShots(files: File[]) {
  const upload = props.upload
  if (!upload || !files.length) return
  preparing.value++
  try {
    const { ok, refused } = await prepareShots(files, upload.max - shots.value.length, upload)
    shotMessages.value = refusalLines(refused, props.labels, upload)
    for (const file of ok) {
      shots.value.push({ key: `s${++shotSeq}`, name: file.name, src: URL.createObjectURL(file), file, done: false, failed: false, progress: null })
    }
  } finally {
    preparing.value--
  }
}

function removeShot(key: string) {
  const shot = shots.value.find((s) => s.key === key)
  if (shot?.src) URL.revokeObjectURL(shot.src)
  shots.value = shots.value.filter((s) => s.key !== key)
  shotMessages.value = []
}

function clearShots() {
  for (const shot of shots.value) if (shot.src) URL.revokeObjectURL(shot.src)
  shots.value = []
  shotMessages.value = []
}
onBeforeUnmount(clearShots)

function onPaste(event: ClipboardEvent) {
  const files = pastedFiles(event)
  if (!files.length || !canAddShot.value) return
  event.preventDefault()
  void addShots(files)
}

/** Sends the screenshots not sent yet, one after the other; true when every one is kept. */
async function uploadShots(ticket: string): Promise<boolean> {
  const upload = props.upload
  if (!upload) return true
  for (const shot of shots.value) {
    if (shot.done) continue
    shot.failed = false
    shot.progress = 0
    try {
      await upload.add(ticket, shot.file, (fraction) => { shot.progress = fraction })
      shot.done = true
    } catch {
      shot.failed = true
    } finally {
      shot.progress = null
    }
  }
  return shots.value.every((s) => s.done)
}

// ---- sending --------------------------------------------------------------------------
const canSend = computed(() => title.value.trim().length > 0 && state.value !== 'sending' && preparing.value === 0)

async function submit() {
  if (!canSend.value && state.value !== 'partial') return
  state.value = 'sending'
  if (sentKey.value === null) {
    refreshContext()
    try {
      const key = await props.send({ kind: kind.value, title: title.value.trim(), description: description.value.trim() }, details.value)
      sentKey.value = typeof key === 'string' ? key : ''
    } catch {
      state.value = 'failed'
      return
    }
    emit('sent')
  }
  // A front that gives no key gets no screenshots sent; it should not pass `upload` then.
  const all = sentKey.value && shots.value.length ? await uploadShots(sentKey.value) : true
  state.value = all ? 'sent' : 'partial'
  // The list's screenshot count follows.
  if (shots.value.some((s) => s.done)) emit('sent')
}

function another() {
  title.value = ''
  description.value = ''
  state.value = 'idle'
  sentKey.value = null
  clearShots()
  refreshContext()
}

async function toggle() {
  adding.value = !adding.value
  if (!adding.value) return
  // A ticket sent before leaves the form ready for the next one.
  if (state.value === 'sent') another()
  else refreshContext()
  await nextTick()
  titleInput.value?.focus()
}
</script>

<template>
  <div class="tf" :class="{ phone }">
    <TicketThreadView v-if="threads && openRow && loadThread && postMessage" :key="openRow.key" :labels="labels"
                      :row="openRow" :load="loadThread" :post="postMessage" :poll-ms="pollMs" :upload="upload" :phone="phone"
                      @back="openKey = null" @changed="emit('thread-changed', openRow.key)" />
    <template v-else>
    <button type="button" class="tf-new" :class="{ on: adding }" :aria-expanded="adding" @click="toggle">
      <LucidePlus :size="16" /><span>{{ NEW_TICKET }}</span><component :is="adding ? LucideChevronUp : LucideChevronDown" :size="16" />
    </button>
    <form v-if="adding" class="tf-form" @submit.prevent="submit" @paste="onPaste">
      <template v-if="state !== 'sent' && state !== 'partial'">
        <p class="tf-hint">{{ labels.reportIntro }}</p>
        <div class="tf-kinds" role="radiogroup">
          <label><input v-model="kind" type="radio" value="issue">{{ labels.issue }}</label>
          <label><input v-model="kind" type="radio" value="suggestion">{{ labels.suggestion }}</label>
        </div>
        <label class="tf-field">
          <span>{{ labels.reportTitle }}</span>
          <input ref="titleInput" v-model="title" type="text" maxlength="200" required>
        </label>
        <label class="tf-field">
          <span>{{ labels.reportDescription }}</span>
          <textarea v-model="description" rows="6" maxlength="10000" />
        </label>
        <TicketShots v-if="upload" :labels="labels" :items="shotItems" :types="upload.types" :can-add="canAddShot"
                     :can-remove="state !== 'sending'" :messages="shotMessages" :phone="phone"
                     @add="addShots" @remove="removeShot" />
        <details class="tf-details">
          <summary>{{ labels.reportDetails }}</summary>
          <dl>
            <template v-for="(value, key) in details" :key="key">
              <dt>{{ key }}</dt><dd>{{ value }}</dd>
            </template>
          </dl>
        </details>
        <p v-if="state === 'failed'" class="tf-box note" role="alert">{{ labels.failed }}</p>
        <div class="tf-foot">
          <button type="submit" class="tf-btn primary" :disabled="!canSend">
            <span v-if="state === 'sending'" class="tf-spinner" />{{ state === 'sending' ? labels.sending : labels.send }}
          </button>
        </div>
      </template>
      <template v-else-if="state === 'partial'">
        <p class="tf-box tip" role="status">{{ labels.sent }}</p>
        <TicketShots v-if="upload" :labels="labels" :items="shotItems" :types="upload.types" :can-add="false"
                     :can-remove="true" :phone="phone" @remove="removeShot" />
        <p class="tf-box note" role="alert">{{ shotWordsNow.shotsFailed }}</p>
        <div class="tf-foot">
          <button type="button" class="tf-btn" @click="another">{{ labels.sendAnother }}</button>
          <button type="submit" class="tf-btn primary">{{ shotWordsNow.retry }}</button>
        </div>
      </template>
      <template v-else>
        <p class="tf-box tip" role="status">{{ labels.sent }}</p>
        <div class="tf-foot"><button type="button" class="tf-btn" @click="another">{{ labels.sendAnother }}</button></div>
      </template>
    </form>

    <section v-if="tickets" class="tf-list">
      <h3>{{ labels.yourTickets }}</h3>
      <p v-if="!tickets.length" class="tf-hint">{{ labels.noTickets }}</p>
      <component :is="threads ? 'button' : 'div'" v-for="row in tickets" :key="row.key" class="tf-row"
                 :class="{ lit: row.key === focus }" :type="threads ? 'button' : undefined" @click="openThread(row.key)">
        <div class="tf-main">
          <b>{{ row.title }}</b>
          <small><span>{{ row.kindLabel }}</span> · <span class="mono">{{ row.when }}</span></small>
          <small v-if="row.reply" class="tf-reply">{{ row.reply }}</small>
        </div>
        <span v-if="row.files" class="tf-count" :title="shotWordsNow.screenshots">
          <LucideImage :size="13" />{{ row.files }}
        </span>
        <span v-if="threads && row.messages" class="tf-count" :class="{ unread: row.unread }"
              :title="labels.conversation ?? 'Conversation'">
          <LucideMessageSquare :size="13" />{{ row.messages }}<i v-if="row.unread" class="tf-dot" />
        </span>
        <span class="tf-chip" :class="row.status">{{ row.statusLabel }}</span>
      </component>
    </section>
    </template>
  </div>
</template>

<style scoped>
.tf { display: flex; flex-direction: column; gap: 16px; }
.tf-new {
  display: flex; align-items: center; gap: 8px; width: 100%; min-height: 40px; padding: 0 12px; border: 1px solid var(--cq-n200);
  background: var(--cq-white); color: var(--cq-ink); font: inherit; font-size: 12px; font-weight: 800; letter-spacing: 0.06em;
  text-transform: uppercase; text-align: start; cursor: pointer;
}
.tf-new > span { flex: 1; }
.tf-new:hover, .tf-new.on { border-color: var(--cq-ink); }
.phone .tf-new { min-height: 48px; }
.tf-form { display: flex; flex-direction: column; gap: 14px; }
.tf-hint { margin: 0; font-size: 12px; color: var(--cq-n500); }
.tf-kinds { display: flex; flex-wrap: wrap; gap: 6px 18px; }
.tf-kinds label { display: inline-flex; align-items: center; gap: 8px; min-height: 34px; cursor: pointer; }
.phone .tf-kinds label { min-height: 44px; }
.tf-kinds input { width: 16px; height: 16px; margin: 0; accent-color: var(--cq-accent); }
.tf-field { display: flex; flex-direction: column; gap: 4px; }
.tf-field > span { font-size: 11px; font-weight: 800; letter-spacing: 0.08em; text-transform: uppercase; }
.tf-field input, .tf-field textarea {
  width: 100%; box-sizing: border-box; padding: 7px 10px; border: 1px solid var(--cq-n200); border-radius: 0;
  background: var(--cq-white); color: var(--cq-ink); font: inherit; font-size: 13px;
}
.tf-field input { height: 34px; }
.phone .tf-field input { height: 44px; font-size: 16px; }
.phone .tf-field textarea { font-size: 16px; }
.tf-field textarea { resize: vertical; }
.tf-field input:focus-visible, .tf-field textarea:focus-visible { outline: 2px solid var(--cq-accent); outline-offset: -1px; }
.tf-details summary { font-size: 12px; color: var(--cq-n500); cursor: pointer; }
.tf-details dl { display: grid; grid-template-columns: max-content 1fr; gap: 2px 12px; margin: 8px 0 0; font-family: var(--cq-mono); font-size: 11px; }
.tf-details dt { color: var(--cq-n500); }
.tf-details dd { margin: 0; overflow-wrap: anywhere; }
.tf-box { margin: 0; padding: 9px 12px; border-left: 3px solid var(--cq-accent); background: var(--cq-n50); }
.tf-box.note { border-left-color: var(--cq-accent-hover); background: var(--cq-warn-tint); color: var(--cq-warn-ink); }
.tf-foot { display: flex; justify-content: flex-end; gap: 8px; }
.tf-btn {
  display: inline-flex; align-items: center; gap: 8px; height: 34px; padding: 0 14px; border: 1px solid var(--cq-n200);
  background: var(--cq-white); color: var(--cq-ink); font: inherit; font-size: 12px; font-weight: 800;
  letter-spacing: 0.06em; text-transform: uppercase; cursor: pointer;
}
.phone .tf-btn { height: 44px; padding: 0 16px; }
.tf-btn:hover:not(:disabled) { border-color: var(--cq-ink); }
.tf-btn.primary { background: var(--cq-ink); border-color: var(--cq-ink); color: var(--cq-white); }
.tf-btn.primary:hover:not(:disabled) { background: var(--cq-accent); border-color: var(--cq-accent); color: var(--cq-on-accent); }
.tf-btn:disabled { opacity: 0.45; cursor: default; }
.tf-spinner { width: 14px; height: 14px; border: 2px solid var(--cq-n500); border-top-color: var(--cq-white); border-radius: 50%;
  animation: tf-spin 0.8s linear infinite; }
@keyframes tf-spin { to { transform: rotate(360deg); } }
@media (prefers-reduced-motion: reduce) { .tf-spinner { animation: none; } }

.tf-list { padding-top: 2px; }
.tf-list h3 { margin: 0 0 8px; font-size: 11px; font-weight: 800; letter-spacing: 0.08em; text-transform: uppercase; color: var(--cq-accent-hover); }
.tf-row { display: flex; align-items: flex-start; gap: 10px; padding: 9px 0; border-bottom: 1px solid var(--cq-n100); }
button.tf-row {
  width: 100%; margin: 0; border-width: 0 0 1px; border-style: solid; border-color: var(--cq-n100); border-radius: 0;
  background: none; color: inherit; font: inherit; text-align: start; cursor: pointer;
}
button.tf-row:hover { background: var(--cq-n50); }
button.tf-row:focus-visible { outline: 2px solid var(--cq-accent); outline-offset: -2px; }
.phone button.tf-row { min-height: 52px; }
.tf-count { position: relative; flex: none; display: inline-flex; align-items: center; gap: 4px; height: 20px;
  font-family: var(--cq-mono); font-size: 11px; color: var(--cq-n500); }
.tf-count.unread { color: var(--cq-ink); font-weight: 800; }
.tf-dot { position: absolute; top: -1px; left: 9px; width: 7px; height: 7px; border-radius: 50% !important; background: var(--cq-accent); }
.tf-row.lit { background: var(--cq-selected); box-shadow: inset 3px 0 0 var(--cq-accent); padding-left: 8px; }
.tf-main { flex: 1; min-width: 0; line-height: 1.35; }
.tf-main b { display: block; font-size: 13px; overflow-wrap: anywhere; }
.tf-main small { display: block; font-size: 11.5px; color: var(--cq-n500); }
.tf-main .mono { font-family: var(--cq-mono); }
.tf-reply { margin-top: 4px; color: var(--cq-ink) !important; }
.tf-chip {
  flex: none; display: inline-flex; align-items: center; height: 20px; padding: 0 7px; white-space: nowrap;
  font-size: 10.5px; font-weight: 800; letter-spacing: 0.06em; text-transform: uppercase;
  border: 1px solid currentColor; color: var(--cq-n400);
}
.tf-chip.sent { color: var(--cq-ink); }
.tf-chip.resolved { color: var(--cq-good-ink); }
</style>
