import type { MetadataRoute } from 'next'

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: ['/admin', '/account', '/auth', '/api', '/dev', '/circle/new', '/store/cart', '/store/checkout'],
    },
    sitemap: 'https://www.evolevex.com/sitemap.xml',
  }
}
