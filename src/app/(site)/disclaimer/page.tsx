import { DraftTrustPage, draftPolicyMetadata } from '@/components/site/draft-trust-page'

export const dynamic = 'force-dynamic'
export const metadata = draftPolicyMetadata('disclaimer')

export default function Page() {
  return <DraftTrustPage slug="disclaimer" />
}
