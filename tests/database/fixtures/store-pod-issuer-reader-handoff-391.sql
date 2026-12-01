-- Disposable-only real LOGIN role fixture, NEVER a production migration.
create role evo_store_pod_lookup_issuer login password 'disposable-issuer-391'
 nosuperuser nocreatedb nocreaterole noinherit nobypassrls;
create role evo_store_pod_quote_reader login password 'disposable-reader-391'
 nosuperuser nocreatedb nocreaterole noinherit nobypassrls;
grant usage on schema private to evo_store_pod_lookup_issuer,evo_store_pod_quote_reader;
grant usage on schema public to evo_store_pod_lookup_issuer;
-- Test-only explicit owner-query projection. This is NOT a production issuer policy:
-- it allows the trusted test issuer to inspect owner IDs, and must not be
-- copied to live Supabase without an independently reviewed auth boundary.
grant select(id,user_id) on public.addresses to evo_store_pod_lookup_issuer;
create policy pod_disposable_issuer_address on public.addresses
 for select to evo_store_pod_lookup_issuer using (true);
grant insert on private.evo_store_pod_address_lookup_capabilities to evo_store_pod_lookup_issuer;
grant select(id) on private.evo_store_pod_address_lookup_capabilities to evo_store_pod_lookup_issuer;
create policy pod_disposable_issuer_insert on private.evo_store_pod_address_lookup_capabilities
 for insert to evo_store_pod_lookup_issuer with check (true);
create policy pod_disposable_issuer_returning on private.evo_store_pod_address_lookup_capabilities
 for select to evo_store_pod_lookup_issuer using (true);
grant execute on function private.redeem_evo_store_pod_address_lookup(text,uuid,uuid,text)
 to evo_store_pod_quote_reader;
