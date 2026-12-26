#!/usr/bin/env bash
# Invoked only by the merge workflow. Never select a revision by tag alone.
set -euo pipefail
service=merchants-portal
location=(--project pivota-prod --region us-west1)
fail() { echo "::error::$*" >&2; exit 1; }
describe() {
  gcloud run services describe "$service" "${location[@]}" --format=json
}
serving() {
  jq -ce '[.status.traffic[] | select((.percent // 0) > 0) | {revisionName, percent}]
    | sort_by(.revisionName) | select((map(.percent) | add) == 100)'
}
candidate() {
  jq -er '.status as $s | [$s.traffic[] | select(.tag == "candidate") | .revisionName]
    | select(length == 1 and .[0] != null and .[0] == $s.latestReadyRevisionName) | .[0]'
}
accept() {
  # Allow load balancer propagation. Every attempt must see the new build ID.
  for attempt in 1 2 3 4 5 6; do
    if node infra/gcp/check-merchant-browser.mjs "$1" "$build_id"; then return 0; fi
    echo "Browser check failed on $1 (attempt $attempt)"
    sleep 10
  done
  fail "Browser acceptance failed on $1"
}

bash infra/gcp/check-merge.sh
build_id=$(docker run --rm --entrypoint cat "$REPO:$GITHUB_SHA" .next/BUILD_ID)
[[ "$build_id" =~ ^[a-zA-Z0-9_-]+$ ]] || fail 'Missing or invalid Next.js build ID'
# Resolve the digest returned by this push, never a mutable tag.
gcloud auth configure-docker us-west1-docker.pkg.dev --quiet
push_log=$(docker push "$REPO:$GITHUB_SHA")
pushed=$(awk '$2 == "digest:" {print $3}' <<<"$push_log")
image=$(bash infra/gcp/resolve-cloud-run-image.sh "$REPO" "$pushed")
before=$(describe | serving)
gcloud run deploy "$service" "${location[@]}" --image "$image" --no-traffic --tag candidate --quiet
staged=$(describe)
revision=$(candidate <<<"$staged") || fail 'Expected one ready candidate'
traffic=$(serving <<<"$staged")
[[ $traffic == "$before" ]] || fail "Production traffic changed during staging: $traffic"
jq -e --arg rev "$revision" 'all(.[]; .revisionName != $rev)' <<<"$traffic" >/dev/null ||
  fail 'Candidate already has traffic'
actual=$(gcloud run revisions describe "$revision" "${location[@]}" --format='value(spec.containers[0].image)')
[[ $actual == "$image" ]] || fail "Unexpected image for $revision: $actual"
echo "Checking $revision ($image) at 0% traffic"
accept https://merchant-candidate.pivota.cc

# A new merge or an intervening change must invalidate acceptance.
bash infra/gcp/check-merge.sh
current=$(describe)
[[ $(candidate <<<"$current") == "$revision" ]] || fail 'Candidate changed during acceptance'
[[ $(serving <<<"$current") == "$before" ]] || fail 'Production traffic changed during acceptance'
gcloud run services update-traffic "$service" "${location[@]}" --to-revisions "$revision=100" --quiet
describe | serving | jq -e --arg rev "$revision" 'all(.[]; .revisionName == $rev)' >/dev/null ||
  fail "$revision does not serve 100% of production"
accept https://merchant.pivota.cc
echo "Verified $GITHUB_SHA on $revision ($build_id) at 100% of merchant.pivota.cc" >> "$GITHUB_STEP_SUMMARY"
