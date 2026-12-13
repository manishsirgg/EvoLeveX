import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'

import { getCrossEditorialDiscovery } from '@/lib/editorial-cross-discovery'
import { EditorialCrossSection } from '@/components/site/editorial-cross-section'
import { EditorialFormattedText } from '@/components/site/editorial-formatted-text'
import { EditorialDiscoverySidebar } from '@/components/site/editorial-discovery-sidebar'
import { RelatedVideos } from '@/components/tv/related-videos'
import { VideoBookmark } from '@/components/tv/video-bookmark'
import { VideoLike } from '@/components/tv/video-like'
import { VideoPlayer } from '@/components/tv/video-player'
import { VideoShare } from '@/components/tv/video-share'
import { VideoViewCount } from '@/components/tv/video-view-count'
import { formatDuration } from '@/components/tv/video-card'
import { getPublicTvVideo, getRelatedTvVideos, getTvDetailDiscovery } from '@/lib/tv'
import { createClient } from '@/lib/supabase/server'

type TvVideoPageProps = { params: Promise<{ slug: string }> }

const genericDescription = 'Watch Evo TV for practical ideas on performance, strategy, relationships, discipline and purposeful living.'

function canonicalUrl(slug: string) {
  return `https://www.evolevex.com/tv/${encodeURIComponent(slug)}`
}

export async function generateMetadata({ params }: TvVideoPageProps): Promise<Metadata> {
  const video = await getPublicTvVideo((await params).slug)
  if (!video) return { robots: { index: false, follow: false } }

  const title = video.seoTitle?.trim() || video.title
  const description = video.seoDescription?.trim() || video.description?.trim() || genericDescription
  const canonical = canonicalUrl(video.slug)
  const image = video.thumbnailUrl
  return {
    title,
    description,
    alternates: { canonical },
    openGraph: { type: 'website', title, description, url: canonical, images: [{ url: image, alt: video.title }] },
    twitter: { card: 'summary_large_image', title, description, images: [image] },
  }
}

export default async function TvVideoPage({ params }: TvVideoPageProps) {
  const video = await getPublicTvVideo((await params).slug)
  if (!video) notFound()

  const supabase = await createClient()
  const [{ data: { user } }, likeCountResult, viewCountResult, relatedVideos, discovery, cross] = await Promise.all([
    supabase.auth.getUser(),
    supabase.rpc('get_evo_tv_video_like_count', { video_uuid: video.id }),
    supabase.rpc('get_evo_tv_video_view_count', { video_uuid: video.id }),
    getRelatedTvVideos(video),
    getTvDetailDiscovery(video.id),
    getCrossEditorialDiscovery('daily',video.category?.id??null),
  ])
  const rawLikeCount = Number(likeCountResult.data ?? 0)
  const likeCount = likeCountResult.error || !Number.isSafeInteger(rawLikeCount) || rawLikeCount < 0 ? 0 : rawLikeCount
  const rawViewCount = Number(viewCountResult.data ?? 0)
  const viewCount = viewCountResult.error || !Number.isSafeInteger(rawViewCount) || rawViewCount < 0 ? 0 : rawViewCount
  const [bookmarkResult, likeResult] = user
    ? await Promise.all([
      supabase.from('evo_tv_video_bookmarks').select('video_id').eq('user_id', user.id).eq('video_id', video.id).maybeSingle(),
      supabase.from('evo_tv_video_likes').select('video_id').eq('user_id', user.id).eq('video_id', video.id).maybeSingle(),
    ])
    : [null, null]
  const duration = formatDuration(video.durationSeconds)
  const description = video.description?.trim()
  const canonical = canonicalUrl(video.slug)

  return <main className="tv-page tv-detail-page editorial-detail-layout experience-detail">
    <article className="tv-detail">
      <Link className="tv-back-link" href="/tv">← Back to Evo TV</Link>
      <header className="tv-detail-header">
        <div className="tv-detail-labels">
          <span>Evo TV</span>
          {video.category && <Link href={`/tv?category=${encodeURIComponent(video.category.slug)}`}>{video.category.name}</Link>}
        </div>
        <h1>{video.title}</h1>
        {(video.publishedAt || duration || video.series) && <div className="tv-detail-meta">
          {video.publishedAt && <time dateTime={video.publishedAt}>{new Intl.DateTimeFormat('en', { dateStyle: 'long' }).format(new Date(video.publishedAt))}</time>}
          {duration && <span>{duration}</span>}
          {video.series && <Link href={`/tv/series/${encodeURIComponent(video.series.slug)}`}>Series: {video.series.title}</Link>}
        </div>}
      </header>

      <VideoPlayer youtubeVideoId={video.youtubeVideoId} title={video.title} slug={video.slug} />

      <div className="tv-detail-body">
        <div className="tv-action-row">
          <VideoViewCount slug={video.slug} initialCount={viewCount} />
          <VideoLike
            videoId={video.id}
            videoPath={`/tv/${encodeURIComponent(video.slug)}`}
            authenticated={Boolean(user)}
            initiallyLiked={Boolean(likeResult?.data)}
            initialLikeCount={likeCount}
          />
          <VideoBookmark
            videoId={video.id}
            videoPath={`/tv/${encodeURIComponent(video.slug)}`}
            authenticated={Boolean(user)}
            initiallySaved={Boolean(bookmarkResult?.data)}
          />
          <VideoShare title={video.title} description={video.description} url={canonical} />
        </div>
        {description && <section className="tv-description" aria-labelledby="tv-description-heading"><h2 id="tv-description-heading">About this video</h2><EditorialFormattedText text={description}/></section>}
      </div>
      <RelatedVideos videos={relatedVideos} />
      <EditorialCrossSection target="daily" entries={cross.related} categorySlug={video.category?.slug} hasError={cross.hasError}/>
    </article>
    <EditorialDiscoverySidebar module="tv" {...discovery} suggested={cross.suggested} suggestedError={cross.hasError} latest={discovery.latest.map(item=>({...item,duration:formatDuration(item.durationSeconds)}))} currentCategory={video.category?.slug}/>
  </main>
}
