import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const source = readFileSync(new URL('../src/components/vault/vault-book-reader.tsx', import.meta.url), 'utf8')

test('book reader offers an explicit fullscreen and exit-fullscreen control', () => {
  assert.match(source, /requestFullscreen\(\)/)
  assert.match(source, /exitFullscreen\(\)/)
  assert.match(source, /isFullscreen \? 'Exit fullscreen' : 'Fullscreen'/)
  assert.match(source, /aria-pressed=\{isFullscreen\}/)
})

test('fullscreen state follows browser fullscreen changes and cleans up its listener', () => {
  assert.match(source, /addEventListener\('fullscreenchange'/)
  assert.match(source, /removeEventListener\('fullscreenchange'/)
  assert.match(source, /document\.fullscreenElement === readerRef\.current/)
})

test('reader remains usable at normal size and explains keyboard exit', () => {
  assert.match(source, /h-\[72vh\] min-h-\[480px\]/)
  assert.match(source, /Press Esc or select Exit fullscreen to return/)
  assert.match(source, /Open in new tab/)
})
