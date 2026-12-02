# Taxonomy correction and initial SEO foundation

The homepage now lists the eight disciplines reflected in production category/topic records: Psychology & Mindset, Dating & Relationships, Discipline & Focus, Body & Performance, Style & Grooming, Social Dynamics, Wealth & Finance, Life Strategy. Nutrition belongs within Body & Performance rather than a separate homepage discipline. The Daily category label is currently Psychology; its existing slug and database row are preserved.

Production Supabase read-only inspection on 2026-12-02 found no retired world-news category or spelling variant in the four category/topic tables (including inactive entries, descriptions and metadata), Daily tags or seo_metadata. TV shares Daily categories. No rows deleted; no schema changes. GitHub code search returned no hits even for known homepage text, and a wider file scan hit tool limits; no exhaustive repository-wide negative claim. Historical commits are not rewritten.

Root metadataBase points to production domain, homepage and Daily landing receive canonical metadata, and initial sitemap lists six stable public hubs only. Robots excludes private, transactional, development and unpublished policy routes. Robots is crawler guidance, not access control. Revisit policy exclusions on approved publication. No fake timestamps, logo imagery or product schema.

Acceptance: verify homepage has eight disciplines, check all category selectors, inspect /robots.txt and /sitemap.xml, confirm canonical URLs and rendered sharing metadata. Dynamic detail sitemap, structured data, image assets, full metadata audit and Search Console submission remain pending; only include detail URLs after verifying publication filters with unauthenticated access. CI and live browser tests pending.
