'use client';

/**
 * Auto sign-in after a Shopify App Store install.
 *
 * The OAuth callback hands us a one-time session code (5 min). We trade it at
 * POST /integrations/shopify/session for a 1-hour merchant session with no user account
 * behind it, and keep the claim token for the dashboard's "Finish setup" banner. The store
 * stays unclaimed until the installer finishes setup, so reopening Pivota from the Shopify
 * admin always signs them in again.
 *
 * If this browser already holds a live session for ANOTHER merchant, we ask before replacing
 * it: an install link can be sent by someone else, for a store that is not yours. The code is
 * spent only on "Switch". Any failure falls back to the account-setup form.
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import { API_CONFIG } from '@/lib/config';
import { claimFormHref, needsSwitchConfirm, saveInstallSetup } from '@/lib/install-session';

const btn: CSSProperties = {
  display: 'inline-block',
  marginTop: 14,
  padding: '12px 26px',
  borderRadius: 999,
  background: '#7c6ce0',
  color: '#ffffff',
  fontWeight: 600,
  textDecoration: 'none',
  border: 'none',
  cursor: 'pointer',
  font: 'inherit',
};
const btnQuiet: CSSProperties = {
  ...btn,
  background: '#ffffff',
  color: '#3b3f4a',
  border: '1px solid #d6d3cc',
  marginLeft: 10,
};
const muted: CSSProperties = { fontSize: 14, color: '#6b7280', margin: '18px 0 0' };
const prompt: CSSProperties = { margin: '14px 0 0', color: '#1b1d24', fontWeight: 600 };

type Phase = 'checking' | 'confirm' | 'exchanging' | 'failed' | 'stayed';

export default function AutoSessionExchange({
  sessionCode,
  claimToken,
  merchantId,
  shop,
}: {
  sessionCode: string;
  claimToken?: string;
  merchantId?: string;
  shop?: string;
}) {
  const [phase, setPhase] = useState<Phase>('checking');
  const [message, setMessage] = useState('');
  // The code is single-use. A one-shot guard keeps React StrictMode's dev double-invoke from
  // spending it on a request whose answer is then thrown away. No cancel flag: cancelling the
  // only in-flight exchange would strand a code the backend has already spent.
  const startedRef = useRef(false);

  const exchange = useCallback(async () => {
    if (startedRef.current) return;
    startedRef.current = true;
    setPhase('exchanging');
    try {
      const res = await fetch(`${API_CONFIG.BASE_URL}/integrations/shopify/session`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ session_code: sessionCode }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.token) {
        if (typeof data?.detail === 'string') setMessage(data.detail);
        throw new Error('exchange_failed');
      }
      // The same keys the normal login writes.
      localStorage.setItem('merchant_token', data.token);
      localStorage.setItem('merchant_user', JSON.stringify(data.user ?? {}));
      localStorage.setItem('merchant_id', data.user?.merchant_id ?? '');
      if (claimToken) {
        saveInstallSetup({ claimToken, shop: shop || data.shop_domain || '' });
      }
      // replace(): the code leaves the history with this page.
      window.location.replace('/dashboard');
    } catch {
      setPhase('failed');
    }
  }, [sessionCode, claimToken, shop]);

  useEffect(() => {
    if (phase !== 'checking') return;
    let existing: string | null = null;
    try {
      existing = localStorage.getItem('merchant_token');
    } catch {
      existing = null;
    }
    if (needsSwitchConfirm(existing, merchantId)) {
      setPhase('confirm');
      return;
    }
    void exchange();
  }, [phase, merchantId, exchange]);

  const setupHref = claimToken ? claimFormHref({ claimToken, shop: shop || '' }) : '/login';
  const shopLabel = shop || 'this store';

  if (phase === 'confirm') {
    return (
      <>
        <p style={prompt}>
          You&rsquo;re signed in to another Pivota account. Switch to {shopLabel}?
        </p>
        <div>
          <button type="button" style={btn} onClick={() => void exchange()}>
            Switch
          </button>
          <button type="button" style={btnQuiet} onClick={() => setPhase('stayed')}>
            Stay
          </button>
        </div>
      </>
    );
  }

  if (phase === 'stayed') {
    return (
      <>
        <a href="/dashboard" style={btn}>
          Back to your dashboard
        </a>
        <p style={muted}>You stayed signed in to your current account.</p>
      </>
    );
  }

  if (phase === 'failed') {
    return (
      <>
        <a href={setupHref} style={btn}>
          {claimToken ? 'Set up your Pivota account' : 'Sign in'}
        </a>
        <p style={muted}>
          {message || 'We couldn’t sign you in automatically. Continue to finish setup.'}
        </p>
      </>
    );
  }

  return (
    <p style={muted} aria-live="polite">
      Signing you in&hellip;
    </p>
  );
}
