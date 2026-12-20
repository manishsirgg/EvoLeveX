import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8')

test('new product media managers are outside the product details form', () => {
  const source = read('src/app/admin/vault/products/product-creation-wizard.tsx')
  const formEnd = source.indexOf('</form>')
  const mediaStart = source.indexOf('{step === 2 ? <section')
  assert.notEqual(formEnd, -1)
  assert.notEqual(mediaStart, -1)
  assert.ok(mediaStart > formEnd, 'PDF/gallery managers must not be nested in the product form')
  assert.match(source, /router\.push\("\/admin\/vault\/products\/" \+ savedId \+ "\/edit\?step=files"\)/)
})

test('edit product screen uses the same four-step workflow and restores media step', () => {
  const editor = read('src/app/admin/vault/products/product-editor.tsx')
  const page = read('src/app/admin/vault/products/[id]/edit/page.tsx')
  for (const step of ['Basics', 'Pricing & details', 'Files & images', 'SEO & publish']) assert.ok(editor.includes(step))
  assert.match(editor, /step === 2 \\? <section/)
  assert.match(page, /initialStep=\{query\.step === 'files' \? 2 : 0\}/)
})

test('successful PDF and gallery uploads refresh server-loaded asset lists', () => {
  const pdf = read('src/app/admin/vault/products/book-pdf-manager.tsx')
  const gallery = read('src/app/admin/vault/products/product-gallery-manager.tsx')
  assert.match(pdf, /router\.refresh\(\)/)
  assert.match(gallery, /router\.refresh\(\)/)
})
