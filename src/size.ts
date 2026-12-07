/**
 * Text size: Compact, Normal or Large. The whole page is scaled with CSS `zoom` on <html>
 * (87.5 %, 100 %, 112.5 %), set through `data-cq-size` the way the theme is set through
 * `data-cq-theme`. The front decides where the choice is kept (the account, the browser); this
 * file only applies it.
 *
 * Engines do not agree on what `zoom` does to viewport units and to measured positions. Chrome and
 * Firefox follow the standard: `100vh` inside a zoomed page is scaled with it, and
 * getBoundingClientRect() comes back in screen pixels. WebKit (Safari) does neither. Every engine
 * reports pointer positions (clientX, clientY) and the window (innerWidth, the root's clientWidth)
 * in screen pixels. So nothing here assumes: when a size is applied, two factors are measured.
 *
 * - `--cq-viewport-scale` on <html>: what a `100vh` box measures on screen against the window. Every
 *   viewport unit in a stylesheet is divided by it, `calc(100dvh / var(--cq-viewport-scale, 1))`,
 *   so a full-height frame still fills the window. It is the zoom in Chrome and Firefox, 1 in WebKit.
 * - The ratio between an element's box from getBoundingClientRect() and its own CSS width: a rect
 *   is divided by it before it is used as a CSS length (`rectToCss()`). It is the zoom in Chrome
 *   and Firefox, 1 in WebKit.
 *
 * A pointer position or a window measure is divided by the zoom itself (`screenToCss()`,
 * `cssViewport()`). Never compare a raw rect with a raw clientX: in WebKit they are in different
 * pixels. An SVG's getScreenCTM() is wrong under `zoom` in Firefox and WebKit; `svgPoint()` maps a
 * pointer into an SVG's own units instead.
 *
 * Compact on a touch screen draws Normal: a 44 px button would become 38.5 px, under the size a
 * finger needs. The account menu leaves it out there.
 *
 * To paint the first screen at the right size, the front runs this before its bundle loads, from
 * the copy it keeps in the browser (see the README):
 *
 *   <script>try{var s=localStorage.getItem('<key>');if(s==='large'||(s==='compact'&&!matchMedia('(pointer: coarse)').matches))document.documentElement.dataset.cqSize=s}catch(e){}</script>
 */

export type SizeChoice = 'compact' | 'normal' | 'large'

export const SIZE_CHOICES: SizeChoice[] = ['compact', 'normal', 'large']

/** The zoom each size gives. tokens.css holds the same values. */
export const SIZE_ZOOM: Record<SizeChoice, number> = { compact: 0.875, normal: 1, large: 1.125 }

const TOUCH_QUERY = '(pointer: coarse)'

export const isSizeChoice = (value: unknown): value is SizeChoice =>
  value === 'compact' || value === 'normal' || value === 'large'

/** Whether Compact is offered: not on a screen worked by touch. */
export function canCompact(): boolean {
  return !(typeof matchMedia === 'function' && matchMedia(TOUCH_QUERY).matches)
}

/** The size drawn for a choice: Compact on a touch screen draws Normal. */
export function resolveSize(choice: SizeChoice): SizeChoice {
  return choice === 'compact' && !canCompact() ? 'normal' : choice
}

let current: SizeChoice = 'normal'
let zoom = 1
let ratio = 1

/** Measures how this engine treats `zoom` on viewport units and on measured positions. */
function measure(): void {
  const root = document.documentElement
  const body = document.body
  zoom = parseFloat(getComputedStyle(root).zoom) || 1
  ratio = 1
  root.style.removeProperty('--cq-viewport-scale')
  if (zoom === 1 || !body) return
  const probe = document.createElement('div')
  probe.style.cssText = 'position:absolute;top:0;left:0;width:100px;height:100vh;visibility:hidden;pointer-events:none'
  body.appendChild(probe)
  const box = probe.getBoundingClientRect()
  // The ratio is the zoom (Chrome, Firefox) or 1 (WebKit): snap the measure to the nearer one.
  const rawRatio = box.width / probe.offsetWidth || 1
  ratio = Math.abs(rawRatio - zoom) < Math.abs(rawRatio - 1) ? zoom : 1
  // The probe's height on screen: its box, turned to screen pixels where the engine reports CSS ones.
  const onScreen = (box.height * zoom) / ratio
  probe.remove()
  // Either the engine scales viewport units with the zoom or it does not: take whichever the
  // measure is closer to, so rounding in the measure never leaves a frame a few pixels short.
  const measured = innerHeight > 0 ? onScreen / innerHeight : 1
  if (Math.abs(measured - zoom) < Math.abs(measured - 1)) root.style.setProperty('--cq-viewport-scale', String(zoom))
}

function paint(): void {
  const root = document.documentElement
  const size = resolveSize(current)
  if (size === 'normal') delete root.dataset.cqSize
  else root.dataset.cqSize = size
  if (document.body) measure()
  else document.addEventListener('DOMContentLoaded', measure, { once: true })
}

/** Applies a choice now. */
export function applySize(choice: SizeChoice): void {
  current = isSizeChoice(choice) ? choice : 'normal'
  if (typeof document === 'undefined') return
  paint()
}

/** The choice applied last (before it is resolved for a touch screen). */
export function currentSize(): SizeChoice {
  return current
}

/**
 * A pointer position (clientX, clientY) or a window measure (innerWidth, innerHeight, the root's
 * clientWidth) in the page's CSS pixels. Not for a rect: see `rectToCss()`.
 */
export function screenToCss(value: number): number {
  return value / zoom
}

/** A rect from getBoundingClientRect() in the page's CSS pixels. */
export function rectToCss(rect: DOMRect | { left: number; top: number; right: number; bottom: number; width: number; height: number }) {
  return {
    left: rect.left / ratio,
    top: rect.top / ratio,
    right: rect.right / ratio,
    bottom: rect.bottom / ratio,
    width: rect.width / ratio,
    height: rect.height / ratio,
  }
}

/** The window's size in the page's CSS pixels: what a fixed element can fill. */
export function cssViewport(): { width: number; height: number } {
  if (typeof window === 'undefined') return { width: 0, height: 0 }
  return { width: innerWidth / zoom, height: innerHeight / zoom }
}

/**
 * A pointer position in an SVG's own units (its viewBox), for an SVG drawn with the default
 * `preserveAspectRatio` (xMidYMid meet) or with `none`. Use it instead of getScreenCTM().
 */
export function svgPoint(svg: SVGSVGElement, clientX: number, clientY: number): { x: number; y: number } {
  const box = rectToCss(svg.getBoundingClientRect())
  const x = screenToCss(clientX) - box.left
  const y = screenToCss(clientY) - box.top
  const view = svg.viewBox?.baseVal
  if (!view || !view.width || !view.height || !box.width || !box.height) return { x, y }
  if (svg.preserveAspectRatio?.baseVal?.align === 1 /* SVG_PRESERVEASPECTRATIO_NONE */) {
    return { x: view.x + (x * view.width) / box.width, y: view.y + (y * view.height) / box.height }
  }
  const scale = Math.min(box.width / view.width, box.height / view.height)
  const left = (box.width - view.width * scale) / 2
  const top = (box.height - view.height * scale) / 2
  return { x: view.x + (x - left) / scale, y: view.y + (y - top) / scale }
}

/** The choice kept in this browser under `key`, or null when there is none (or storage is blocked). */
export function readLocalSize(key: string): SizeChoice | null {
  try {
    const value = localStorage.getItem(key)
    return isSizeChoice(value) ? value : null
  } catch {
    return null
  }
}

/** Keeps a copy of the choice in this browser, for the first paint of the next visit. */
export function saveLocalSize(key: string, choice: SizeChoice): void {
  try { localStorage.setItem(key, choice) } catch { /* the next visit paints Normal first */ }
}
