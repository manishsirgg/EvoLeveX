import type { MetadataRoute } from 'next'
import { createClient } from '@supabase/supabase-js'
import { editorialSitemapEntries, publicHubs, type EditorialRow, type EditorialPrefix } from '@/lib/editorial-sitemap'

// Always evaluate scheduled visibility at request time, independent of member cookies.
export const dynamic = 'force-dynamic'

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const hubs = publicHubs.map(path => ({ url: new URL(path, 'https://www.evolevex.com').href }))
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  if (!url || !key) return hubs
  const supabase = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  })
  const now = new Date().toISOString()
  // Bounded, deterministic reads; no private session, service-role key or admin context.
  const sources = [
    { prefix: '/daily', query: supabase.from('evo_daily_articles').select('slug,canonical_url').eq('status', 'published').not('published_at', 'is', null).lte('published_at', now) },
    { prefix: '/tv', query: supabase.from('evo_tv_videos').select('slug').eq('active', true).or(`published_at.is.null,published_at.lte.${now}`) },
    { prefix: '/tv/series', query: supabase.from('evo_tv_series').select('slug').eq('is_active', true) },
    { prefix: '/circle/topic', query: supabase.from('evo_circle_topics').select('slug').eq('is_active', true) },
    { prefix: '/circle/discussion', query: supabase.from('evo_circle_discussions').select('slug').eq('status', 'published') },
  ] as const
  const results = await Promise.allSettled(sources.map(async ({ prefix, query }) => {
    const entries: MetadataRoute.Sitemap = []
    const pageSize = 200
    for (let offset = 0; offset < 10_000; offset += pageSize) {
      const { data, error } = await query.order('slug', { ascending: true }).range(offset, offset + pageSize - 1)
      if (error) throw new Error('Editorial sitemap source unavailable: ' + prefix)
      entries.push(...editorialSitemapEntries(prefix as EditorialPrefix, (data ?? []) as EditorialRow[]))
      if (!data || data.length < pageSize) break
    }
    return entries
  }))
  const entries = [...hubs, ...results.flatMap(result => result.status === 'fulfilled' ? result.value : [])]
  return [...new Map(entries.map(entry => [entry.url, entry])).values()]
}
