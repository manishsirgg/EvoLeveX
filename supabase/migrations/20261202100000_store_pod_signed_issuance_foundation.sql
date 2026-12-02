-- POD independently signed address capability issuer foundation.
-- INERT: never inserts a key, provisions a login, grants EXECUTE or enables POD.
-- Requires pgcrypto already installed in the trusted extensions schema.
begin;

create table private.evo_store_pod_issuer_signing_keys (
 key_id text primary key
  check (key_id ~ '^[a-z0-9][a-z0-9_-]{0,63}$'),
 key_material bytea not null check (octet_length(key_material) = 32),
 enabled boolean not null default false,
 created_at timestamptz not null default statement_timestamp()
);
alter table private.evo_store_pod_issuer_signing_keys enable row level security;
revoke all on private.evo_store_pod_issuer_signing_keys
 from public,anon,authenticated,service_role;

create table private.evo_store_pod_issuer_authorization_nonces (
 nonce text primary key check (nonce ~ '^[a-f0-9]{32}$'),
 key_id text not null references private.evo_store_pod_issuer_signing_keys(key_id)
  on update restrict on delete restrict,
 used_at timestamptz not null default statement_timestamp()
);
alter table private.evo_store_pod_issuer_authorization_nonces enable row level security;
revoke all on private.evo_store_pod_issuer_authorization_nonces
 from public,anon,authenticated,service_role;

-- Full parameter binding, immutable purpose domain and DB-clock freshness.
-- The signing authority must independently validate the actual Supabase user
-- before signing. Signature alone never authorizes payment or fulfillment.
create function private.issue_evo_store_pod_address_authorized(
 p_key_id text,
 p_customer_id uuid,
 p_address_id uuid,
 p_lookup_digest text,
 p_token_digest bytea,
 p_nonce text,
 p_issued_at bigint,
 p_signature bytea
) returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
 v_key bytea;
 v_message text;
 v_expected bytea;
 v_id uuid;
 v_now bigint;
begin
 if session_user::text <> 'evo_store_pod_lookup_issuer'
   or p_key_id is null or p_key_id !~ '^[a-z0-9][a-z0-9_-]{0,63}$'
   or p_customer_id is null or p_address_id is null
   or p_lookup_digest is null or p_lookup_digest !~ '^[a-f0-9]{64}$'
   or p_token_digest is null or octet_length(p_token_digest) <> 32
   or p_nonce is null or p_nonce !~ '^[a-f0-9]{32}$'
   or p_issued_at is null or p_signature is null or octet_length(p_signature) <> 32
 then
   raise exception 'STORE_POD_ISSUANCE_AUTHORIZATION_DENIED' using errcode='42501';
 end if;
 v_now := pg_catalog.floor(extract(epoch from statement_timestamp()))::bigint;
 if p_issued_at < v_now - 20 or p_issued_at > v_now + 5 then
   raise exception 'STORE_POD_ISSUANCE_AUTHORIZATION_DENIED' using errcode='42501';
 end if;
 select k.key_material into v_key
 from private.evo_store_pod_issuer_signing_keys k
 where k.key_id=p_key_id and k.enabled=true;
 if v_key is null then
   raise exception 'STORE_POD_ISSUANCE_AUTHORIZATION_DENIED' using errcode='42501';
 end if;
 v_message := 'EVO-POD-ADDRESS-ISSUE-v1|' || p_key_id || '|' ||
   p_customer_id::text || '|' || p_address_id::text || '|' ||
   p_lookup_digest || '|' || pg_catalog.encode(p_token_digest,'hex') ||
   '|' || p_nonce || '|' || p_issued_at::text;
 v_expected := extensions.hmac(pg_catalog.convert_to(v_message,'UTF8'),
   v_key,'sha256');
 if v_expected <> p_signature then
   raise exception 'STORE_POD_ISSUANCE_AUTHORIZATION_DENIED' using errcode='42501';
 end if;

 -- Unique nonce rejects replay, even if the same signed request is retried.
 -- Both inserts roll back together on failure, preserving single-use.
 insert into private.evo_store_pod_issuer_authorization_nonces(nonce,key_id)
 values (p_nonce,p_key_id);

 insert into private.evo_store_pod_address_lookup_capabilities
   (customer_id,address_id,lookup_digest,token_digest,expires_at)
 select a.user_id,a.id,p_lookup_digest,p_token_digest,
   statement_timestamp()+interval '45 seconds'
 from public.addresses a
 where a.id=p_address_id and a.user_id=p_customer_id
 returning id into v_id;
 if v_id is null then
   raise exception 'STORE_POD_ISSUANCE_AUTHORIZATION_DENIED' using errcode='42501';
 end if;
 return v_id;
end;
$$;
revoke all on function private.issue_evo_store_pod_address_authorized(
 text,uuid,uuid,text,bytea,text,bigint,bytea)
 from public,anon,authenticated,service_role;

comment on table private.evo_store_pod_issuer_signing_keys is
 'EMPTY and UNGRANTED until separately reviewed signing authority setup. No production secrets installed.';
comment on function private.issue_evo_store_pod_address_authorized(
 text,uuid,uuid,text,bytea,text,bigint,bytea) is
 'INACTIVE until a distinct issuer login, narrowly scoped EXECUTE grant, enabled signing key and independent Auth-verified signing service are installed. Never grant direct capability INSERT to issuer.';
commit;
