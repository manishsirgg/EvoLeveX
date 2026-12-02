import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { localPublicationTimeToIso, isExplicitPublicationTime } from '../src/lib/editorial-publication-time.ts'

test('publication timestamp validation rejects ambiguous and invalid values', () => {
  assert.equal(isExplicitPublicationTime('2027-01-01T12:00:00.000Z'), true)
  for (const value of ['', '2027-01-01T12:00', '2027-02-30T12:00:00.000Z', 'invalid']) {
    assert.equal(isExplicitPublicationTime(value), false)
  }
  assert.equal(localPublicationTimeToIso('2027-02-30T12:00'), '')
})
test('browser wall-clock conversion is timezone dependent', () => {
  const moduleUrl = new URL('../src/lib/editorial-publication-time.ts', import.meta.url).href
  for (const [TZ, expected] of [['Asia/Kolkata','2027-01-01T06:30:00.000Z'], ['America/New_York','2027-01-01T17:00:00.000Z'], ['UTC','2027-01-01T12:00:00.000Z']]) {
    const result = execFileSync(process.execPath, ['--experimental-strip-types','--input-type=module','-e', `import { localPublicationTimeToIso as convert } from ${JSON.stringify(moduleUrl)}; console.log(convert('2027-01-01T12:00'))`], {env:{...process.env,TZ},encoding:'utf8'})
    assert.equal(result.trim(), expected)
  }
})
test('new video editor defaults to hidden and sends explicit timestamp', () => {
  const editor = readFileSync(new URL('../src/app/admin/tv/video-editor.tsx', import.meta.url),'utf8')
  assert.match(editor,/defaultChecked=\{video\?\.active \?\? false\}/)
  assert.match(editor,/type="hidden" name="published_at" value=\{publicationIso\}/)
  const actions = readFileSync(new URL('../src/app/admin/tv/actions.ts', import.meta.url),'utf8')
  assert.ok(actions.includes('!isExplicitPublicationTime(publishedAt)'))
  assert.ok(actions.includes("revalidatePath('/tv/series/[slug]', 'page')"))
})
