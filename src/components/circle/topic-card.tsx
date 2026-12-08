import Link from 'next/link'
import { HomeIcon } from '@/components/site/home-icon'

import type { CircleTopic } from '@/lib/circle'

export function CircleTopicCard({ topic, index }: { topic: CircleTopic; index: number }) {
  return (
    <Link className="circle-topic-card" href={`/circle/topic/${encodeURIComponent(topic.slug)}`}>
      <div className="circle-topic-card-top"><span className="circle-topic-icon" aria-hidden="true">{topic.icon || <HomeIcon name="circle" />}</span><span className="circle-topic-number">{String(index + 1).padStart(2, '0')}</span></div>
      <h3>{topic.name}</h3>
      {topic.description ? <p>{topic.description}</p> : null}
      <strong>Explore topic <span aria-hidden="true">→</span></strong>
    </Link>
  )
}
