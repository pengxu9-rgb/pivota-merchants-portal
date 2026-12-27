import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, FileText } from "lucide-react";
import { FEATURE_FLAGS } from "@/lib/config";
import {
  guideUrl, markdownUrl, merchantSections, productLink, related, reviewDate, reviewed, summary, title,
} from "@/lib/merchant-guide";
import { CopyGuideUrl } from "./CopyGuideUrl";

export const metadata: Metadata = {
  title: `${title} | Pivota Merchant Portal`,
  description: "Start with a product URL, check a variant, connect your catalog and learn how buyer-approved orders and partner commissions work with Pivota.",
  alternates: { canonical: guideUrl, types: { "text/markdown": markdownUrl } },
};

function Resources({ links }: { links: typeof related }) {
  return (
    <ul className="flex flex-wrap gap-x-5 gap-y-2 text-sm font-medium">
      {links.map(({ label, href }) => (
        <li key={href}>
          <a className="inline-flex items-center gap-1 text-rv-accent underline-offset-4 hover:underline" href={href}>
            {label} <ArrowUpRight size={15} aria-hidden />
          </a>
        </li>
      ))}
    </ul>
  );
}

export default function MerchantGuidePage() {
  const sections = merchantSections(FEATURE_FLAGS.RECOVERY_V2);

  return (
    <div lang="en" className="min-h-screen bg-rv-surface font-rv-sans text-rv-ink">
      <header className="border-b border-rv-line">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-5 py-4 sm:px-10">
          <a href="https://pivota.cc/" className="inline-flex items-center gap-2">
            <span className="pv-logo pv-logo--gradient" aria-hidden />
            <span className="text-xl font-semibold tracking-tight">Pivota</span>
            <span className="hidden border-l border-rv-line pl-3 text-sm text-rv-muted sm:ml-1 sm:block">Merchant Portal</span>
          </a>
          <div className="flex items-center gap-4 text-sm font-medium">
            <Link href="/login" className="hover:text-rv-accent">Sign in</Link>
            <Link href="/signup" className="rounded-rv-control bg-rv-accent px-3 py-2 text-white hover:bg-rv-accent-hover">
              Get started
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-5 pb-16 sm:px-10">
        <div className="border-b border-rv-line py-10 sm:py-14">
          <p className="mb-4 text-sm font-medium text-rv-accent">Merchant guide</p>
          <h1 className="max-w-3xl text-balance text-4xl font-semibold leading-tight tracking-[-0.04em] sm:text-5xl sm:leading-[1.1]">
            {title} with Pivota
          </h1>
          <p className="mt-5 max-w-3xl text-[17px] leading-7 text-[color:var(--ink-soft)]">{summary}</p>
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <a
              href={productLink.href}
              className="inline-flex items-center gap-2 rounded-rv-control bg-rv-accent px-3 py-2 text-sm font-medium text-white hover:bg-rv-accent-hover"
            >
              {productLink.label} <ArrowUpRight size={15} aria-hidden />
            </a>
            <a
              href="/agents.md"
              className="inline-flex items-center gap-2 rounded-rv-control bg-rv-accent-selected px-3 py-2 text-sm font-medium text-rv-accent hover:text-rv-accent-hover"
            >
              <FileText size={16} aria-hidden /> Read as Markdown
            </a>
            <CopyGuideUrl url={markdownUrl} />
            <p className="w-full text-xs text-rv-muted sm:ml-2 sm:w-auto">
              Last reviewed <time dateTime={reviewed}>{reviewDate}</time>
            </p>
          </div>
        </div>

        <div className="grid gap-8 pt-9 lg:grid-cols-[15rem_1fr] lg:gap-16 lg:pt-12">
          <nav aria-label="On this page" className="self-start lg:sticky lg:top-8">
            <h2 className="mb-3 font-semibold">On this page</h2>
            <ol className="space-y-3 text-sm">
              {sections.map(({ id, topic }, index) => (
                <li key={id}>
                  <a className="flex gap-3 text-[color:var(--ink-soft)] hover:text-rv-accent" href={`#${id}`}>
                    <span className="font-rv-mono text-rv-muted" aria-hidden>{String(index + 1).padStart(2, "0")}</span>
                    {topic}
                  </a>
                </li>
              ))}
            </ol>
          </nav>
          <div className="max-w-3xl divide-y divide-rv-line text-base leading-7 text-[color:var(--ink-soft)]">
            {sections.map(({ id, heading, overview, paragraphs, steps, example, notes, resources }) => (
              <section key={id} id={id} className="scroll-mt-8 space-y-4 py-9 first:pt-0">
                <h2 className="text-2xl font-semibold tracking-tight text-rv-ink">{heading}</h2>
                {overview && <p>{overview}</p>}
                {paragraphs?.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
                {steps && (
                  <ol className="list-decimal space-y-3 pl-5 marker:font-semibold marker:text-rv-accent">
                    {steps.map((step) => <li className="pl-2" key={step}>{step}</li>)}
                  </ol>
                )}
                {example && (
                  <aside className="rounded-rv-control bg-rv-surface-muted px-5 py-4 text-[15px] leading-6">
                    <h3 className="mb-3 font-semibold text-rv-ink">{example.title}</h3>
                    <dl className="space-y-3">
                      {example.rows.map(({ label, detail }) => (
                        <div key={label} className="sm:grid sm:grid-cols-[4rem_1fr] sm:gap-3">
                          <dt className="font-semibold text-rv-accent">{label}</dt>
                          <dd className="[overflow-wrap:anywhere]">{detail}</dd>
                        </div>
                      ))}
                    </dl>
                  </aside>
                )}
                {notes?.map((note) => <p key={note}>{note}</p>)}
                <Resources links={resources} />
              </section>
            ))}
            <section className="space-y-4 pt-8">
              <h2 className="font-semibold text-rv-ink">Related guides</h2>
              <Resources links={related} />
            </section>
          </div>
        </div>
      </main>
    </div>
  );
}
