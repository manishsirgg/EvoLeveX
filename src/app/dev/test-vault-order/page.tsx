import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { TestVaultOrderClient } from './test-vault-order-client'
import { getCurrencyPreference } from '@/lib/currency-preference'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = {
  robots: { index: false, follow: false },
}

export default async function TestVaultOrderPage() {
  // Never expose the diagnostic checkout UI in a deployed build.
  if (process.env.NODE_ENV !== 'development' || process.env.VERCEL) notFound()

  const selectedCurrency = await getCurrencyPreference()
  return <TestVaultOrderClient selectedCurrency={selectedCurrency} />
}
