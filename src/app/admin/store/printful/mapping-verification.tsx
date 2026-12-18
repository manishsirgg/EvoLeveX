import { getMappingStatus } from '@/lib/printful/mapping-status'
import { verifyPrintfulMapping } from './mapping-verification-action'

const messages: Record<string, string> = {
  verified: 'Provider mapping verified. No product has been published or activated.',
  identity: 'Could not verify the configured Printful store identity.',
  provider: 'Printful product data unavailable. Retry after checking the connection.',
  mismatch: 'Provider evidence did not match every draft variant. No mapping was changed.',
  unavailable: 'Verification unavailable for this draft. Check configuration and database setup.',
}

export async function PrintfulMappingVerification({ actor, outcome }: { actor: string; outcome?: string }) {
  const rows = await getMappingStatus(actor)
  return <section id="mapping-verification" className="mt-8 space-y-4 rounded-xl border border-white/10 p-5">
    <h2 className="text-xl font-semibold">Live mapping verification</h2>
    <p className="text-sm text-zinc-400">Check existing draft variants against the connected Printful store. This read-only provider check records matching IDs and SKUs locally; it does not establish production or checkout readiness.</p>
    {outcome && Object.hasOwn(messages, outcome) ? <p role={outcome === 'verified' ? 'status' : 'alert'} className={outcome === 'verified' ? 'text-emerald-300' : 'text-rose-300'}>{messages[outcome]}</p> : null}
    {rows === null ? <p role="alert" className="text-amber-300">Mapping verification database setup unavailable.</p> : rows.length === 0 ? <p>No mapped products found.</p> : rows.map(row => <div key={row.product_id} className="space-y-2 rounded-lg border border-white/10 p-4">
      <h3 className="font-semibold">{row.name}</h3>
      <p className="text-sm text-zinc-300">{row.synced}/{row.total} variants recorded as synced · {row.mapped} mapped · {row.publication_status}</p>
      {row.last_synced_at ? <p className="text-xs text-zinc-400">Last recorded sync: {new Date(row.last_synced_at).toISOString()}</p> : null}
      {row.publication_status === 'draft' && !row.is_active && row.sync_state !== 'disabled' ? <form action={verifyPrintfulMapping.bind(null, row.product_id)}><button className="rounded border border-amber-300/50 px-4 py-2 text-sm font-semibold text-amber-300">Verify with Printful</button></form> : null}
    </div>)}
  </section>
}
