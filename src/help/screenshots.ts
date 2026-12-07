/**
 * Screenshots with a ticket: what the person pastes, drops or picks, made smaller in the browser
 * before it is sent, and the PUT that sends it with its progress.
 *
 * Only the drawing and the bytes are here. How many a ticket takes, how large one may be and
 * where it goes are the front's: it passes them in `TicketUpload`.
 */

/** What a front passes to let tickets carry screenshots. */
export interface TicketUpload {
  /**
   * Sends one picture to a ticket and resolves once it is kept. `progress` is called with a
   * fraction from 0 to 1 while it goes.
   */
  add: (ticket: string, file: File, progress: (fraction: number) => void) => Promise<void>
  /** A ticket's pictures, oldest first, with an address to show each; read when its conversation opens. */
  list?: (ticket: string) => Promise<TicketFileRow[]>
  /** Takes a picture off a ticket that is still open. */
  remove?: (ticket: string, file: string) => Promise<void>
  /** How many pictures a ticket holds at most. */
  max: number
  /** The largest picture, in bytes, after it is made smaller. */
  maxBytes: number
  /** The MIME types taken, such as `image/png`. */
  types: string[]
}

/** One picture of a ticket, as the front gives it. */
export interface TicketFileRow {
  key: string
  name: string
  /** Where to show it; null when it cannot be shown now. */
  url: string | null
}

/** Why a picture is not taken. */
export type ShotRefusal = 'type' | 'size' | 'count'

export interface ShotRefused { name: string; reason: ShotRefusal; size?: number }

/**
 * The words of the screenshot field, all optional; `{name}`, `{size}` and `{max}` are filled in.
 * `screenshotsKept` and `screenshotsRemoved` say how long the front keeps them, so they are the
 * front's to word: without them nothing is said about it.
 */
export interface ShotLabels {
  screenshots?: string
  addScreenshots?: string
  screenshotsHint?: string
  screenshotsKept?: string
  screenshotsRemoved?: string
  removeScreenshot?: string
  shotTooLarge?: string
  shotWrongType?: string
  shotTooMany?: string
  shotsFailed?: string
  shotsListFailed?: string
  retry?: string
}

export function shotWords(labels: ShotLabels) {
  return {
    screenshots: labels.screenshots ?? 'Screenshots',
    addScreenshots: labels.addScreenshots ?? 'Add screenshots',
    screenshotsHint: labels.screenshotsHint ?? 'Paste (Ctrl+V), drop or pick pictures.',
    screenshotsKept: labels.screenshotsKept ?? '',
    screenshotsRemoved: labels.screenshotsRemoved ?? 'The screenshots of this ticket have been removed.',
    removeScreenshot: labels.removeScreenshot ?? 'Remove',
    shotTooLarge: labels.shotTooLarge ?? '{name} is {size}: the most is {max}.',
    shotWrongType: labels.shotWrongType ?? '{name}: only pictures (PNG, JPEG, GIF, WebP).',
    shotTooMany: labels.shotTooMany ?? '{max} screenshots at most.',
    shotsFailed: labels.shotsFailed ?? 'Not every screenshot was sent. Try them again.',
    shotsListFailed: labels.shotsListFailed ?? 'The screenshots could not be loaded.',
    retry: labels.retry ?? 'Try again',
  }
}

function fill(text: string, values: Record<string, string>): string {
  return text.replace(/\{(\w+)\}/g, (all, key: string) => values[key] ?? all)
}

/** What the person is told about pictures that were not taken; one line per reason. */
export function refusalLines(refused: ShotRefused[], labels: ShotLabels, rules: Pick<TicketUpload, 'max' | 'maxBytes'>): string[] {
  const words = shotWords(labels)
  const lines: string[] = []
  for (const r of refused) {
    if (r.reason === 'type') lines.push(fill(words.shotWrongType, { name: r.name }))
    if (r.reason === 'size') {
      lines.push(fill(words.shotTooLarge, { name: r.name, size: formatBytes(r.size ?? 0), max: formatBytes(rules.maxBytes) }))
    }
  }
  if (refused.some((r) => r.reason === 'count')) lines.push(fill(words.shotTooMany, { max: String(rules.max) }))
  return lines
}

/** The longest side a picture is sent at. */
export const MAX_SIDE = 2560
/** Below this, a picture that already fits is sent as it is. */
const KEEP_BYTES = 1024 * 1024
/** Animated GIFs would lose their frames on a canvas: they are sent as they are. */
const KEEP_TYPES = ['image/gif']

const EXTENSIONS: Record<string, string> = {
  'image/png': '.png', 'image/jpeg': '.jpg', 'image/webp': '.webp', 'image/gif': '.gif',
}

/** The size a picture is drawn at: its own, or scaled down so its longer side is `maxSide`. */
export function fitSize(width: number, height: number, maxSide = MAX_SIDE): { width: number; height: number } {
  const longer = Math.max(width, height)
  if (longer <= maxSide || longer <= 0) return { width, height }
  const scale = maxSide / longer
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) }
}

/** A file's name with the extension of `type`; a pasted picture with no name gets one. */
export function renameFor(name: string, type: string): string {
  const ext = EXTENSIONS[type] ?? ''
  const base = (name || 'screenshot').replace(/\.[^./\\]*$/, '') || 'screenshot'
  return base + ext
}

/** Sizes as people read them: `850 KB`, `7.2 MB`. */
export function formatBytes(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1).replace(/\.0$/, '')} MB`
}

function toBlob(canvas: HTMLCanvasElement, type: string, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, type, quality))
}

/**
 * A picture made ready to send: at most `MAX_SIDE` on its long side, as WebP, or JPEG where the
 * browser cannot write WebP. A picture that is already small and fits is kept as it is, and so
 * is a GIF. When it cannot be drawn, the file is returned unchanged; the size check decides.
 */
export async function shrink(file: File, maxBytes: number): Promise<File> {
  if (KEEP_TYPES.includes(file.type) || typeof document === 'undefined' || typeof createImageBitmap !== 'function') return file
  const bitmap = await createImageBitmap(file).catch(() => null)
  if (!bitmap) return file
  const size = fitSize(bitmap.width, bitmap.height)
  if (file.size <= KEEP_BYTES && size.width === bitmap.width) {
    bitmap.close()
    return file
  }
  const canvas = document.createElement('canvas')
  canvas.width = size.width
  canvas.height = size.height
  canvas.getContext('2d')?.drawImage(bitmap, 0, 0, size.width, size.height)
  bitmap.close()
  let best: Blob | null = null
  for (const quality of [0.85, 0.7, 0.5]) {
    let blob = await toBlob(canvas, 'image/webp', quality)
    // A browser that cannot write WebP gives a PNG instead.
    if (!blob || blob.type !== 'image/webp') blob = await toBlob(canvas, 'image/jpeg', quality)
    if (!blob) break
    best = blob
    if (blob.size <= maxBytes) break
  }
  if (!best || (best.size >= file.size && size.width === bitmap.width)) return file
  return new File([best], renameFor(file.name, best.type), { type: best.type, lastModified: Date.now() })
}

/**
 * The pictures to send out of what the person gave: each made smaller, then checked against the
 * front's rules. `room` is how many more the ticket takes.
 */
export async function prepareShots(
  files: File[], room: number, rules: Pick<TicketUpload, 'maxBytes' | 'types'>,
): Promise<{ ok: File[]; refused: ShotRefused[] }> {
  const ok: File[] = []
  const refused: ShotRefused[] = []
  for (const file of files) {
    if (!rules.types.includes(file.type)) {
      refused.push({ name: file.name, reason: 'type' })
      continue
    }
    if (ok.length >= room) {
      refused.push({ name: file.name, reason: 'count' })
      continue
    }
    const ready = await shrink(file, rules.maxBytes)
    if (ready.size > rules.maxBytes) {
      refused.push({ name: file.name, reason: 'size', size: ready.size })
      continue
    }
    // A pasted picture may have no name, or one that does not end in its type's extension.
    const named = ready.name.toLowerCase().endsWith(EXTENSIONS[ready.type] ?? '')
      || (ready.type === 'image/jpeg' && /\.jpe?g$/i.test(ready.name))
    ok.push(named && ready.name ? ready : new File([ready], renameFor(ready.name, ready.type), { type: ready.type }))
  }
  return { ok, refused }
}

/** The pictures in a paste, if any. */
export function pastedFiles(event: ClipboardEvent): File[] {
  return Array.from(event.clipboardData?.files ?? []).filter((f) => f.type.startsWith('image/'))
}

/**
 * Sends a body to a signed address with exactly the headers given, and reports how far it is.
 * XMLHttpRequest, because `fetch` gives no upload progress.
 */
export function putWithProgress(
  url: string, method: string, headers: Record<string, string>, body: Blob, progress: (fraction: number) => void,
): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.open(method || 'PUT', url)
    for (const [name, value] of Object.entries(headers)) xhr.setRequestHeader(name, value)
    xhr.upload.onprogress = (event) => { if (event.lengthComputable) progress(event.loaded / event.total) }
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        progress(1)
        resolve()
      } else reject(new Error(`Upload refused (${xhr.status})`))
    }
    xhr.onerror = () => reject(new Error('Upload failed'))
    xhr.onabort = () => reject(new Error('Upload stopped'))
    xhr.send(body)
  })
}
