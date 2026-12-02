-- Disposable-only fixture: NO production grants, keys or credentials.
create role evo_store_pod_lookup_issuer login
 password 'disposable-issuer-393' nosuperuser nocreatedb nocreaterole noinherit nobypassrls;
create role evo_store_pod_quote_reader login
 password 'disposable-reader-393' nosuperuser nocreatedb nocreaterole noinherit nobypassrls;
grant usage on schema private to evo_store_pod_lookup_issuer,evo_store_pod_quote_reader;
-- No key or capability INSERT grant. No issuer EXECUTE grant until tests
-- explicitly prove the inert default and then opt into synthetic testing.
grant execute on function private.redeem_evo_store_pod_address_lookup(
 text,uuid,uuid,text) to evo_store_pod_quote_reader;
