-- TEST-ONLY candidate: independent HMAC-authorized issuer with NO raw INSERT.
-- NEVER apply this file to production. No signing key or role is deployed.
create extension if not exists pgcrypto with schema extensions;

create table private.evo_store_pod_issuer_test_keys (
 key_id text primary key check (key_id = 'test-v1'),
 key_material bytea not null check (octet_length(key_material)=32),
 enabled boolean not null default false
);
alter table private.evo_store_pod_issuer_test_keys enable row level security;
revoke all on private.evo_store_pod_issuer_test_keys from public,anon,authenticated,service_role;

create table private.evo_store_pod_issuer_test_nonces (
 nonce text primary key check (nonce ~ '^[a-f0-9]{32}$'),
 issued_at timestamptz not null default statement_timestamp()
);
alter table private.evo_store_pod_issuer_test_nonces enable row level security;
revoke all on private.evo_store_pod_issuer_test_nonces from public,anon,authenticated,service_role;

create function private.issue_evo_store_pod_address_test_signed(
 p_customer_id uuid,
 p_address_id uuid,
 p_lookup_digest text,
 p_token_digest bytea,
 p_nonce text,
 p_issued_at bigint,
 p_signature bytea
) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
 v_key bytea;
 v_message text;
 v_expected bytea;
 v_id uuid;
 v_now bigint;
begin
 if session_user::text <> 'evo_store_pod_lookup_issuer'
   or p_customer_id is null or p_address_id is null
   or p_lookup_digest is null or p_lookup_digest !~ '^[a-f0-9]{64}$'
   or p_token_digest is null or octet_length(p_token_digest) <> 32
   or p_nonce is null or p_nonce !~ '^[a-f0-9]{32}$'
   or p_issued_at is null
   or p_signature is null or octet_length(p_signature) <> 32
 then
   raise exception 'STORE_POD_ISSUANCE_PROOF_DENIED' using errcode='42501';
 end if;
 v_now := pg_catalog.floor(pg_catalog.extract(epoch from statement_timestamp()))::bigint;
 if p_issued_at < v_now - 20 or p_issued_at > v_now + 5 then
   raise exception 'STORE_POD_ISSUANCE_PROOF_DENIED' using errcode='42501';
 end if;
 select k.key_material into v_key from private.evo_store_pod_issuer_test_keys k
 where k.key_id='test-v1' and k.enabled=true;
 if v_key is null then
   raise exception 'STORE_POD_ISSUANCE_PROOF_DENIED' using errcode='42501';
 end if;
 v_message := 'EVO-POD-ADDRESS-ISSUE-v1|' ||
   p_customer_id::text || '|' || p_address_id::text || '|' ||
   p_lookup_digest || '|' || pg_catalog.encode(p_token_digest,'hex') ||
   '|' || p_nonce || '|' || p_issued_at::text;
 v_expected := extensions.hmac(pg_catalog.convert_to(v_message,'UTF8'),v_key,'sha256');
 if v_expected <> p_signature then
   raise exception 'STORE_POD_ISSUANCE_PROOF_DENIED' using errcode='42501';
 end if;
 -- Insert nonce and capability in the SAME statement transaction.
 -- Incorrect owner/address causes an exception and rolls both back.
 insert into private.evo_store_pod_issuer_test_nonces(nonce) values (p_nonce);
 insert into private.evo_store_pod_address_lookup_capabilities
   (customer_id,address_id,lookup_digest,token_digest,expires_at)
 select a.user_id,a.id,p_lookup_digest,p_token_digest,
   statement_timestamp()+interval '45 seconds'
 from public.addresses a
 where a.id=p_address_id and a.user_id=p_customer_id
 returning id into v_id;
 if v_id is null then
   raise exception 'STORE_POD_ISSUANCE_PROOF_DENIED' using errcode='42501';
 end if;
 return v_id;
end;
$$;
revoke all on function private.issue_evo_store_pod_address_test_signed(
 uuid,uuid,text,bytea,text,bigint,bytea)
 from public,anon,authenticated,service_role;

create role evo_store_pod_lookup_issuer login
 password 'disposable-signed-issuer-392'
 nosuperuser nocreatedb nocreaterole noinherit nobypassrls;
create role evo_store_pod_quote_reader login
 password 'disposable-signed-reader-392'
 nosuperuser nocreatedb nocreaterole noinherit nobypassrls;
grant usage on schema private to evo_store_pod_lookup_issuer,evo_store_pod_quote_reader;
grant execute on function private.issue_evo_store_pod_address_test_signed(
 uuid,uuid,text,bytea,text,bigint,bytea)
 to evo_store_pod_lookup_issuer;
grant execute on function private.redeem_evo_store_pod_address_lookup(
 text,uuid,uuid,text) to evo_store_pod_quote_reader;

-- Only synthetic fixture data; never a production signing secret.
insert into private.evo_store_pod_issuer_test_keys(key_id,key_material,enabled)
 values ('test-v1',pg_catalog.decode(repeat('ab',32),'hex'),true);
