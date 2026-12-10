import type { Plugin } from 'vite'

export interface CqHelpOptions {
  /** The help folder, `help` beside the Vite config by default. */
  dir?: string
  /** Show the changelog's `SOON` release (a test build). */
  soon?: boolean
  /** The branch included topics are read from (`main` by default). */
  ref?: string
  /** The GitHub token for included topics (`HELP_GITHUB_TOKEN` by default). */
  token?: string
  /** Stop when included topics cannot be read (true in a build, false on the dev server). */
  failOnInclude?: boolean
}

export default function cqHelp(options?: CqHelpOptions): Plugin

/** Everything wrong with a help folder, as lines a person can act on; empty when it passes. */
export function checkHelp(dir: string, options?: { known?: (page: string) => boolean }): string[]

interface ReadPart { file: string; data: Record<string, string | string[]>; title: string; intro: string; sections: { id: string; title: string; body: string }[] }
/** A help folder, read and split, not rendered. */
export function readHelp(dir: string): {
  locales: string[]
  topics: { id: string; pages: string[] }[]
  pages: Record<string, { id: string; locales: Record<string, ReadPart> }>
  changelog: Record<string, ReadPart>
}
