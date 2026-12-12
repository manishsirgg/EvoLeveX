import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { getCrossEditorialDiscovery } from '@/lib/editorial-cross-discovery'
import { EditorialCrossSection } from '@/components/site/editorial-cross-section'
import { formatDuration } from '@/components/tv/video-card'
import { EditorialDiscoverySidebar } from '@/components/site/editorial-discovery-sidebar'
import { MagazineArticle } from '@/components/daily/magazine-article'
import { getArticleBlocks, getBlockResources } from '@/lib/daily-block-data'
import { articleCanonicalUrl, getDailyArticle, getDailyDetailDiscovery, getRelatedDailyArticles, normalizeKeywords } from '@/lib/daily'
import { createClient } from '@/lib/supabase/server'

type ArticlePageProps = { params: Promise<{ slug: string }> }

export async function generateMetadata({ params }: ArticlePageProps): Promise<Metadata> {
  const article = await getDailyArticle((await params).slug)
  if (!article) return { robots: { index: false, follow: false } }

  const description = article.seo_description?.trim() || article.excerpt?.trim() || undefined
  const image = article.featured_image_url?.trim()
  const canonical = articleCanonicalUrl(article.slug, article.canonical_url)
  const title = article.seo_title?.trim() || article.title

  return {
    title,
    description,
    keywords: normalizeKeywords(article.seo_keywords),
    alternates: { canonical },
    openGraph: {
      type: 'article',
      title,
      description,
      url: canonical,
      publishedTime: article.published_at ?? undefined,
      authors: article.author ? [article.author.display_name || article.author.username].filter(Boolean) as string[] : undefined,
      images: image ? [{ url: image, alt: article.title }] : undefined,
    },
    twitter: {
      card: image ? 'summary_large_image' : 'summary',
      title,
      description,
      images: image ? [image] : undefined,
    },
  }
}

export default async function ArticlePage({ params }: ArticlePageProps) {
  const article = await getDailyArticle((await params).slug)
  if (!article) notFound()

  const supabase = await createClient()
  const [{ blocks }, viewCountResult, likeCountResult, userResult, relatedArticles, discovery, cross] = await Promise.all([
    getArticleBlocks(article.id),
    supabase.rpc('get_evo_daily_article_view_count', { article_uuid: article.id }),
    supabase.rpc('get_evo_daily_article_like_count', { article_uuid: article.id }),
    supabase.auth.getUser(),
    getRelatedDailyArticles(article),
    getDailyDetailDiscovery(article.id),
    getCrossEditorialDiscovery('tv',article.category_id),
  ])
  const rawViewCount = Number(viewCountResult.data ?? 0)
  const viewCount = viewCountResult.error || !Number.isSafeInteger(rawViewCount) || rawViewCount < 0 ? 0 : rawViewCount
  const rawLikeCount = Number(likeCountResult.data ?? 0)
  const likeCount = likeCountResult.error || !Number.isSafeInteger(rawLikeCount) || rawLikeCount < 0 ? 0 : rawLikeCount

  const user = userResult.data.user
  const [bookmarkResult, likeResult] = user
    ? await Promise.all([
      supabase.from('evo_daily_bookmarks').select('article_id').eq('user_id', user.id).eq('article_id', article.id).maybeSingle(),
      supabase.from('evo_daily_likes').select('article_id').eq('user_id', user.id).eq('article_id', article.id).maybeSingle(),
    ])
    : [null, null]

  return <MagazineArticle article={article} blocks={blocks} resources={await getBlockResources(blocks)} viewCount={viewCount} like={{ authenticated: Boolean(user), liked: Boolean(likeResult?.data), count: likeCount }} bookmark={{ authenticated: Boolean(user), saved: Boolean(bookmarkResult?.data) }} shareUrl={articleCanonicalUrl(article.slug, article.canonical_url)} relatedArticles={relatedArticles} crossContent={<EditorialCrossSection target="tv" entries={cross.related} categorySlug={article.category?.slug} hasError={cross.hasError}/>} sidebar={<EditorialDiscoverySidebar module="daily" {...discovery} suggested={cross.suggested.map(item=>({...item,duration:formatDuration(item.durationSeconds??null)}))} suggestedError={cross.hasError} currentCategory={article.category?.slug}/>} />
}
