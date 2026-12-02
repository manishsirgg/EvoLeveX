import type { MetadataRoute } from 'next'

// Only stable public hubs. Detail routes require separately verified publication eligibility.
export default function sitemap(): MetadataRoute.Sitemap {
  return ['/', '/daily', '/tv', '/circle', '/vault', '/store'].map(path => ({
    url: new URL(path, 'https://evolevex.com').href,
  }))
}
