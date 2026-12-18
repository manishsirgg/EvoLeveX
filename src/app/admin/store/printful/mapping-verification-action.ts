'use server'
import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { requireAdmin } from '@/lib/admin-auth'
import { createServiceRoleClient } from '@/lib/supabase/service-role'
import { verifyPrintfulStoreIdentity } from '@/lib/printful/store-identity'
import { getPrintfulProductDetail } from '@/lib/printful/product-detail'
import { buildMappingEvidence } from '@/lib/printful/mapping-verification'
import { getMappingStatus } from '@/lib/printful/mapping-status'

async function verify(actor: string, productId: string): Promise<string> {
  const rows = await getMappingStatus(actor)
  const row = rows?.find(item => item.product_id === productId)
  if (!row || row.publication_status !== 'draft' || row.is_active || row.sync_state === 'disabled') return 'unavailable'
  const id = Number(row.sync_product_id)
  if (!await verifyPrintfulStoreIdentity()) return 'identity'
  const detail = await getPrintfulProductDetail(id)
  if (detail.error) return 'provider'
  const evidence = buildMappingEvidence(detail, id)
  if (!evidence) return 'mismatch'
  try {
    const { data, error } = await createServiceRoleClient().rpc('verify_server_printful_mapping', {
      p_actor: actor, p_product_id: row.product_id, p_sync_product_id: row.sync_product_id, p_evidence: evidence,
    })
    return !error && data?.verified === true ? 'verified' : 'mismatch'
  } catch {
    return 'unavailable'
  }
}

export async function verifyPrintfulMapping(productId: string) {
  const user = await requireAdmin()
  const result = await verify(user.id, productId)
  revalidatePath('/admin/store/printful')
  redirect('/admin/store/printful?mapping=' + result + '#mapping-verification')
}
