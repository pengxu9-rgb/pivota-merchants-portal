import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import test from 'node:test';
import { checkpoints, weekly } from '../scripts/merchant-activation.mjs';

const cli = resolve('scripts/merchant-activation.mjs');
const counts = { newAccounts: 4, connected: 3, synced: 2, diagnostics: 1, connected24h: 2, synced24h: 1 };

test('weekly export queries just the requested signup week, even on a late catch-up', () => {
  const start = '2026-12-27';
  const end = '2027-01-03';
  const mature = Date.parse('2027-01-10T00:00:00Z');
  assert.throws(() => weekly(start, mature - 1, assert.fail), /14 days/);
  for (const now of [mature, Date.parse('2027-04-01')]) {
    const calls = [];
    const row = weekly(start, now, (from, to) => {
      calls.push([from, to]);
      return { start: from, end: to, ...counts, merchant_id: 'never exported' };
    });
    assert.deepEqual(calls, [[start, end]]);
    assert.deepEqual(row, { start, end, ...counts });
  }
});

test('each UTC checkpoint waits for seven full days after the signup week', () => {
  const baseline = '2024-02-22';
  const expected = [
    { start: baseline, end: '2024-02-29', ...counts },
    { start: '2024-03-07', end: '2024-03-14', ...counts },
    { start: '2024-03-21', end: '2024-03-28', ...counts },
  ];
  for (const [day, mature] of [['2024-03-07', 1], ['2024-03-21', 2], ['2024-04-04', 3]]) {
    for (const ms of [-1, 0]) {
      const read = [];
      const query = (start, end) => {
        read.push(start);
        return { start, end, ...counts, extra: 'never exported' };
      };
      const ready = expected.slice(0, mature + ms);
      const run = () => checkpoints(baseline, Date.parse(day) + ms, query);
      if (!ready.length) assert.throws(run, /14 days/);
      else assert.deepEqual(run(), { baseline, cohorts: ready });
      assert.deepEqual(read, ready.map(row => row.start));
    }
  }
});

test('rejects invalid dates, failed snapshots and inconsistent counts', () => {
  const now = Date.parse('2025-04-01');
  for (const bad of ['2025-02-29', '2025-01-01T00:00:00Z', '2025-01-1', '2025-01-01;']) {
    assert.throws(() => checkpoints(bad, now, assert.fail), /baseline date/);
    assert.throws(() => weekly(bad, now, assert.fail), /date/);
  }
  for (const invalid of [{ start: '2025-01-02' }, { newAccounts: -1 }, { diagnostics: 5 },
    { connected: 1 }, { connected24h: 4 }, { connected24h: 0 }, { synced: 0 },
    { synced24h: 0.5 }, { synced24h: undefined }]) {
    for (const run of [weekly, checkpoints]) {
      assert.throws(() => run('2025-01-01', now, (start, end) => ({
        start, end, ...counts, ...invalid,
      })), /aggregate/);
    }
  }
  assert.throws(() => checkpoints('2025-01-01', now, (start, end) => {
    if (start === '2025-01-15') throw new Error('unavailable');
    return { start, end, ...counts };
  }), /unavailable/);
});

test('CLI suppresses child diagnostics and partial output on failure', t => {
  const dir = mkdtempSync('/tmp/merchant-cli-');
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  writeFileSync(join(dir, 'psql'), `#!/bin/sh
    case "$*" in
      *start=2025-01-01*) echo '${JSON.stringify({ start: '2025-01-01', end: '2025-01-08', ...counts })}' ;;
      *) echo 'private fixture details' >&2; exit 1 ;;
    esac
  `, { mode: 0o700 });
  for (const [args, service] of [
    [['--checkpoints', '2025-01-01'], 'fixture'],
    [['--week', '2025-01-15'], 'fixture'],
    [['--week', '2025-01-01'], ' '],
    [['--week', '2025-01-01', 'extra'], 'fixture'],
    [['--unknown', '2025-01-01'], 'fixture'],
  ]) {
    const result = spawnSync(process.execPath, [cli, ...args], {
      env: { PATH: dir, PGSERVICE: service }, encoding: 'utf8',
    });
    assert.equal(result.status, 1);
    assert.equal(result.stdout, '');
    assert.match(result.stderr, /Export unavailable/);
    assert.doesNotMatch(result.stderr, /private fixture/);
  }
});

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
      ('next', '2025-01-08', 'approved', false),
      ('early', '2025-01-15 22:00', 'approved', false),
      ('exact', '2025-01-21 23:00', 'approved', false),
      ('queued', '2025-01-21 22:00', 'approved', false);
    INSERT INTO users
      SELECT merchant_id, 'merchant' FROM merchant_onboarding
      WHERE merchant_id NOT IN ('unclaimed', 'staff_only');
    INSERT INTO users VALUES ('merch_1', 'merchant'), ('staff_only', 'employee');
    INSERT INTO merchant_stores VALUES
      ('unclaimed', 'shopify', '2025-01-01'),
      ('merch_1', 'shopify', '2025-01-02'), ('merch_1', 'wix', '2025-01-03'),
      ('merch_2', 'wix', '2025-01-02'), ('merch_3', 'shopify', '2025-01-02'),
      ('merch_4', 'shopify', '2025-01-02'), ('merch_5', 'custom', '2025-01-02'),
      ('merch_5', 'wix', '2025-01-08'), ('merch_6', 'shopify', '2025-01-09'),
      ('early', 'wix', '2025-01-15 22:00'), ('early', 'shopify', '2025-01-15 23:00'),
      ('exact', 'shopify', '2025-01-22'), ('queued', 'shopify', '2025-01-22');
    INSERT INTO catalog_sync_jobs VALUES
      ('merch_1', 'shopify', 'completed', '2025-01-03', '{"products_ingested":10}'),
      ('merch_1', 'shopify', 'completed', '2025-01-19', '{"products_ingested":1}'),
      ('merch_4', 'shopify', 'completed', '2025-01-01', '{"products_ingested":1}'),
      ('merch_4', 'shopify', 'failed', '2025-01-03', '{"products_ingested":2}'),
      ('merch_4', 'shopify', 'pending', NULL, '{}'),
      ('merch_4', 'shopify', 'completed', '2025-01-03', '{"products_ingested":0}'),
      ('merch_4', 'wix', 'completed', '2025-01-03', '{"products_ingested":1}'),
      ('merch_4', 'shopify', 'completed', '2025-01-08', '{"products_ingested":1}'),
      ('merch_6', 'shopify', 'completed', '2025-01-14 22:59:59', '{"products_ingested":1}'),
      ('early', 'shopify', 'completed', '2025-01-17', '{"products_ingested":5}'),
      ('exact', 'shopify', 'completed', '2025-01-22 23:00', '{"products_ingested":1}'),
      ('queued', 'shopify', 'pending', NULL, '{}');
    INSERT INTO writer_audit_log VALUES
      ('universal_product_sync', 'universal_product_sync:merch_2:wix', '2025-01-03', 1, NULL),
      ('shopify_products_sync', 'shopify_products_sync:merch_3:2025-01-03T10:20:00.123', '2025-01-03', 1, NULL),
      ('shopify_products_sync', 'shopify_products_sync:merchX4:2025-01-03T10:20:00', '2025-01-03', 1, NULL),
      ('universal_product_sync', 'universal_product_sync:merch_4:shopify', '2025-01-03', 0, NULL),
      ('universal_product_sync', 'universal_product_sync:merch_4:shopify', '2025-01-03', 1, 'dry-run'),
      ('universal_product_sync', 'universal_product_sync:early:wix', '2025-01-16 21:59:59.999999', 1, NULL);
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
  const config = join(dir, 'pg_service.conf');
  writeFileSync(config, `[local_fixture]\nhost=${dir}\nuser=fixture\ndbname=postgres\n`);
  const exportJson = (mode, start) => JSON.parse(execFileSync(process.execPath, [cli, mode, start], {
    env: { ...env, PATH: bin, PGSERVICEFILE: config, PGSERVICE: 'local_fixture' }, encoding: 'utf8',
  }));
  const output = exportJson('--checkpoints', '2025-01-01');
  assert.deepEqual(output, {
    baseline: '2025-01-01',
    cohorts: [
      { start: '2025-01-01', end: '2025-01-08', newAccounts: 6, connected: 5, synced: 4,
        diagnostics: 2, connected24h: 0, synced24h: 0 },
      { start: '2025-01-15', end: '2025-01-22', newAccounts: 3, connected: 3, synced: 2,
        diagnostics: 0, connected24h: 3, synced24h: 1 },
      { start: '2025-01-29', end: '2025-02-05', newAccounts: 0, connected: 0, synced: 0,
        diagnostics: 0, connected24h: 0, synced24h: 0 },
    ],
  });
  for (const row of output.cohorts) {
    assert.deepEqual(exportJson('--week', row.start), row);
  }
  // A later Shopify claim keeps the original connection and onboarding date.
  run('psql', db, "INSERT INTO users VALUES ('unclaimed', 'merchant');");
  assert.deepEqual(report('2025-01-01', '2025-01-08'), {
    start: '2025-01-01', end: '2025-01-08', newAccounts: 7, connected: 6, synced: 4, diagnostics: 2,
  });
  for (const end of ['2025-01-01', '2024-12-31', '2099-12-31', '2025-01-08 00:00']) {
    assert.throws(() => report('2025-01-01', end), /Expected ISO dates/);
  }
});
