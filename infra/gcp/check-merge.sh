#!/usr/bin/env bash
# Restrict releases to the exact commit GitHub recorded when merging a PR.
set -euo pipefail
[[ $GITHUB_EVENT_NAME == push && $GITHUB_REF == refs/heads/main && $GITHUB_RUN_ATTEMPT == 1 ]] ||
  { echo "::error::Expected an initial merge push on main"; exit 1; }
gh api "repos/$GITHUB_REPOSITORY/commits/$GITHUB_SHA/pulls" |
  jq -e --arg repo "$GITHUB_REPOSITORY" --arg sha "$GITHUB_SHA" '
    any(.[]; .merged_at != null and .base.ref == "main" and
      .base.repo.full_name == $repo and .merge_commit_sha == $sha)' >/dev/null ||
  { echo "::error::No merged PR for $GITHUB_SHA"; exit 1; }
tip=$(gh api "repos/$GITHUB_REPOSITORY/git/ref/heads/main" --jq .object.sha)
[[ $tip == "$GITHUB_SHA" ]] || { echo "::error::main moved to $tip"; exit 1; }
