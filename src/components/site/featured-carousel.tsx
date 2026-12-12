'use client'
import {useState,type ReactNode} from 'react'
import Link from 'next/link'
import {ArticleImage} from '@/components/daily/article-image'

export type FeaturedSlide={id:string;title:string;label:string;copy:string|null;image:string;href:string;action:string}
export function FeaturedCarousel({intro,slides}:{intro:ReactNode;slides:FeaturedSlide[]}){
 const [index,setIndex]=useState(0)
 const count=slides.length+1
 const active=index<count?index:0
 const slide=active===0?null:slides[active-1]
 return <section className="experience-featured-carousel" aria-label="Featured EvoLeveX content" aria-roledescription="carousel">
 <div className="experience-slide" role="group" aria-roledescription="slide" aria-label={`${active+1} of ${count}`}>
 {slide?<div className="experience-feature-slide">
 <div className="experience-feature-image"><ArticleImage src={slide.image} alt=""/></div>
 <div className="experience-feature-copy"><p className="section-kicker">{slide.label}</p><h2>{slide.title}</h2>{slide.copy&&<p className="experience-feature-excerpt">{slide.copy}</p>}<Link href={slide.href} className="button button-primary">{slide.action} →</Link></div>
 </div>:intro}
 </div>
 {count>1&&<div className="experience-carousel-controls">
 <button type="button" aria-label="Previous featured item" onClick={()=>setIndex((active+count-1)%count)}>←</button>
 <span aria-live="polite" className="experience-carousel-count">{String(active+1).padStart(2,'0')} / {String(count).padStart(2,'0')}</span>
 <button type="button" aria-label="Next featured item" onClick={()=>setIndex((active+1)%count)}>→</button>
 </div>}
 </section>
}
