-- Allow only admins and super admins to permanently delete product reviews.
-- The delete server action already verifies the admin session; RLS must also
-- grant the authenticated role permission and enforce the same role check.

grant delete on public.evo_product_reviews to authenticated;

create policy evo_product_reviews_admin_delete
on public.evo_product_reviews
for delete
to authenticated
using (
  exists (
    select 1
    from public.user_roles ur
    join public.roles r on r.id = ur.role_id
    where ur.user_id = auth.uid()
      and r.code in ('admin', 'super_admin')
  )
);
