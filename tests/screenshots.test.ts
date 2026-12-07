import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  fitSize, formatBytes, pastedFiles, prepareShots, putWithProgress, refusalLines, renameFor, shotWords, shrink,
} from '../src/help/screenshots'

const MB = 1024 * 1024
const RULES = { max: 5, maxBytes: 5 * MB, types: ['image/png', 'image/jpeg', 'image/gif', 'image/webp'] }

/** A file of `size` bytes; its content does not matter, the picture is faked by `decodesAs`. */
function file(name: string, type: string, size = 1000): File {
  return new File([new Uint8Array(size)], name, { type })
}

/**
 * The browser's picture tools, faked: `createImageBitmap` answers a picture of `width` x `height`,
 * and the canvas writes `sizes[type]` bytes for each type it can write (none for one it cannot,
 * which gives a PNG, as a browser does). Records what the canvas was drawn at.
 */
function decodesAs(width: number, height: number, sizes: Record<string, number | number[]>) {
  const drawn: { width: number; height: number }[] = []
  const closed = vi.fn()
  vi.stubGlobal('createImageBitmap', vi.fn(async () => ({ width, height, close: closed })))
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(function (this: HTMLCanvasElement) {
    return { drawImage: () => drawn.push({ width: this.width, height: this.height }) } as unknown as CanvasRenderingContext2D
  } as never)
  const calls: Record<string, number> = {}
  vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation((callback: BlobCallback, type?: string) => {
    const asked = type ?? 'image/png'
    const known = sizes[asked]
    const written = known === undefined ? 'image/png' : asked
    const list = sizes[written] ?? 10
    const n = calls[written] = (calls[written] ?? 0) + 1
    const size = Array.isArray(list) ? list[Math.min(n - 1, list.length - 1)]! : list
    callback(new Blob([new Uint8Array(size)], { type: written }))
  })
  return { drawn, closed, calls }
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('fitSize', () => {
  it('keeps a picture that fits', () => {
    expect(fitSize(1920, 1080)).toEqual({ width: 1920, height: 1080 })
    expect(fitSize(2560, 1000)).toEqual({ width: 2560, height: 1000 })
  })

  it('scales the longer side down to the limit, landscape or portrait', () => {
    expect(fitSize(5120, 2880)).toEqual({ width: 2560, height: 1440 })
    expect(fitSize(1000, 4000, 2000)).toEqual({ width: 500, height: 2000 })
  })

  it('never draws a side of zero', () => {
    expect(fitSize(100_000, 1)).toEqual({ width: 2560, height: 1 })
    expect(fitSize(0, 0)).toEqual({ width: 0, height: 0 })
  })
})

describe('renameFor', () => {
  it('gives the name the extension of its type', () => {
    expect(renameFor('timeline.png', 'image/webp')).toBe('timeline.webp')
    expect(renameFor('photo.final.PNG', 'image/jpeg')).toBe('photo.final.jpg')
    expect(renameFor('notes', 'image/png')).toBe('notes.png')
  })

  it('names a picture that came without a name', () => {
    expect(renameFor('', 'image/png')).toBe('screenshot.png')
    expect(renameFor('.png', 'image/webp')).toBe('screenshot.webp')
  })
})

describe('formatBytes', () => {
  it('reads as KB below a megabyte, never 0 KB', () => {
    expect(formatBytes(10)).toBe('1 KB')
    expect(formatBytes(850 * 1024)).toBe('850 KB')
  })

  it('reads as MB with one decimal, without a trailing .0', () => {
    expect(formatBytes(7.2 * MB)).toBe('7.2 MB')
    expect(formatBytes(5 * MB)).toBe('5 MB')
  })
})

describe('the words', () => {
  it('has a default for every word, and the front\'s words win', () => {
    const words = shotWords({ retry: 'Opnieuw' })
    expect(words.retry).toBe('Opnieuw')
    expect(words.screenshots).toBe('Screenshots')
    // How long screenshots are kept is the front's to say: nothing by default.
    expect(words.screenshotsKept).toBe('')
  })

  it('says why each picture was refused, and "too many" once', () => {
    const lines = refusalLines([
      { name: 'notes.txt', reason: 'type' },
      { name: 'huge.png', reason: 'size', size: 7.2 * MB },
      { name: 'six.png', reason: 'count' },
      { name: 'seven.png', reason: 'count' },
    ], {}, RULES)
    expect(lines).toEqual([
      'notes.txt: only pictures (PNG, JPEG, GIF, WebP).',
      'huge.png is 7.2 MB: the most is 5 MB.',
      '5 screenshots at most.',
    ])
  })

  it('fills the front\'s own words and leaves a placeholder it does not know', () => {
    const lines = refusalLines([{ name: 'a.png', reason: 'size', size: 6 * MB }], { shotTooLarge: '{name}: {size} > {max} {other}' }, RULES)
    expect(lines).toEqual(['a.png: 6 MB > 5 MB {other}'])
  })
})

describe('shrink', () => {
  it('sends a GIF as it is, so it keeps its frames', async () => {
    const fake = decodesAs(4000, 3000, { 'image/webp': 100 })
    const gif = file('anim.gif', 'image/gif', 3 * MB)
    expect(await shrink(gif, 5 * MB)).toBe(gif)
    expect(fake.drawn).toEqual([])
  })

  it('sends the file unchanged when the browser cannot decode it', async () => {
    vi.stubGlobal('createImageBitmap', vi.fn(async () => { throw new Error('broken') }))
    const png = file('broken.png', 'image/png', 2 * MB)
    expect(await shrink(png, 5 * MB)).toBe(png)
  })

  it('sends the file unchanged in a browser without createImageBitmap', async () => {
    vi.stubGlobal('createImageBitmap', undefined)
    const png = file('a.png', 'image/png', 2 * MB)
    expect(await shrink(png, 5 * MB)).toBe(png)
  })

  it('keeps a small picture that fits as it is', async () => {
    const fake = decodesAs(1200, 800, { 'image/webp': 100 })
    const png = file('small.png', 'image/png', 200 * 1024)
    expect(await shrink(png, 5 * MB)).toBe(png)
    expect(fake.drawn).toEqual([])
    expect(fake.closed).toHaveBeenCalled()
  })

  it('draws a large screenshot again at 2560 px as WebP, under its own name', async () => {
    const fake = decodesAs(2880, 1800, { 'image/webp': 100_000 })
    const out = await shrink(file('timeline.png', 'image/png', 4 * MB), 5 * MB)
    expect(fake.drawn).toEqual([{ width: 2560, height: 1600 }])
    expect(out.type).toBe('image/webp')
    expect(out.name).toBe('timeline.webp')
    expect(out.size).toBe(100_000)
  })

  it('writes JPEG where the browser cannot write WebP', async () => {
    decodesAs(3000, 2000, { 'image/jpeg': 300_000 })
    const out = await shrink(file('shot.png', 'image/png', 3 * MB), 5 * MB)
    expect(out.type).toBe('image/jpeg')
    expect(out.name).toBe('shot.jpg')
  })

  it('lowers the quality until the picture fits, and stops there', async () => {
    const fake = decodesAs(2560, 1600, { 'image/webp': [8 * MB, 4 * MB, 1 * MB] })
    const out = await shrink(file('dense.png', 'image/png', 9 * MB), 5 * MB)
    expect(out.size).toBe(4 * MB)
    expect(fake.calls['image/webp']).toBe(2)
  })

  it('keeps the original when drawing it again makes it no smaller and it already fits', async () => {
    decodesAs(1600, 1000, { 'image/webp': 3 * MB })
    const png = file('flat.png', 'image/png', 2 * MB)
    expect(await shrink(png, 5 * MB)).toBe(png)
  })
})

describe('prepareShots', () => {
  it('refuses what is not a picture the front takes', async () => {
    decodesAs(100, 100, { 'image/webp': 10 })
    const { ok, refused } = await prepareShots([file('notes.txt', 'text/plain'), file('logo.svg', 'image/svg+xml')], 5, RULES)
    expect(ok).toEqual([])
    expect(refused).toEqual([{ name: 'notes.txt', reason: 'type' }, { name: 'logo.svg', reason: 'type' }])
  })

  it('takes no more than the ticket has room for', async () => {
    decodesAs(100, 100, { 'image/webp': 10 })
    const { ok, refused } = await prepareShots([file('a.png', 'image/png'), file('b.png', 'image/png'), file('c.png', 'image/png')], 2, RULES)
    expect(ok.map((f) => f.name)).toEqual(['a.png', 'b.png'])
    expect(refused).toEqual([{ name: 'c.png', reason: 'count' }])
  })

  it('refuses a picture still too large once made smaller, with its size', async () => {
    decodesAs(2560, 1600, { 'image/webp': 6 * MB, 'image/jpeg': 6 * MB })
    const { ok, refused } = await prepareShots([file('noise.png', 'image/png', 9 * MB)], 5, RULES)
    expect(ok).toEqual([])
    expect(refused).toEqual([{ name: 'noise.png', reason: 'size', size: 6 * MB }])
  })

  it('names a pasted picture by its type, and keeps .jpeg as it is', async () => {
    decodesAs(100, 100, { 'image/webp': 10 })
    const { ok } = await prepareShots([file('', 'image/png'), file('image', 'image/png'), file('photo.jpeg', 'image/jpeg')], 5, RULES)
    expect(ok.map((f) => f.name)).toEqual(['screenshot.png', 'image.png', 'photo.jpeg'])
    expect(ok.map((f) => f.type)).toEqual(['image/png', 'image/png', 'image/jpeg'])
  })
})

describe('pastedFiles', () => {
  it('takes the pictures of a paste and nothing else', () => {
    const png = file('a.png', 'image/png')
    const event = { clipboardData: { files: [png, file('b.txt', 'text/plain')] } } as unknown as ClipboardEvent
    expect(pastedFiles(event)).toEqual([png])
    expect(pastedFiles({ clipboardData: null } as unknown as ClipboardEvent)).toEqual([])
  })
})

describe('putWithProgress', () => {
  /** An XMLHttpRequest that answers `status`, or fails on the network, after two progress events. */
  function fakeXhr(status: number | 'error') {
    const sent: { method?: string; url?: string; headers: Record<string, string>; body?: unknown } = { headers: {} }
    class FakeXhr {
      status = 0
      upload: { onprogress: ((e: { lengthComputable: boolean; loaded: number; total: number }) => void) | null } = { onprogress: null }
      onload: (() => void) | null = null
      onerror: (() => void) | null = null
      onabort: (() => void) | null = null
      open(method: string, url: string) { sent.method = method; sent.url = url }
      setRequestHeader(name: string, value: string) { sent.headers[name] = value }
      send(body: unknown) {
        sent.body = body
        this.upload.onprogress?.({ lengthComputable: true, loaded: 25, total: 100 })
        this.upload.onprogress?.({ lengthComputable: false, loaded: 0, total: 0 })
        if (status === 'error') { this.onerror?.(); return }
        this.status = status
        this.onload?.()
      }
    }
    vi.stubGlobal('XMLHttpRequest', FakeXhr)
    return sent
  }

  it('sends the body with exactly the headers given and reports how far it is', async () => {
    const sent = fakeXhr(200)
    const progress = vi.fn()
    const body = new Blob(['x'], { type: 'image/png' })
    const headers = { 'Content-Type': 'image/png', 'x-goog-content-length-range': '0,5242880' }
    await putWithProgress('https://bucket.example/pending/1', 'PUT', headers, body, progress)
    expect(sent).toEqual({ method: 'PUT', url: 'https://bucket.example/pending/1', headers, body })
    expect(progress.mock.calls).toEqual([[0.25], [1]])
  })

  it('takes PUT when no method is given', async () => {
    const sent = fakeXhr(201)
    await putWithProgress('https://bucket.example/x', '', {}, new Blob([]), () => {})
    expect(sent.method).toBe('PUT')
  })

  it('fails when the bucket refuses the file or the network drops', async () => {
    fakeXhr(403)
    await expect(putWithProgress('u', 'PUT', {}, new Blob([]), () => {})).rejects.toThrow('Upload refused (403)')
    fakeXhr('error')
    await expect(putWithProgress('u', 'PUT', {}, new Blob([]), () => {})).rejects.toThrow('Upload failed')
  })
})
