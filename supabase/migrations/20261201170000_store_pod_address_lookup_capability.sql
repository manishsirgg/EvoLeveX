-- POD address capability foundation: non-payable, non-fulfillable, ungranted.
-- No production reader role, issuance path, secrets, API, or payment activation.
begin;

create table private.evo_store_pod_address_lookup_capabilities (
 id uuid primary key default gen_random_uuid(),
 customer_id uuid not null references auth.users(id) on delete restrict,
 address_id uuid not null references public.addresses(id) on delete restrict,
 lookup_digest text not null check (lookup_digest ~ '^[a-f0-9]{64}$'),
 -- Issuer persists SHA-256 of an independently generated 32-byte random token.
 -- Never persist raw bearer tokens or deliver them to a browser.
 token_digest bytea not null unique
   check (octet_length(token_digest) = 32),
 issued_at timestamptz not null default statement_timestamp(),
 expires_at timestamptz not null,
 consumed_at timestamptz,
 constraint evo_pod_address_capability_ttl check (
  expires_at > issued_at and expires_at <= issued_at + interval '60 seconds'
 ),
 constraint evo_pod_address_capability_consumption_clock check (
  consumed_at is null or (consumed_at >= issued_at and consumed_at < expires_at)
 )
);

create index evo_pod_address_capability_expiry_idx
 on private.evo_store_pod_address_lookup_capabilities(expires_at)
 where consumed_at is null;

alter table private.evo_store_pod_address_lookup_capabilities enable row level security;
revoke all on private.evo_store_pod_address_lookup_capabilities
 from public,anon,authenticated,service_role;

-- The SECURITY DEFINER function owns only the narrow redemption action.
-- session_user remains the genuine login even while current_user is the
-- definer. Never use current_user equality inside a SECURITY DEFINER here.
create function private.redeem_evo_store_pod_address_lookup(
 p_token text,
 p_customer_id uuid,
 p_address_id uuid,
 p_lookup_digest text
) returns table(country text,state text,postal_code text,city text)
language plpgsql
security definer
set search_path = ''
as $$
begin
 if session_user::text <> 'evo_store_pod_quote_reader'
    or p_token is null or p_token !~ '^[a-f0-9]{64}$'
    or p_customer_id is null or p_address_id is null
    or p_lookup_digest is null or p_lookup_digest !~ '^[a-f0-9]{64}$'
 then
  raise exception 'STORE_POD_ADDRESS_CAPABILITY_DENIED' using errcode='42501';
 end if;

 -- UPDATE serializes parallel redeems of one token. A consumed or expired
 -- token will return zero rows. Join checks actual address ownership.
 return query
 with spent as (
  update private.evo_store_pod_address_lookup_capabilities c
  set consumed_at = statement_timestamp()
  from public.addresses a
  where c.token_digest = pg_catalog.sha256(
    pg_catalog.convert_to(p_token,'UTF8'))
    and c.customer_id = p_customer_id
    and c.address_id = p_address_id
    and c.lookup_digest = p_lookup_digest
    and c.consumed_at is null
    and c.issued_at <= statement_timestamp()
    and c.expires_at > statement_timestamp()
    and a.id = c.address_id
    and a.user_id = c.customer_id
  returning a.country,a.state,a.postal_code,a.city
 )
 select spent.country,spent.state,spent.postal_code,spent.city from spent;
end;
$$;
revoke all on function private.redeem_evo_store_pod_address_lookup(
 text,uuid,uuid,text) from public,anon,authenticated,service_role;

comment on table private.evo_store_pod_address_lookup_capabilities is
 'Unissued, ungranted private POD address capability evidence. Not payment authority. Future trusted issuer must independently authenticate customer and sign canonical lookup intent.';
comment on function private.redeem_evo_store_pod_address_lookup(text,uuid,uuid,text) is
 'Unexposed one-time POD address projection for exact reader session_user, opaque token and customer/address/cart digest. No EXECUTE grant in this migration.';
commit;
