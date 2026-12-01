-- DISPOSABLE CI FIXTURE ONLY: never apply as a production migration.
-- Distinct LOGIN principals demonstrate that SET ROLE cannot substitute for a
-- real authenticated PostgreSQL login, even if current_user changes.
create role evo_store_pod_quote_reader login password 'disposable-pod-reader-385'
 nosuperuser nocreatedb nocreaterole noinherit nobypassrls;
create role evo_store_pod_quote_writer login password 'disposable-pod-writer-385'
 nosuperuser nocreatedb nocreaterole noinherit nobypassrls;

grant usage on schema private to evo_store_pod_quote_reader,evo_store_pod_quote_writer;
grant usage on schema public to evo_store_pod_quote_reader;

-- Quote currency CHECK invokes the private immutable whitelist as invoker.
-- Permit only this exact validator, not general function execution.
grant execute on function private.evo_store_currency_supported(text)
 to evo_store_pod_quote_writer;

-- Provider mappings are read-only to the reader in this disposable model.
grant select on private.evo_store_printful_stores,
 private.evo_store_printful_product_maps,private.evo_store_printful_variant_maps
 to evo_store_pod_quote_reader;
create policy pod_test_reader_store on private.evo_store_printful_stores
 for select to evo_store_pod_quote_reader using (true);
create policy pod_test_reader_products on private.evo_store_printful_product_maps
 for select to evo_store_pod_quote_reader using (true);
create policy pod_test_reader_variants on private.evo_store_printful_variant_maps
 for select to evo_store_pod_quote_reader using (true);

-- Address access is deliberately NOT provisioned in this fixture. A real
-- worker requires a separately designed per-customer ownership boundary.
-- Thus this test does not imply end-to-end address resolution is available.

-- Writer can insert only into the three quote evidence tables. Grant id
-- RETURNING on snapshots, never broad SELECT on customer/provider records.
grant insert on private.evo_store_pod_quote_snapshots,
 private.evo_store_pod_quote_lines,private.evo_store_pod_intent_consumptions
 to evo_store_pod_quote_writer;
grant select(id) on private.evo_store_pod_quote_snapshots
 to evo_store_pod_quote_writer;
create policy pod_test_writer_quote on private.evo_store_pod_quote_snapshots
 for insert to evo_store_pod_quote_writer with check (true);
-- The atomic adapter uses INSERT ... RETURNING id; RLS SELECT visibility
-- is limited by the separate SELECT(id) column grant.
create policy pod_test_writer_quote_id on private.evo_store_pod_quote_snapshots
 for select to evo_store_pod_quote_writer using (true);
create policy pod_test_writer_lines on private.evo_store_pod_quote_lines
 for insert to evo_store_pod_quote_writer with check (true);
create policy pod_test_writer_consumption on private.evo_store_pod_intent_consumptions
 for insert to evo_store_pod_quote_writer with check (true);

-- The application and service_role identities remain without access.
