'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { requireAdmin } from '@/lib/admin-auth'
import { createClient } from '@/lib/supabase/server'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
const targetPath = (type: string, slug: string) => type === 'vault' ? `/vault/${encodeURIComponent(slug)}` : `/store/${encodeURIComponent(slug)}`

export async function submitProductReview(formData: FormData) {
  const type = String(formData.get('product_type') ?? '')
  const productId = String(formData.get('product_id') ?? '')
  const slug = String(formData.get('product_slug') ?? '')
  const rating = Number(formData.get('rating'))
  const title = String(formData.get('title') ?? '').trim()
  const body = String(formData.get('body') ?? '').trim()
  const path = targetPath(type, slug)
  if (!['vault', 'store'].includes(type) || !UUID.test(productId) || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) redirect('/')
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect(`/auth/login?next=${encodeURIComponent(path + '#reviews')}`)
  if (!Number.isInteger(rating) || rating < 1 || rating > 5 || title.length < 3 || title.length > 120 || body.length < 10 || body.length > 3000 || body.trim().split(/\\s+/).filter(Boolean).length > 100) {
    redirect(`${path}?review=invalid#reviews`)
  }
  const { error } = await supabase.from('evo_product_reviews').insert({
    product_type: type, product_id: productId, user_id: user.id, rating, title, body, status: 'pending',
  })
  if (error) redirect(`${path}?review=${error.code === '23505' ? 'duplicate' : 'failed'}#reviews`)
  revalidatePath(path)
  redirect(`${path}?review=submitted#reviews`)
}

export async function moderateProductReview(formData: FormData) {
  const admin = await requireAdmin()
  const id = String(formData.get('review_id') ?? '')
  const status = String(formData.get('status') ?? '')
  if (!UUID.test(id) || !['approved', 'rejected'].includes(status)) redirect('/admin/reviews?error=invalid')
  const supabase = await createClient()
  const { data, error } = await supabase.from('evo_product_reviews')
    .update({ status, reviewed_by: admin.id, reviewed_at: new Date().toISOString() })
    .eq('id', id).eq('status', 'pending')
    .select('id,product_type,product_id').maybeSingle()
  if (error || !data) redirect('/admin/reviews?error=update')
  const table = data.product_type === 'vault' ? 'evo_vault_products' : 'evo_store_products'
  const slugResult = await supabase.from(table).select('slug').eq('id', data.product_id).maybeSingle()
  revalidatePath('/admin/reviews')
  if (slugResult.data?.slug) revalidatePath(targetPath(data.product_type, slugResult.data.slug))
  redirect('/admin/reviews?success=' + status)
}

export async function deletePublishedProductReview(formData: FormData) {
  await requireAdmin()
  const id = String(formData.get('review_id') ?? '')
  if (!UUID.test(id)) redirect('/admin/reviews?error=invalid')
  const supabase = await createClient()
  const { data, error } = await supabase.from('evo_product_reviews')
    .delete()
    .eq('id', id)
    .eq('status', 'approved')
    .select('id,product_type,product_id')
    .maybeSingle()
  if (error || !data) redirect('/admin/reviews?error=delete')
  const table = data.product_type === 'vault' ? 'evo_vault_products' : 'evo_store_products'
  const slugResult = await supabase.from(table).select('slug').eq('id', data.product_id).maybeSingle()
  revalidatePath('/admin/reviews')
  if (slugResult.data?.slug) revalidatePath(targetPath(data.product_type, slugResult.data.slug))
  redirect('/admin/reviews?success=deleted')
}
