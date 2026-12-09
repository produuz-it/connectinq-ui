/**
 * The products of the platform as the application switcher draws them, in the menu's order:
 * the applications first (rows), then the tools (a grid). Each one is a mark (`logo`, drawn
 * as it is, with nothing behind it, on a light or a dark theme) or a 24 x 24 glyph on a tile.
 * Which entries an account sees, where each one lives and what it is called stay in the front.
 */
import type { SwitcherEntry } from './switcher'
import connectinq from './marks/connectinq.png'
import mob from './marks/mob.svg'
import produuzit from './marks/produuzit.png'
import produuzitManager from './marks/produuzit-manager.svg'
import qr from './marks/qr.svg'
import sawSplitter from './marks/saw-splitter.svg'

export type PlatformKey = 'produuzit' | 'manager' | 'planner' | 'qr' | 'sawsplit' | 'moblite'

export type PlatformLook = Pick<SwitcherEntry, 'kind' | 'logo' | 'glyph' | 'tile' | 'ink' | 'beta'>

/** The marks as image URLs, also for a front's own brand (side menu, sign-in page). */
export const MARKS = { produuzit, produuzitManager, connectinq, sawSplitter, mob, qr }

export const PLATFORM: Record<PlatformKey, PlatformLook> = {
  produuzit: { kind: 'application', logo: produuzit },
  // Not finished yet: the switcher tags it BETA.
  manager: { kind: 'application', logo: produuzitManager, beta: true },
  planner: { kind: 'application', logo: connectinq },
  qr: { kind: 'tool', logo: qr },
  sawsplit: { kind: 'tool', logo: sawSplitter },
  moblite: { kind: 'tool', logo: mob },
}

/** The keys in the menu's order. */
export const PLATFORM_ORDER = Object.keys(PLATFORM) as PlatformKey[]

export const isPlatformKey = (key: unknown): key is PlatformKey =>
  typeof key === 'string' && Object.prototype.hasOwnProperty.call(PLATFORM, key)
