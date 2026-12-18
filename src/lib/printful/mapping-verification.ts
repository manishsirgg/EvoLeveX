type Detail = {
  id: number
  variants: { syncId: number; catalogId: number | null; sku: string | null; synced: boolean }[]
}
export type MappingEvidence = { sync_variant_id: string; catalog_variant_id: string; sku: string }

export function buildMappingEvidence(detail: Detail, expectedId: number): MappingEvidence[] | null {
  if (!Number.isSafeInteger(expectedId) || expectedId <= 0 || detail.id !== expectedId ||
      !detail.variants.length || detail.variants.length > 100) return null
  const ids = new Set<number>()
  const skus = new Set<string>()
  const evidence: MappingEvidence[] = []
  for (const variant of detail.variants) {
    const { syncId, catalogId, sku } = variant
    // The existing detail parser caps SKU text at 64 characters. Reject that boundary
    // so a truncated upstream SKU can never be recorded as matching evidence.
    if (!variant.synced || !Number.isSafeInteger(syncId) || syncId <= 0 ||
        catalogId === null || !Number.isSafeInteger(catalogId) || catalogId <= 0 ||
        !sku || sku.length >= 64 || ids.has(syncId)) return null
    const normalized = sku.trim().toUpperCase()
    if (!/^[A-Z0-9][A-Z0-9._/-]{0,62}$/.test(normalized) || skus.has(normalized)) return null
    ids.add(syncId)
    skus.add(normalized)
    evidence.push({ sync_variant_id: String(syncId), catalog_variant_id: String(catalogId), sku: normalized })
  }
  return evidence
}
