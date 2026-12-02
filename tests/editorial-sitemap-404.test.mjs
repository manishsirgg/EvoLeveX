import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { editorialSitemapEntries, publicHubs } from '../src/lib/editorial-sitemap.ts'

test('editorial entries use canonical safe URLs and reject foreign or alternate canonicals', () => {
  assert.deepEqual(editorialSitemapEntries('/daily', [
    { slug: 'first-article' },
    { slug: 'second', canonical_url: 'https://www.evolevex.com/daily/second' },
    { slug: 'third', canonical_url: 'https://example.com/third' },
    { slug: 'fourth', canonical_url: 'https://www.evolevex.com/daily/other' },
    { slug: '../admin' },
    { slug: 'fallback', canonical_url: 'invalid' },
  ]), [
    { url: 'https://www.evolevex.com/daily/first-article' },
    { url: 'https://www.evolevex.com/daily/second' },
    { url: 'https://www.evolevex.com/daily/fallback' },
  ])
  assert.deepEqual(editorialSitemapEntries('/tv/series', [{slug:'series-one'}]), [{url:'https://www.evolevex.com/tv/series/series-one'}])
  assert.equal(publicHubs.length, 6)
})
test('sitemap reads anonymously and applies existing editorial visibility predicates', () => {
  const source = readFileSync(new URL('../src/app/sitemap.ts', import.meta.url), 'utf8')
  for (const required of [
    "dynamic = 'force-dynamic'",
    'persistSession: false',
    ".eq('status', 'published').not('published_at', 'is', null).lte('published_at', now)",
    "published_at.is.null,published_at.lte.",
    ".from('evo_tv_series').select('slug').eq('is_active', true)",
    ".from('evo_circle_topics').select('slug').eq('is_active', true)",
    ".from('evo_circle_discussions').select('slug').eq('status', 'published')",
    'Promise.allSettled',
  ]) assert.ok(source.includes(required), required)
  assert.ok(!source.includes('SUPABASE_SERVICE_ROLE'))
  assert.ok(!source.includes('evo_store_products'))
  assert.ok(!source.includes('evo_vault_products'))
})
