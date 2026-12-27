-- psql -X -v start=2026-11-02 -v end=2026-11-09 -f scripts/merchant-activation.sql
-- One JSON aggregate, no merchant or store identifiers. See docs/merchant-activation.md.
\set ON_ERROR_STOP on
\set QUIET on
\pset tuples_only on
\pset format unaligned

BEGIN READ ONLY;
SET LOCAL TIME ZONE 'UTC';
SET LOCAL statement_timeout = '60s';
SET LOCAL DateStyle = 'ISO, YMD';

-- An incomplete cohort would depress conversion. Reject it even if there
-- happen to be no registrations at the end of the requested window.
SELECT :'start' ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
   AND :'end' ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
   AND :'start'::date < :'end'::date
   AND :'end'::date <= CURRENT_DATE - 7 AS valid_window
\gset
\if :valid_window
\else
  DO $$ BEGIN RAISE EXCEPTION 'Expected ISO dates with start < end and end at least seven days ago (UTC)'; END $$;
\endif

WITH cohort AS (
    SELECT merchant_id, created_at AS signup, created_at + interval '168 hours' AS cutoff
    FROM merchant_onboarding m
    WHERE created_at >= :'start'::date AND created_at < :'end'::date
      AND merchant_id IS NOT NULL AND status <> 'deleted' AND is_test IS FALSE
      -- Shopify installs and wallet setup can create placeholders before
      -- a merchant signs up. Multiple logins still represent one merchant.
      AND EXISTS (
          SELECT 1 FROM users u
          WHERE u.merchant_id = m.merchant_id AND u.role = 'merchant'
      )
), connections AS (
    -- Retain a past connection even if the merchant later disconnected.
    -- Custom web collectors and URL checks are not catalog connections.
    SELECT c.merchant_id, lower(s.platform) AS platform, s.connected_at,
           c.signup + interval '24 hours' AS first_day_cutoff, c.cutoff
    FROM cohort c JOIN merchant_stores s USING (merchant_id)
    WHERE s.connected_at >= c.signup AND s.connected_at < c.cutoff
      AND lower(s.platform) IN ('shopify', 'woocommerce', 'wix', 'bigcommerce',
          'shopline', 'shoplazza', 'cafe24', 'magento', 'sfcc', 'squarespace', 'webflow', 'prestashop')
), ingests AS (
    -- The queued Shopify path may return HTTP 200 before ingest even starts.
    SELECT merchant_id, lower(connector) AS platform, completed_at AS synced_at
    FROM catalog_sync_jobs
    WHERE status = 'completed' AND stats_json->>'products_ingested' ~ '^[1-9][0-9]*$'
      AND completed_at >= :'start'::date AND completed_at < :'end'::date + 7

    UNION ALL

    -- Inline syncs have no job. Parse only the two batch formats recorded by
    -- the catalog writers. Exact equality on merchant_id avoids LIKE wildcards.
    SELECT split_part(batch_id, ':', 2),
           CASE WHEN writer_name = 'shopify_products_sync' THEN 'shopify'
                ELSE lower(split_part(batch_id, ':', 3)) END,
           applied_at
    FROM writer_audit_log
    WHERE applied_at >= :'start'::date AND applied_at < :'end'::date + 7
      AND applied_rows > 0 AND dry_run_report_hash IS NULL
      AND ((writer_name = 'universal_product_sync'
            AND batch_id ~ '^universal_product_sync:[^:]+:[^:]+$')
        OR (writer_name = 'shopify_products_sync'
            AND batch_id ~ '^shopify_products_sync:[^:]+:[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}([.][0-9]+)?$'))
), synced AS (
    SELECT merchant_id, bool_or(i.synced_at < s.first_day_cutoff) AS first_day
    FROM connections s JOIN ingests i USING (merchant_id, platform)
    WHERE i.synced_at >= s.connected_at AND i.synced_at < s.cutoff
    GROUP BY merchant_id
), diagnostics AS (
    SELECT DISTINCT merchant_id
    FROM cohort c JOIN merchant_audit_runs a USING (merchant_id)
    -- Match the backend's COMPLETED_RUN_STATUSES, including historical runs.
    WHERE a.subject_type = 'merchant_url' AND a.status IN ('succeeded', 'completed')
      AND a.requested_at >= c.signup AND a.completed_at >= a.requested_at AND a.completed_at < c.cutoff
)
SELECT json_build_object(
    'start', :'start', 'end', :'end',
    'newAccounts', (SELECT count(*) FROM cohort),
    'connected', (SELECT count(DISTINCT merchant_id) FROM connections),
    'synced', (SELECT count(*) FROM synced),
    -- Both Node exports opt in. Keep the original direct psql output unchanged.
\if :{?include_first_day}
    'connected24h', (SELECT count(DISTINCT merchant_id) FROM connections WHERE connected_at < first_day_cutoff),
    'synced24h', (SELECT count(*) FROM synced WHERE first_day),
\endif
    'diagnostics', (SELECT count(*) FROM diagnostics)
);
COMMIT;
