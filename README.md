# Pivota Shopping AI

A beautiful, modern shopping assistant interface powered by AI.

## Features

- 🤖 AI-powered chat interface
- 🛍️ Product search and display
- 💳 Shopping cart management
- 📦 Order tracking
- 🎨 Beautiful gradient UI with Tailwind CSS

## Getting Started

```bash
# Install dependencies
npm install

# Run development server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser.

## Measuring store connections

The [merchant activation report](docs/merchant-activation.md) counts new accounts that connected a store and synced a catalog within seven days. Its [checkpoint export](docs/merchant-activation.md#compare-signup-weeks) also measures the first 24 hours for the baseline and the weeks starting two and four weeks later. Product-link checks have their own count.

## Deployment

This app (the merchant portal) serves [https://merchant.pivota.cc](https://merchant.pivota.cc) from the Cloud Run
service `merchants-portal` (GCP project `pivota-prod`, region `us-west1`). The Vercel project was disconnected
from Git on 2026-09-26 and serves nothing.

The **Build** workflow runs on pull requests and merges to `main`.

1. Build the runtime image and run the unit and render checks. Only a merged PR at the
   tip of `main` can enter the release job. It loads the image produced by that same run.
2. Stage the immutable image digest at [merchant-candidate.pivota.cc](https://merchant-candidate.pivota.cc)
   with zero production traffic. Check the revision, existing traffic split and Next.js build ID.
   Chrome must pass the anonymous browser checks before promotion.
3. Recheck the candidate, traffic and tip of `main`. Route 100% to that exact revision and
   repeat the browser and build-ID checks at [merchant.pivota.cc](https://merchant.pivota.cc).

A failed candidate check leaves the previous revision serving. If a release fails, including
after promotion, fix or revert the change in a new PR and merge it through the same workflow.
There is no manual promotion or SHA selector.

Build args and the `_CONSUMER_CAPTURE` opt-in live only in `infra/gcp/cloudbuild.yaml`;
`infra/gcp/docker-build-args.sh` feeds exactly those to the Actions builds. `Build` checks every PR.

Note: `agent.pivota.cc` is a different surface — the shopper-facing "Pivota Shopping AI" and canonical product pages (`agent.pivota.cc/products/sig_*`), not this portal.

## Tech Stack

- Next.js 15
- React 19
- TypeScript
- Tailwind CSS
- Lucide Icons

## Brand System

This app uses Pivota Brand Kit v2.0 from `public/pivota-brand/`. Treat `public/pivota-brand/CLAUDE.md` as the local source of truth for logo, favicon, color, and brand-token usage.
