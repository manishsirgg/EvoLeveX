'use server'

import { requireAdmin } from '@/lib/admin-auth'
import { SUPPORTED_CURRENCIES, type SupportedCurrency } from '@/lib/currency'
import { convertMoney } from '@/lib/fx/money'

export async function previewUsdMasterPrice(amount: string): Promise<{currency: SupportedCurrency; amount: string | null}[]> {
  await requireAdmin()
  if (typeof amount !== 'string' || !/^\d{1,12}(?:\.\d{1,2})?$/.test(amount)) return []
  return Promise.all(SUPPORTED_CURRENCIES.filter(c => c.code !== 'USD').map(async ({code}) => {
    try {
      const result = await convertMoney({amount, baseCurrency: 'USD', targetCurrency: code})
      return {currency: code, amount: Number(result.amount) > 0 || Number(amount) === 0 ? result.amount : null}
    } catch { return {currency: code, amount: null} }
  }))
}
