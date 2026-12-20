create policy evo_product_reviews_customer_read_own
on public.evo_product_reviews for select to authenticated
using (auth.uid() = user_id);
