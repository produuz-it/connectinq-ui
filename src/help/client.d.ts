/**
 * The types of `virtual:cq-help`, the module the Vite plugin (connectinq-ui/help/vite) builds
 * from a front's help folder. A front adds `/// <reference types="connectinq-ui/help/client" />`
 * to its env.d.ts.
 */
declare module 'virtual:cq-help' {
  import type { HelpContent, HelpManifest, HelpSearchEntry } from 'connectinq-ui/help/core'
  export const manifest: HelpManifest
  export function loadPage(id: string, locale: string): Promise<HelpContent | null>
  export function loadChangelog(locale: string): Promise<HelpContent | null>
  export function loadSearch(locale: string): Promise<HelpSearchEntry[]>
}
