const origin = 'https://www.evolevex.com'
export const publicHubs = ['/', '/daily', '/tv', '/circle', '/vault', '/store', '/newsletter'] as const
export type EditorialRow = { slug: string; canonical_url?: string | null }
export type EditorialPrefix = '/daily' | '/tv' | '/tv/series' | '/circle/topic' | '/circle/discussion'

export function editorialSitemapEntries(prefix: EditorialPrefix, rows: EditorialRow[]) {
  return rows.flatMap(row => {
    if (typeof row.slug !== 'string' || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(row.slug)) return []
    const url = origin + prefix + '/' + encodeURIComponent(row.slug)
    // Daily permits editorial canonical overrides. Do not advertise a noncanonical URL.
    if (prefix === '/daily' && row.canonical_url) {
      try {
        const canonical = new URL(row.canonical_url)
        if (['http:', 'https:'].includes(canonical.protocol) && canonical.href !== url) return []
      } catch {
        // The article page falls back to its local canonical for invalid overrides.
      }
    }
    return [{ url }]
  })
}
