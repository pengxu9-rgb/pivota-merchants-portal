# Seven-day merchant activation

Run the [aggregate query](../scripts/merchant-activation.sql) against an approved read-only PostgreSQL replica with the backend schema. Use your existing PostgreSQL connection configuration. The portal does not need database access. The command below selects merchants who registered in one complete UTC week.

```sh
psql -X -v start=2026-11-02 -v end=2026-11-09 -f scripts/merchant-activation.sql > merchant.json
```

The interval includes `start` and excludes `end`. Wait until at least seven days after the end so every account has had a full 168 hours. An invalid or incomplete window, missing table or timeout fails the command. Use the output only on success. Rerun weekly with new dates and keep the date range with the counts.

The query returns one JSON object. For example, this is the synthetic test cohort.

```json
{"start":"2025-01-01","end":"2025-01-08","newAccounts":6,"connected":5,"synced":4,"diagnostics":2}
```

## What counts

| Field | Evidence within the first 168 hours from each registration |
| --- | --- |
| `newAccounts` | One per `merchant_onboarding` record created in the window with a matching `users.merchant_id` and role `merchant`. Includes pending registrations and accounts without stores. Excludes deleted accounts and those flagged `is_test`. |
| `connected` | At least one supported catalog platform has a `merchant_stores.connected_at` timestamp in the interval. A custom web collector alone does not count. |
| `synced` | The same merchant and platform have a confirmed catalog import at or after connection and before the cutoff. Repeated imports and multiple stores count once. |
| `diagnostics` | A `merchant_audit_runs` record of type `merchant_url` started and finished in the interval with status `succeeded` or the historical `completed`. A merchant can also appear in either of the other counts. |

Divide each outcome by `newAccounts`. For the fixture, four of six merchants activated. If the cohort is empty, leave rates undefined. The counts cover signup sources together. They do not attribute an individual signup or a purchase to the guide, a search result or an AI answer.

The account check excludes unclaimed Shopify installs, wallet placeholders and failed registrations without a merchant login. It uses current account links, so later claims or role changes can affect a rerun. The clock starts at `merchant_onboarding.created_at`, which can precede a Shopify claim. A linked account alone cannot establish who initiated the signup.

## Why use two sources for sync?

- A queued ingest qualifies when `catalog_sync_jobs` records `completed` with a positive `stats_json.products_ingested`. A request can return HTTP 200 while the job is still pending. The store's `last_sync` may also advance on reconnect or before an ingest failure.
- Inline imports use `writer_audit_log` from the backend's `routes/universal_product_sync.py` and `services/shopify_products_sync.py`. Only their documented batch formats with a positive applied offer count qualify. A sync that wrote products but no offers can be missed on that path. Scheduled imports count when they meet the same criteria.

Only the platform and merchant are common to the connection and sync records. A later reconnect can overwrite the original connection time, and purged rows or unrecognized writer formats can lower historical counts. Keep weekly snapshots. A successful ingest says nothing about the completeness of the catalog, downstream recommendations or order eligibility.

## Test without a live database

Run `node --test tests/merchant-activation.test.mjs` with PostgreSQL server tools installed and `pg_config` on your path. The test creates a temporary database on a private Unix socket, loads the fixture and deletes the cluster on exit. It runs in the Ubuntu CI job and skips locally if the tools are unavailable.
