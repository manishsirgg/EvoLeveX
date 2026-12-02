import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
const read = path => readFileSync(new URL('../src/' + path, import.meta.url), 'utf8')

test('community mutations check origin before processing the request', () => {
  for (const route of ['discussion-likes', 'reply-likes', 'discussion-bookmarks', 'reports']) {
    const source = read('app/api/circle/' + route + '/route.ts')
    for (const method of route === 'reports' ? ['POST'] : ['POST', 'DELETE']) {
      assert.ok(source.includes('export async function ' + method + '(request: NextRequest) {\n  if (!isSameOrigin(request))'))
    }
  }
})
test('discussion publishing bounds collision slugs and opens the new discussion', () => {
  const source = read('app/(site)/circle/new/actions.ts')
  assert.ok(source.includes('baseSlug.slice(0, 109)'))
  assert.ok(source.includes('redirect(`/circle/discussion/${encodeURIComponent(slug)}?created=1`)'))
})
test('reply composer retains controlled text until successful submission', () => {
  const source = read('components/circle/reply-composer.tsx')
  assert.ok(source.includes("if (result.success) setBody('')"))
  assert.ok(source.includes('value={body} onChange='))
  assert.ok(source.includes('readOnly={pending}'))
})
test('moderation refreshes public and saved discussion surfaces', () => {
  const source = read('app/admin/circle/discussions/actions.ts')
  for (const path of ['/circle', '/circle/topic/[slug]', '/circle/discussion/[slug]', '/account/saved-discussions']) {
    assert.equal(source.split("revalidatePath('" + path + "'").length - 1, 2)
  }
})
