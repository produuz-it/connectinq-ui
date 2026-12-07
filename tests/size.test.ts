/**
 * The text size (src/size.ts): what a choice puts on <html>, Compact on a touch screen, the browser
 * copy, the account menu's row, and no viewport unit left undivided by the measured factor.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { createApp, h, nextTick } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { applySize, canCompact, isSizeChoice, readLocalSize, resolveSize, saveLocalSize, screenToCss, cssViewport } from '../src/size'
import AccountMenu from '../src/AccountMenu.vue'

function touchDevice(touch: boolean) {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: touch && query.includes('coarse'), media: query, addEventListener() {}, removeEventListener() {},
  }))
}

afterEach(() => {
  vi.unstubAllGlobals()
  delete document.documentElement.dataset.cqSize
  localStorage.clear()
  document.body.innerHTML = ''
})

describe('size', () => {
  it('knows its three choices', () => {
    expect(isSizeChoice('compact')).toBe(true)
    expect(isSizeChoice('huge')).toBe(false)
    expect(isSizeChoice(undefined)).toBe(false)
  })

  it('draws Normal for Compact on a touch screen', () => {
    touchDevice(true)
    expect(canCompact()).toBe(false)
    expect(resolveSize('compact')).toBe('normal')
    expect(resolveSize('large')).toBe('large')
    touchDevice(false)
    expect(resolveSize('compact')).toBe('compact')
  })

  it('puts the size on <html>, and nothing for Normal', () => {
    touchDevice(false)
    applySize('large')
    expect(document.documentElement.dataset.cqSize).toBe('large')
    applySize('normal')
    expect(document.documentElement.dataset.cqSize).toBeUndefined()
    applySize('wrong' as never)
    expect(document.documentElement.dataset.cqSize).toBeUndefined()
  })

  it('keeps the measured lengths as they are at Normal', () => {
    touchDevice(false)
    applySize('normal')
    expect(screenToCss(120)).toBe(120)
    expect(cssViewport().width).toBe(window.innerWidth)
  })

  it('keeps a copy in the browser', () => {
    expect(readLocalSize('k')).toBeNull()
    saveLocalSize('k', 'compact')
    expect(readLocalSize('k')).toBe('compact')
    localStorage.setItem('k', 'huge')
    expect(readLocalSize('k')).toBeNull()
  })
})

describe('account menu', () => {
  const sizes = [
    { value: 'compact' as const, label: 'Compact' },
    { value: 'normal' as const, label: 'Normal' },
    { value: 'large' as const, label: 'Large' },
  ]

  async function openMenu() {
    const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/', component: { render: () => null } }] })
    const picked: string[] = []
    const host = document.createElement('div')
    document.body.appendChild(host)
    createApp({
      render: () => h(AccountMenu, {
        name: 'Account name', languages: [{ value: 'en', label: 'English' }], language: 'en',
        labels: { title: 'Account', language: 'Language', signOut: 'Sign out', size: 'Text size' },
        sizes, size: 'normal', onSize: (value: string) => picked.push(value),
      }),
    }).use(router).mount(host)
    await router.isReady()
    host.querySelector<HTMLButtonElement>('.cq-account')!.click()
    await nextTick()
    return picked
  }

  it('offers the three sizes with a mouse and emits the one pressed', async () => {
    touchDevice(false)
    const picked = await openMenu()
    const row = [...document.querySelectorAll<HTMLButtonElement>('[aria-label="Text size"] button')]
    expect(row.map((button) => button.textContent?.trim())).toEqual(['A Compact', 'A Normal', 'A Large'])
    row[2]!.click()
    expect(picked).toEqual(['large'])
  })

  it('leaves Compact out on a touch screen', async () => {
    touchDevice(true)
    await openMenu()
    const row = [...document.querySelectorAll('[aria-label="Text size"] button')]
    expect(row.map((button) => button.textContent?.trim())).toEqual(['A Normal', 'A Large'])
  })
})

describe('viewport units', () => {
  // A bare 100dvh is too tall or too short at Compact and Large in Chrome and Firefox.
  const SRC = join(__dirname, '..', 'src')
  const files = (dir: string): string[] => readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    return statSync(path).isDirectory() ? files(path) : /\.(css|vue)$/.test(name) ? [path] : []
  })

  it('are all divided by --cq-viewport-scale', () => {
    const bare = files(SRC).flatMap((path) =>
      readFileSync(path, 'utf8').split('\n').flatMap((line, index) =>
        [...line.matchAll(/(?<![\w.-])\d+(?:\.\d+)?(?:[dsl]?v[hw])\b(?! \/ var\(--cq-viewport-scale)/g)]
          .map((match) => `${path.slice(SRC.length + 1)}:${index + 1} ${match[0]}`)))
    expect(bare).toEqual([])
  })
})
