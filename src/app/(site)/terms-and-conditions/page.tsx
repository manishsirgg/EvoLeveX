import { DraftTrustPage, draftPolicyMetadata } from '@/components/site/draft-trust-page'

export const dynamic = 'force-dynamic'
export const metadata = draftPolicyMetadata('terms-and-conditions')

export default function Page() {
  return <DraftTrustPage slug="terms-and-conditions" />
}
