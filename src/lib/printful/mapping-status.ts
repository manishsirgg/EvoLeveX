import 'server-only'
import { createServiceRoleClient } from '@/lib/supabase/service-role'

export type MappingStatus = {
  product_id: string; name: string; publication_status: string; is_active: boolean
  sync_product_id: string; sync_state: string; last_synced_at: string | null
  mapped: number; synced: number; total: number
}
export async function getMappingStatus(actor: string): Promise<MappingStatus[] | null> {
  try {
    const { data, error } = await createServiceRoleClient().rpc('get_server_printful_mapping_status', { p_actor: actor })
    return !error && Array.isArray(data) ? data as MappingStatus[] : null
  } catch {
    return null
  }
}
