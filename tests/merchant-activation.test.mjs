import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import test from 'node:test';

// Linux can install pg_config from a different release than the server.
const pgRoot = '/usr/lib/postgresql';
const bin = [
  spawnSync('pg_config', ['--bindir'], { encoding: 'utf8' }).stdout?.trim(),
  ...(existsSync(pgRoot) ? readdirSync(pgRoot).map(v => join(pgRoot, v, 'bin')) : []),
].find(path => path && ['pg_ctl', 'initdb', 'psql'].every(name => existsSync(join(path, name))));

// No database URL, credentials, or external connections. A fresh private Unix
// socket and empty cluster isolate this fixture even on a developer machine.
test('merchant activation reports only confirmed outcomes within each signup’s first seven days', {
  skip: !bin && !process.env.GITHUB_ACTIONS ? 'PostgreSQL server tools required (pg_config on PATH)' : false,
}, t => {
  assert.ok(bin, 'Expected PostgreSQL server binaries on the Ubuntu runner');
  const dir = mkdtempSync('/tmp/merchant-activation-');
  const env = { PATH: process.env.PATH, LC_ALL: 'C' };
  const run = (name, args, input) => execFileSync(join(bin, name), args, { env, input, encoding: 'utf8', stdio: 'pipe' });
  const data = join(dir, 'data');
  t.after(() => {
    if (existsSync(join(data, 'postmaster.pid'))) run('pg_ctl', ['-D', data, '-m', 'fast', '-w', 'stop']);
    rmSync(dir, { recursive: true, force: true });
  });
  run('initdb', ['--no-sync', '-D', data, '-U', 'fixture', '-A', 'trust', '-E', 'UTF8']);
  run('pg_ctl', ['-D', data, '-l', join(dir, 'log'), '-o', `-F -k ${dir} -c listen_addresses=''`, '-w', 'start']);

  const db = ['-X', '-h', dir, '-d', 'postgres', '-U', 'fixture', '-v', 'ON_ERROR_STOP=1'];
  run('psql', db, `
    SET TIME ZONE 'UTC';
    CREATE TABLE merchant_onboarding (merchant_id text PRIMARY KEY, created_at timestamp, status text, is_test boolean NOT NULL DEFAULT FALSE);
    CREATE TABLE users (merchant_id text, role text);
    CREATE TABLE merchant_stores (merchant_id text, platform text, connected_at timestamptz);
    CREATE TABLE catalog_sync_jobs (merchant_id text, connector text, status text, completed_at timestamp, stats_json jsonb);
    CREATE TABLE writer_audit_log (writer_name text, batch_id text, applied_at timestamptz, applied_rows int, dry_run_report_hash text);
    CREATE TABLE merchant_audit_runs (merchant_id text, subject_type text, status text, requested_at timestamptz, completed_at timestamptz);
    INSERT INTO merchant_onboarding VALUES
      ('merch_1', '2025-01-01', 'approved', false),
      ('merch_2', '2025-01-01', 'approved', false),
      ('merch_3', '2025-01-01', 'approved', false),
      ('merch_4', '2025-01-01', 'approved', false),
      ('merch_5', '2025-01-01', 'pending_verification', false),
      ('merch_6', '2025-01-07 23:00', 'approved', false),
      ('unclaimed', '2025-01-01', 'pending_verification', DEFAULT),
      ('staff_only', '2025-01-01', 'pending_verification', DEFAULT),
      ('test', '2025-01-01', 'approved', true),
      ('deleted', '2025-01-01', 'deleted', false),
      ('next', '2025-01-08', 'approved', false);
    INSERT INTO users
      SELECT merchant_id, 'merchant' FROM merchant_onboarding
      WHERE merchant_id NOT IN ('unclaimed', 'staff_only');
    INSERT INTO users VALUES ('merch_1', 'merchant'), ('staff_only', 'employee');
    INSERT INTO merchant_stores VALUES
      ('unclaimed', 'shopify', '2025-01-01'),
      ('merch_1', 'shopify', '2025-01-02'), ('merch_1', 'wix', '2025-01-03'),
      ('merch_2', 'wix', '2025-01-02'), ('merch_3', 'shopify', '2025-01-02'),
      ('merch_4', 'shopify', '2025-01-02'), ('merch_5', 'custom', '2025-01-02'),
      ('merch_5', 'wix', '2025-01-08'), ('merch_6', 'shopify', '2025-01-09');
    INSERT INTO catalog_sync_jobs VALUES
      ('merch_1', 'shopify', 'completed', '2025-01-03', '{"products_ingested":10}'),
      ('merch_1', 'shopify', 'completed', '2025-01-19', '{"products_ingested":1}'),
      ('merch_4', 'shopify', 'completed', '2025-01-01', '{"products_ingested":1}'),
      ('merch_4', 'shopify', 'failed', '2025-01-03', '{"products_ingested":2}'),
      ('merch_4', 'shopify', 'pending', NULL, '{}'),
      ('merch_4', 'shopify', 'completed', '2025-01-03', '{"products_ingested":0}'),
      ('merch_4', 'wix', 'completed', '2025-01-03', '{"products_ingested":1}'),
      ('merch_4', 'shopify', 'completed', '2025-01-08', '{"products_ingested":1}'),
      ('merch_6', 'shopify', 'completed', '2025-01-14 22:59:59', '{"products_ingested":1}');
    INSERT INTO writer_audit_log VALUES
      ('universal_product_sync', 'universal_product_sync:merch_2:wix', '2025-01-03', 1, NULL),
      ('shopify_products_sync', 'shopify_products_sync:merch_3:2025-01-03T10:20:00.123', '2025-01-03', 1, NULL),
      ('shopify_products_sync', 'shopify_products_sync:merchX4:2025-01-03T10:20:00', '2025-01-03', 1, NULL),
      ('universal_product_sync', 'universal_product_sync:merch_4:shopify', '2025-01-03', 0, NULL),
      ('universal_product_sync', 'universal_product_sync:merch_4:shopify', '2025-01-03', 1, 'dry-run');
    INSERT INTO merchant_audit_runs VALUES
      ('merch_1', 'merchant_url', 'completed', '2025-01-02', '2025-01-02'),
      ('merch_5', 'merchant_url', 'succeeded', '2025-01-01', '2025-01-02'),
      ('merch_5', 'merchant_url', 'succeeded', '2025-01-02', '2025-01-03'),
      ('merch_4', 'merchant_url', 'failed', '2025-01-01', '2025-01-02'),
      ('merch_4', 'merchant_url', 'succeeded', '2025-01-01', '2025-01-08'),
      ('merch_4', 'merchant', 'succeeded', '2025-01-01', '2025-01-02');
  `);
  const report = (start, end) => JSON.parse(run('psql', [
    ...db, '-v', `start=${start}`, '-v', `end=${end}`, '-f', resolve('scripts/merchant-activation.sql'),
  ]));
  assert.deepEqual(report('2025-01-01', '2025-01-08'), {
    start: '2025-01-01', end: '2025-01-08', newAccounts: 6, connected: 5, synced: 4, diagnostics: 2,
  });
  assert.deepEqual(report('2024-12-01', '2024-12-02'), {
    start: '2024-12-01', end: '2024-12-02', newAccounts: 0, connected: 0, synced: 0, diagnostics: 0,
  });
  // A later Shopify claim keeps the original connection and onboarding date.
  run('psql', db, "INSERT INTO users VALUES ('unclaimed', 'merchant');");
  assert.deepEqual(report('2025-01-01', '2025-01-08'), {
    start: '2025-01-01', end: '2025-01-08', newAccounts: 7, connected: 6, synced: 4, diagnostics: 2,
  });
  for (const end of ['2025-01-01', '2024-12-31', '2099-12-31', '2025-01-08 00:00']) {
    assert.throws(() => report('2025-01-01', end), /Expected ISO dates/);
  }
});
