-- Require every private POD quote to consume one matching signed-intent nonce.
-- Deferred so the signed writer can insert header, lines, and consumption
-- in ONE SERIALIZABLE transaction. Existing unsigned insert paths fail COMMIT.
-- No role grants, policies, payment, fulfilment, or publication changes.
begin;

create function private.assert_evo_store_pod_quote_consumption()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  consumption_count bigint;
begin
  select pg_catalog.count(*)
    into consumption_count
    from private.evo_store_pod_intent_consumptions c
   where c.quote_id = new.id
     and c.customer_id = new.customer_id
     and c.idempotency_key = new.idempotency_key;

  if consumption_count <> 1 then
    raise exception 'STORE_POD_QUOTE_SIGNED_INTENT_REQUIRED'
      using errcode = '23514';
  end if;
  return null;
end;
$$;

revoke all on function private.assert_evo_store_pod_quote_consumption()
 from public, anon, authenticated, service_role;

create constraint trigger evo_store_pod_quote_signed_intent_required
after insert on private.evo_store_pod_quote_snapshots
deferrable initially deferred
for each row execute function private.assert_evo_store_pod_quote_consumption();

comment on function private.assert_evo_store_pod_quote_consumption() is
 'Commit-time guard: no POD quote without matching immutable single-use intent consumption. Signature/provenance verification remains the responsibility of the isolated trusted worker.';

commit;
