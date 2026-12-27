# Seven-day merchant activation

## Weekly partner report

The [marketing report](https://github.com/pengxu9-rgb/pivota-marketing/blob/main/docs/partner-report.md) runs this command from a trusted checkout. Install Node 22 or newer and `psql` on the reporting machine. Set `PGSERVICE` for this command to an approved read-only replica profile. Keep its credentials outside the repositories, frontend builds and report files.

```sh
PGSERVICE=merchant_reporting node scripts/merchant-activation.mjs --week 2026-12-27
```

Use the **signup week's first UTC date** as the argument. This example covers 27 December through 2 January inclusive. Run it on or after 10 January 2027 at 00:00 UTC, allowing for replica lag and checking retention. A late run still queries only the requested week.

On success, save the single JSON object as `2026-12-27/merchant.json` in the private report directory. It includes the seven-day counts below plus `connected24h` and `synced24h`, with the same definitions as the checkpoint export. Preserve the first verified snapshot. An immature week, missing service, query failure or invalid aggregate returns a nonzero exit code with no JSON. Keep the week unavailable until a successful retry.

## Direct SQL export

Run the [aggregate query](../scripts/merchant-activation.sql) against an approved read-only PostgreSQL replica with the backend schema. Use your existing PostgreSQL connection configuration. The portal does not need database access. The command below selects merchants who registered in one complete UTC week.

```sh
umask 077
INPUT=$(mktemp -d) || exit 1
psql -X -v start=2026-11-02 -v end=2026-11-09 -f scripts/merchant-activation.sql > "$INPUT/merchant.json"
```

The interval includes `start` and excludes `end`. Wait until at least seven days after the end so every account has had a full 168 hours. An invalid or incomplete window, missing table or timeout fails the command. Use the output only on success. Rerun weekly with new dates and keep the date range with the counts.

The query returns one JSON object. For example, this is the synthetic test cohort.

```json
{"start":"2025-01-01","end":"2025-01-08","newAccounts":6,"connected":5,"synced":4,"diagnostics":2}
```

## Compare signup weeks

Run the [checkpoint export](../scripts/merchant-activation.mjs) from this repository with Node 22 or later, `psql` and a read-only libpq service profile. Use a private input directory outside the checkout and Docker context. Substitute your service name and the UTC baseline date used for the [partner report](https://github.com/pengxu9-rgb/pivota-marketing/blob/main/docs/partner-report.md).

```sh
umask 077
export PGSERVICE=merchant_reporting
INPUT=$(mktemp -d) || exit 1
node scripts/merchant-activation.mjs --checkpoints 2026-11-02 > "$INPUT/merchant-checkpoints.json"
```

The JSON contains the requested `baseline` and an ordered `cohorts` array. Each row uses the weekly fields above plus `connected24h` and `synced24h`. These count unique merchants with the same qualifying connection or sync before 24 hours have elapsed since registration. A sync at exactly 24 hours counts only toward the seven-day total. Divide each count by `newAccounts` to compare rates. If the seven-day sync rate rises while the first-day rate stays flat, check for delays between registration, connection and ingest.

| Signup week starts | Earliest export at 00:00 UTC |
| --- | --- |
| 2 November 2026 | 16 November 2026 |
| 16 November 2026 | 30 November 2026 |
| 30 November 2026 | 14 December 2026 |

Rerun with the **same baseline** in a fresh directory. The command includes every mature week at offsets 0, 14 and 28 days. It omits future or incomplete weeks, keeps verified empty cohorts as zero counts, and fails without emitting JSON if no week is ready or a query fails. Allow for replica lag and use only successful exports.

Keep the original snapshot as each week matures. For a comparison using frozen weekly rows, copy the relevant row from each successful snapshot to `YYYY-MM-DD/merchant.json` under a separate partner report input directory. Use the row’s `start` for the folder date. Supply either those rows or the combined `merchant-checkpoints.json` to avoid mixing revisions. Neither format contains account identifiers.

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

Run `node --test tests/merchant-activation.test.mjs` with PostgreSQL server tools installed and `pg_config` on your path. The database test runs all three exports on a temporary cluster with a private Unix socket and deletes it on exit. It runs in Ubuntu CI and skips locally if the tools are unavailable. The scheduling, validation and failure tests require only Node.
