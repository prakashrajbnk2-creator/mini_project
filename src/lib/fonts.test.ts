/// <reference types="node" />
import { existsSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

// Read from disk: vitest hands back an empty string for a CSS file imported with ?raw.
const root = new URL('../../', import.meta.url)
const read = (p: string) => readFileSync(new URL(p, root), 'utf8')
const tokens = read('src/styles/tokens.css')
const css = read('src/index.css')

const FACES = ['devanagari', 'kannada'] as const
const WEIGHTS = [400, 600] as const

describe('Indic fonts', () => {
  it('appends both Noto faces to the sans and mono stacks, after Geist and before the system fallbacks', () => {
    for (const name of ['--font-sans', '--font-mono']) {
      const stack = tokens.match(new RegExp(`${name}:([^;]+);`))![1]!
      const at = (f: string) => stack.indexOf(f)
      expect(at("'Noto Sans Devanagari'")).toBeGreaterThan(0)
      expect(at("'Noto Sans Kannada'")).toBeGreaterThan(at("'Noto Sans Devanagari'"))
      expect(at('ui-')).toBeGreaterThan(at("'Noto Sans Kannada'"))
    }
  })

  it('imports only the script subsets, in the 400 and 600 weights the app already uses', () => {
    const noto = css.split('\n').filter((l) => l.startsWith('@import') && l.includes('noto-sans'))
    expect(noto.sort()).toEqual(
      FACES.flatMap((f) => WEIGHTS.map((w) => `@import '@fontsource/noto-sans-${f}/${f}-${w}.css';`)).sort(),
    )
  })

  it('serves the font files from node_modules, so nothing is fetched from a third party', () => {
    for (const f of FACES) {
      for (const w of WEIGHTS) {
        const dir = `node_modules/@fontsource/noto-sans-${f}`
        expect(existsSync(new URL(`${dir}/files/noto-sans-${f}-${f}-${w}-normal.woff2`, root))).toBe(true)
        const face = read(`${dir}/${f}-${w}.css`)
        expect(face).toContain('url(./files/')
        expect(face).not.toMatch(/https?:\/\//)
      }
    }
    expect(css).not.toMatch(/fonts\.googleapis|fonts\.gstatic/)
  })

  it('adds no dependency other than the two font packages', () => {
    const pkg = JSON.parse(read('package.json')) as { dependencies: Record<string, string> }
    const fonts = Object.keys(pkg.dependencies).filter((d) => d.startsWith('@fontsource/'))
    expect(fonts.sort()).toEqual([
      '@fontsource/geist-mono',
      '@fontsource/geist-sans',
      '@fontsource/noto-sans-devanagari',
      '@fontsource/noto-sans-kannada',
    ])
  })
})
