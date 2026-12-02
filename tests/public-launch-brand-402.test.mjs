import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
const read = path => readFileSync(new URL('../src/' + path, import.meta.url), 'utf8')

test('approved typography is wired into the root and CSS', () => {
  const root = read('app/layout.tsx')
  const css = read('app/globals.css')
  for (const font of ['Inter', 'Montserrat']) assert.ok(root.includes(font + '({'))
  assert.ok(css.includes('font-family: var(--font-inter), Arial'))
  assert.ok(css.includes('font-family: var(--font-montserrat), var(--font-inter)'))
  assert.ok(css.includes('--accent: #e1b94f'))
})
test('homepage presents the eight current disciplines', () => {
  const home = read('app/(site)/page.tsx')
  const disciplines = home.match(/const disciplines = \[([\s\S]*?)\]/)?.[1] ?? ''
  assert.equal((disciplines.match(/'[^']+'/g) ?? []).length, 8)
  for (const name of ['Psychology & Mindset','Dating & Relationships','Discipline & Focus','Body & Performance','Style & Grooming','Social Dynamics','Wealth & Finance','Life Strategy']) assert.ok(disciplines.includes("'" + name + "'"))
})
test('mobile navigation supports keyboard dismissal and scrollable panel', () => {
  assert.ok(read('components/site/mobile-navigation.tsx').includes('triggerRef.current?.focus()'))
  assert.ok(read('app/globals.css').includes('overflow-y: auto; overscroll-behavior: contain'))
})
test('global not-found page provides recovery navigation', () => {
  const page = read('app/not-found.tsx')
  for (const path of ['/', '/daily', '/tv']) assert.ok(page.includes('href="' + path + '"'))
})
