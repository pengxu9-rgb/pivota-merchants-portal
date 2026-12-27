// Operator-only. Use the existing read-only weekly query and emit aggregates only.
import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const week = 7 * 24 * 60 * 60 * 1000;
const isoDay = ms => new Date(ms).toISOString().slice(0, 10);
const sql = fileURLToPath(new URL('./merchant-activation.sql', import.meta.url));

function readWeek(start, end) {
  if (!process.env.PGSERVICE?.trim()) throw new Error('Expected a read-only PGSERVICE');
  const result = execFileSync('psql', [
    '-XqAtw', '-v', 'ON_ERROR_STOP=1', '-v', 'include_first_day=1',
    '-v', `start=${start}`, '-v', `end=${end}`, '-f', sql,
  ], { encoding: 'utf8', timeout: 75_000, stdio: 'pipe' });
  return JSON.parse(result);
}

function readCohorts(baseline, offsets, now, query) {
  const first = Date.parse(baseline);
  if (!/^\d{4}-\d\d-\d\d$/.test(baseline) || !Number.isFinite(first) ||
      baseline.startsWith('0000') || isoDay(first) !== baseline) {
    throw new Error('Expected a UTC baseline date in YYYY-MM-DD format');
  }
  const cohorts = [];
  for (const offset of offsets) {
    const from = first + offset * week;
    // Include the entire signup week plus the final registration's seven days.
    if (now < from + 2 * week) break;
    const start = isoDay(from);
    const end = isoDay(from + week);
    const row = query(start, end);
    const { newAccounts, connected, synced, diagnostics, connected24h, synced24h } = row;
    const counts = { newAccounts, connected, synced, diagnostics, connected24h, synced24h };
    if (row.start !== start || row.end !== end ||
        !Object.values(counts).every(n => Number.isSafeInteger(n) && n >= 0) ||
        connected > newAccounts || synced > connected || diagnostics > newAccounts ||
        connected24h > connected || synced24h > connected24h || synced24h > synced) {
      throw new Error('Unexpected merchant activation aggregate');
    }
    cohorts.push({ start, end, ...counts });
  }
  if (!cohorts.length) throw new Error('Baseline must be at least 14 days old');
  return cohorts;
}

export function checkpoints(baseline, now = Date.now(), query = readWeek) {
  return { baseline, cohorts: readCohorts(baseline, [0, 2, 4], now, query) };
}

export function weekly(start, now = Date.now(), query = readWeek) {
  return readCohorts(start, [0], now, query)[0];
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const [, , mode, start] = process.argv;
    if (process.argv.length !== 4 || !['--checkpoints', '--week'].includes(mode)) throw new Error();
    console.log(JSON.stringify(mode === '--week' ? weekly(start) : checkpoints(start)));
  } catch {
    // psql diagnostics and malformed input may include connection or account details.
    console.error('Export unavailable. Use node scripts/merchant-activation.mjs (--week|--checkpoints) YYYY-MM-DD with a start date at least 14 days old. Check read-only PGSERVICE and docs/merchant-activation.md.');
    process.exitCode = 1;
  }
}
