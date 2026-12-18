-- Central commerce invoice configuration. Draft records only; not consumed by checkout or tax issuance.
BEGIN;
CREATE TABLE public.evo_commerce_invoice_settings (
 id smallint PRIMARY KEY CHECK(id=1),
 legal_name text NOT NULL DEFAULT '' CHECK(length(legal_name)<=200),
 trade_name text NOT NULL DEFAULT '' CHECK(length(trade_name)<=200),
 gstin text NOT NULL DEFAULT '' CHECK(gstin='' OR gstin ~ '^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$'),
 registered_address text NOT NULL DEFAULT '' CHECK(length(registered_address)<=1000),
 state_code text NOT NULL DEFAULT '' CHECK(state_code='' OR state_code ~ '^[0-9]{2}$'),
 registration_type text NOT NULL DEFAULT 'unconfirmed' CHECK(registration_type IN ('unconfirmed','regular','composition')),
 review_reference text NOT NULL DEFAULT '' CHECK(length(review_reference)<=500),
 invoice_prefix text NOT NULL DEFAULT 'EVX' CHECK(invoice_prefix ~ '^[A-Z0-9]{1,5}$'),
 updated_at timestamptz NOT NULL DEFAULT now(),
 updated_by uuid,
 CHECK(state_code=left(gstin,2))
);
INSERT INTO public.evo_commerce_invoice_settings(id) VALUES(1);
CREATE TABLE public.evo_commerce_tax_classifications (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 catalog_group text NOT NULL CHECK(catalog_group IN ('store','physical_book','ebook','course')),
 product_scope text NOT NULL CHECK(length(btrim(product_scope)) BETWEEN 1 AND 200),
 market text NOT NULL CHECK(market ~ '^[A-Z]{2}$'),
 classification_code text NOT NULL DEFAULT '' CHECK(classification_code='' OR classification_code ~ '^([0-9]{4}|[0-9]{6}|[0-9]{8})$'),
 treatment text NOT NULL DEFAULT 'unreviewed' CHECK(treatment IN ('unreviewed','inclusive','exclusive','zero_rated','exempt')),
 tax_rate numeric(5,2) CHECK(tax_rate BETWEEN 0 AND 100),
 review_reference text NOT NULL DEFAULT '' CHECK(length(review_reference)<=500),
 updated_at timestamptz NOT NULL DEFAULT now(),
 updated_by uuid NOT NULL,
 CHECK(treatment NOT IN ('zero_rated','exempt') OR tax_rate IS NOT DISTINCT FROM 0::numeric),
 UNIQUE(catalog_group,product_scope,market)
);
ALTER TABLE public.evo_commerce_invoice_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.evo_commerce_tax_classifications ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.evo_commerce_invoice_settings,public.evo_commerce_tax_classifications FROM PUBLIC,anon,authenticated,service_role;
GRANT SELECT,UPDATE ON public.evo_commerce_invoice_settings TO service_role;
GRANT SELECT,INSERT,UPDATE ON public.evo_commerce_tax_classifications TO service_role;
COMMIT;
