import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

async function context(request: Request) {
  let body: { productId?: unknown }
  try { body = await request.json() as { productId?: unknown } } catch {
    return { response: NextResponse.json({ error: 'Invalid request.' }, { status: 400 }) }
  }
  if (typeof body.productId !== 'string' || !/^[0-9a-f-]{36}$/i.test(body.productId)) {
    return { response: NextResponse.json({ error: 'A valid book is required.' }, { status: 400 }) }
  }
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { response: NextResponse.json({ error: 'Sign in required.' }, { status: 401 }) }
  const { data: book } = await supabase.from('evo_vault_products').select('id')
    .eq('id', body.productId).eq('kind', 'book').eq('is_active', true).maybeSingle()
  if (!book) return { response: NextResponse.json({ error: 'Book unavailable.' }, { status: 404 }) }
  return { supabase, user, productId: body.productId }
}
export async function POST(request: Request) {
  const c = await context(request); if ('response' in c) return c.response
  const { error } = await c.supabase.from('evo_vault_book_bookmarks').upsert(
    { user_id: c.user.id, vault_product_id: c.productId }, { onConflict: 'user_id,vault_product_id', ignoreDuplicates: true })
  return error ? NextResponse.json({ error: 'Could not save book.' }, { status: 500 }) : NextResponse.json({ saved: true })
}
export async function DELETE(request: Request) {
  const c = await context(request); if ('response' in c) return c.response
  const { error } = await c.supabase.from('evo_vault_book_bookmarks').delete()
    .eq('user_id', c.user.id).eq('vault_product_id', c.productId)
  return error ? NextResponse.json({ error: 'Could not remove book.' }, { status: 500 }) : NextResponse.json({ saved: false })
}
