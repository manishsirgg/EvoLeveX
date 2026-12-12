import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {parseYoutubeDuration,parseYoutubeMetadata} from '../src/lib/youtube-video-metadata.ts'
test('ISO durations convert to seconds with strict bounds',()=>{
 for(const [raw,expected] of [['PT15M51S',951],['PT1H2M3S',3723],['PT35S',35],['P1DT1H',90000],['P0D',null],['PT',null],['invalid',null],['PT999999999999H',null]])assert.equal(parseYoutubeDuration(raw),expected)
})
test('metadata requires matching public embeddable video',()=>{
 const id='abcdefghijk',item={id,snippet:{publishedAt:'2026-12-12T12:00:00Z'},contentDetails:{duration:'PT2M'},status:{privacyStatus:'public',embeddable:true}}
 assert.equal(parseYoutubeMetadata(item,id)?.durationSeconds,120)
 assert.equal(parseYoutubeMetadata(item,id)?.publishedAt,'2026-12-12T12:00:00.000Z')
 assert.equal(parseYoutubeMetadata(item,'different'),null)
 assert.equal(parseYoutubeMetadata({...item,status:{privacyStatus:'private',embeddable:true}},id),null)
})
test('metadata action is authenticated and key stays server-side',()=>{
 const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8')
 const server=read('src/app/admin/tv/metadata-action.ts'),editor=read('src/app/admin/tv/video-editor.tsx')
 assert.ok(server.indexOf('await requireAdmin()')<server.indexOf('await fetch('))
 assert.ok(server.includes('process.env.YOUTUBE_DATA_API_KEY'))
 assert.doesNotMatch(editor,/YOUTUBE_DATA_API_KEY/)
 assert.ok(editor.includes('publicationTouched.current'))
 assert.ok(editor.includes('durationTouched.current'))
})
