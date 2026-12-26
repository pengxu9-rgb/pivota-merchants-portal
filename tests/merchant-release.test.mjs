import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

// Exercise the real shell gates offline. Only bash, jq and the fakes below are on PATH.
function release(scenario, overrides = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'merchant-release-'));
  try {
    for (const command of ['bash', 'jq', 'awk']) {
      const path = spawnSync('which', [command], { encoding: 'utf8' }).stdout.trim();
      symlinkSync(path, join(dir, command));
    }
    const mock = (command, body) => writeFileSync(join(dir, command), `#!/bin/bash
set -eu
echo "${command} $*" >> "$LOG"
${body}
`, { mode: 0o755 });
    mock('gh', `
      if [[ $2 == */pulls ]]; then
        [[ $SCENARIO != direct ]] || { echo '[]'; exit; }
        echo '[{"merged_at":"2026-12-01","merge_commit_sha":"merged","base":{"ref":"main","repo":{"full_name":"org/portal"}}}]'
      elif [[ -e "$LOG.accepted" && $SCENARIO == stale ]]; then
        echo newer
      else
        echo merged
      fi`);
    mock('docker', `if [[ $1 == push ]]; then echo "merged: digest: $DIGEST size: 1000"; else echo next-build-id; fi`);
    mock('curl', `
      [[ $* == *"/manifests/$DIGEST" ]]
      if [[ $SCENARIO == index ]]; then
        printf '{"manifests":[{"platform":{"os":"linux","architecture":"amd64"},"digest":"%s"}]}' "$CHILD"
      elif [[ $SCENARIO == invalid ]]; then
        echo '{"manifests":[]}'
      else
        echo '{"config":{"digest":"config"}}'
      fi`);
    mock('sleep', 'exit 0');
    mock('node', `
      [[ $3 == next-build-id ]] || exit 1
      if [[ $2 == https://merchant-candidate.pivota.cc ]]; then
        [[ $SCENARIO != reject ]] || exit 1
        : > "$LOG.accepted"
      else
        [[ $2 == https://merchant.pivota.cc && $SCENARIO != unhealthy ]]
      fi`);
    mock('gcloud', `
      case "$*" in
        'auth print-access-token') echo stub ;;
        'auth configure-docker '*) exit 0 ;;
        'run deploy '*)
          if [[ $SCENARIO == index ]]; then DIGEST=$CHILD; fi
          [[ $* == *"--image $REPO@$DIGEST --no-traffic --tag candidate"* ]]
          : > "$LOG.staged" ;;
        'run revisions describe new '*)
          if [[ $SCENARIO == index ]]; then DIGEST=$CHILD; fi
          if [[ $SCENARIO == wrong-image ]]; then echo unrelated; else echo "$REPO@$DIGEST"; fi ;;
        'run services update-traffic '*)
          [[ -e "$LOG.accepted" && $* == *"--to-revisions new=100"* ]]
          : > "$LOG.promoted" ;;
        'run services describe '*)
          live=old
          candidate=old
          if [[ -e "$LOG.staged" ]]; then
            candidate=new
            if [[ $SCENARIO == moved ]]; then live=other; fi
          fi
          if [[ -e "$LOG.accepted" && $SCENARIO == replaced ]]; then candidate=other; fi
          if [[ -e "$LOG.promoted" && $SCENARIO != partial ]]; then live=new; fi
          printf '{"status":{"latestReadyRevisionName":"%s","traffic":[{"revisionName":"%s","percent":100},{"tag":"candidate","revisionName":"%s"}]}}' "$candidate" "$live" "$candidate" ;;
        *) exit 2 ;;
      esac`);
    const log = join(dir, 'commands');
    writeFileSync(log, '');
    const result = spawnSync('bash', ['infra/gcp/release.sh'], {
      encoding: 'utf8',
      env: {
        PATH: dir, LOG: log, SCENARIO: scenario, DIGEST: 'sha256:' + 'a'.repeat(64), CHILD: 'sha256:' + 'b'.repeat(64),
        REPO: 'example.invalid/portal', GITHUB_STEP_SUMMARY: join(dir, 'summary'),
        GITHUB_REF: 'refs/heads/main', GITHUB_EVENT_NAME: 'push', GITHUB_RUN_ATTEMPT: '1',
        GITHUB_REPOSITORY: 'org/portal', GITHUB_SHA: 'merged', ...overrides,
      },
    });
    return { ...result, commands: readFileSync(log, 'utf8') };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

test('release stages an immutable image, accepts the build, then checks live traffic and the public host', () => {
  const result = release('ok');
  assert.equal(result.status, 0, result.stdout + result.stderr);
  assert.match(result.commands, /run deploy .*--no-traffic[\s\S]+merchant-candidate\.pivota\.cc next-build-id[\s\S]+update-traffic .*new=100[\s\S]+merchant\.pivota\.cc next-build-id/);
});

test('release deploys the linux/amd64 child and rejects an ambiguous or missing child', () => {
  const index = release('index');
  assert.equal(index.status, 0, index.stdout + index.stderr);
  const invalid = release('invalid');
  assert.equal(invalid.status, 1);
  assert.doesNotMatch(invalid.commands, /run deploy/);
});

for (const [scenario, overrides] of Object.entries({
  direct: {}, 'wrong-commit': { GITHUB_SHA: 'another' }, 'wrong-branch': { GITHUB_REF: 'refs/heads/feature' },
  dispatch: { GITHUB_EVENT_NAME: 'workflow_dispatch' }, rerun: { GITHUB_RUN_ATTEMPT: '2' },
})) {
  test(`release rejects ${scenario} before staging`, () => {
    const result = release(scenario, overrides);
    assert.equal(result.status, 1);
    assert.doesNotMatch(result.commands, /gcloud/);
  });
}
for (const scenario of ['wrong-image', 'moved', 'reject', 'stale', 'replaced']) {
  test(`release stops before traffic shifts when candidate check fails (${scenario})`, () => {
    const result = release(scenario);
    assert.equal(result.status, 1);
    assert.match(result.commands, /run deploy/);
    assert.doesNotMatch(result.commands, /update-traffic/);
  });
}
for (const scenario of ['partial', 'unhealthy']) {
  test(`release reports a failed production check (${scenario})`, () => {
    const result = release(scenario);
    assert.equal(result.status, 1);
    assert.match(result.commands, /update-traffic/);
  });
}
