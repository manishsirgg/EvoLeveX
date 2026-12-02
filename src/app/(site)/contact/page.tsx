import { DraftTrustPage, draftPolicyMetadata } from '@/components/site/draft-trust-page'

export const dynamic = 'force-dynamic'
export const metadata = draftPolicyMetadata('contact')

export default function Page() {
  return <DraftTrustPage slug="contact" />
}
