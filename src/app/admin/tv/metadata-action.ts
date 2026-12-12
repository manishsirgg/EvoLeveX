'use server'
import {requireAdmin} from '@/lib/admin-auth'
import {extractYoutubeId} from '@/lib/admin-tv-validation'
import {parseYoutubeMetadata} from '@/lib/youtube-video-metadata'

export async function fetchYoutubeMetadata(raw:string){
 await requireAdmin()
 if(typeof raw!=='string'||raw.length>2048)return {error:'Enter a valid YouTube video URL.',metadata:null}
 const id=extractYoutubeId(raw)
 if(!id)return {error:'Enter a valid YouTube video URL.',metadata:null}
 const key=process.env.YOUTUBE_DATA_API_KEY
 if(!key)return {error:'YouTube metadata import is not configured. Enter details manually or configure the server API key.',metadata:null}
 try{
  const params=new URLSearchParams({part:'snippet,contentDetails,status',id,key,fields:'items(id,snippet(title,description,publishedAt),contentDetails(duration),status(privacyStatus,embeddable))'})
  const response=await fetch('https://www.googleapis.com/youtube/v3/videos?'+params.toString(),{cache:'no-store',signal:AbortSignal.timeout(8000)})
  if(!response.ok)return {error:'YouTube metadata is temporarily unavailable. Enter details manually or retry.',metadata:null}
  const body=await response.json()
  const metadata=parseYoutubeMetadata(body?.items?.[0],id)
  if(!metadata)return {error:'A completed public embeddable video with valid metadata is required. Enter details manually if appropriate.',metadata:null}
  return {error:null,metadata}
 }catch{return {error:'YouTube metadata could not be retrieved. Enter details manually or retry.',metadata:null}}
}
