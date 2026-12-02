import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
const read = path => readFileSync(new URL('../src/app/' + path, import.meta.url), 'utf8')

test('public sitemap excludes private and draft surfaces', () => {
  const sitemap = readFileSync(new URL('../src/lib/editorial-sitemap.ts', import.meta.url), 'utf8')
  for (const route of ['/', '/daily', '/tv', '/circle', '/vault', '/store']) assert.ok(sitemap.includes("'" + route + "'"))
  for (const route of ['/admin', '/account', '/auth', '/api', '/dev', '/circle/new', '/store/cart', '/store/checkout', '/privacy-policy']) assert.ok(!sitemap.includes("'" + route + "'"))
})
test('robots references canonical sitemap and excludes sensitive surfaces', () => {
  const robots = read('robots.ts')
  assert.ok(robots.includes('https://www.evolevex.com/sitemap.xml'))
  for (const route of ['/admin', '/account', '/auth', '/api', '/dev']) assert.ok(robots.includes("'" + route + "'"))
})
test('metadata resolves relative canonical URLs against production origin', () => {
  assert.ok(read('layout.tsx').includes("metadataBase: new URL('https://www.evolevex.com')"))
  assert.ok(read('(site)/page.tsx').includes("canonical: '/'"))
  assert.ok(read('(site)/daily/page.tsx').includes("canonical: '/daily'"))
})
