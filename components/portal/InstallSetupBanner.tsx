'use client';

/**
 * "Finish setup" banner for a Shopify install session (no user account yet).
 *
 * Shown only while the current token is an install session. It links to the existing claim
 * form while the claim token from the install still works; after that, reopening Pivota from
 * the Shopify admin signs the installer in again with fresh links.
 */

import { useEffect, useState } from 'react';
import {
  claimFormHref,
  claimTokenUsable,
  isInstallSessionToken,
  loadInstallSetup,
  type InstallSetup,
} from '@/lib/install-session';

type View = { kind: 'hidden' } | { kind: 'link'; setup: InstallSetup } | { kind: 'reopen' };

export function InstallSetupBanner() {
  const [view, setView] = useState<View>({ kind: 'hidden' });

  useEffect(() => {
    let token: string | null = null;
    try {
      token = localStorage.getItem('merchant_token');
    } catch {
      token = null;
    }
    if (!isInstallSessionToken(token)) {
      setView({ kind: 'hidden' });
      return;
    }
    const setup = loadInstallSetup();
    setView(setup && claimTokenUsable(setup.claimToken) ? { kind: 'link', setup } : { kind: 'reopen' });
  }, []);

  if (view.kind === 'hidden') return null;

  return (
    <div
      role="status"
      className="mb-4 flex flex-col gap-2 rounded-xl border border-[color:var(--merchant-line-strong)] bg-[color:var(--merchant-panel,#fff)] px-4 py-3 text-sm text-[color:var(--merchant-ink)] sm:flex-row sm:items-center sm:justify-between"
    >
      <p className="m-0">
        <span className="font-semibold">Finish setting up your account.</span>{' '}
        Add an email and password so you can sign in from anywhere. Until then, payouts, API keys
        and account settings stay locked.
        {view.kind === 'reopen'
          ? ' Your setup link has expired: open Pivota again from your Shopify admin to get a new one.'
          : null}
      </p>
      {view.kind === 'link' ? (
        <a
          href={claimFormHref(view.setup)}
          className="inline-flex shrink-0 items-center justify-center rounded-full bg-[color:var(--merchant-brand)] px-4 py-2 font-semibold text-white no-underline"
        >
          Finish setup
        </a>
      ) : null}
    </div>
  );
}
