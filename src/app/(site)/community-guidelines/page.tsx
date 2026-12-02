import { DraftTrustPage, draftPolicyMetadata } from '@/components/site/draft-trust-page'

export const dynamic = 'force-dynamic'
export const metadata = draftPolicyMetadata('community-guidelines')

export default function Page() {
  return <DraftTrustPage slug="community-guidelines" />
}
