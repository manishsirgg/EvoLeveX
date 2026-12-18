import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const read = path => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')
const route = read('src/app/api/vault/books/read/route.ts')
const reader = read('src/components/vault/vault-book-reader.tsx')
const library = read('src/app/account/library/page.tsx')
const access = read('src/lib/vault-access.ts')
const download = read('src/app/api/vault/books/download/route.ts')

test('library remains authenticated and offers both in-app reading and download', () => {
  assert.match(library, /auth\.getUser\(\)/)
  assert.match(library, /redirect\('\/auth\/login'\)/)
  assert.match(library, /VaultBookReader/)
  assert.match(library, /VaultBookDownload/)
  assert.match(library, /read online or download securely/)
})

test('reader accepts only one validated asset or legacy product identifier', () => {
  assert.match(route, /Object\.keys\(body\)\.length !== 1/)
  assert.match(route, /UUID\.test\(body\.assetId\)/)
  assert.match(route, /UUID\.test\(body\.productId\)/)
  assert.match(route, /isSameOrigin\(request\)/)
})

test('reader verifies the signed-in user and exact active Vault entitlement before signing', () => {
  const auth = route.indexOf('auth.getUser()')
  const resolve = route.indexOf('getDeliverableVaultAsset(')
  const sign = route.indexOf('.createSignedUrl(')
  assert.ok(auth >= 0 && auth < resolve && resolve < sign)
  assert.match(route, /getDeliverableLegacyVaultBook/)
  assert.match(access, /\.eq\('source', 'evo_vault'\)/)
  assert.match(access, /\.eq\('status', 'active'\)/)
  assert.match(access, /\.is\('revoked_at', null\)/)
  assert.match(access, /expires_at\.is\.null,expires_at\.gt\./)
})

test('reader uses a private short-lived inline PDF URL without forcing download disposition', () => {
  assert.match(route, /VAULT_BOOK_PDF_BUCKET/)
  assert.match(route, /READER_URL_TTL_SECONDS = 60 \* 60/)
  assert.match(route, /createSignedUrl\(delivery\.filePath, READER_URL_TTL_SECONDS\)/)
  assert.doesNotMatch(route, /download:/)
  assert.match(route, /Cache-Control', 'private, no-store'/)
})

test('reader issuance is audited separately and fails closed when audit logging fails', () => {
  assert.match(route, /metadata: \{ event: 'reader_url_issued' \}/)
  assert.match(route, /if \(audit\.error\)[\s\S]*return json\(\{ error: 'Book reader unavailable' \}, 503\)/)
  assert.match(route, /digital_access_id: delivery\.accessId/)
  assert.match(route, /asset_id: delivery\.assetId/)
})

test('client reader never receives private storage paths or authorization claims', () => {
  assert.match(reader, /fetch\('\/api\/vault\/books\/read'/)
  assert.match(reader, /JSON\.stringify\(assetId \? \{ assetId \} : \{ productId: legacyProductId \}\)/)
  assert.match(reader, /<iframe/)
  assert.match(reader, /title=\{\`PDF reader:/)
  assert.doesNotMatch(reader, /filePath|file_path|evo-private|service.role|userId|accessId/)
})

test('existing secure download flow is preserved alongside reader', () => {
  assert.match(library, /VaultBookDownload/)
  assert.match(download, /getDeliverableVaultAsset/)
  assert.match(download, /getDeliverableLegacyVaultBook/)
  assert.match(download, /download: downloadFilename/)
  assert.match(download, /metadata: \{ event: 'signed_url_issued' \}/)
})
