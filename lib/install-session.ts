/**
 * Shopify App Store install sessions.
 *
 * After an App Store install the backend redirects to /app/install/success with a one-time
 * `session_code` (5 min) and a `claim_token` (1 h). The portal trades the code at
 * POST /integrations/shopify/session for a 1-hour merchant session that has no user account
 * behind it (`install_session: true`). The claim token stays in sessionStorage so the dashboard
 * can offer "Finish setup" (the existing claim form) until it expires.
 *
 * Nothing here verifies a signature: the backend does. These helpers only read claims to decide
 * what to show.
 */

export const INSTALL_SETUP_KEY = 'pivota_install_setup';

export type InstallSetup = { claimToken: string; shop: string };

function b64urlJson(part: string): Record<string, unknown> | null {
  try {
    const b64 = part.replace(/-/g, '+').replace(/_/g, '/');
    const padded = b64 + '='.repeat((4 - (b64.length % 4)) % 4);
    const text =
      typeof atob === 'function' ? atob(padded) : Buffer.from(padded, 'base64').toString('binary');
    const bytes = Uint8Array.from(text, (c) => c.charCodeAt(0));
    const parsed = JSON.parse(new TextDecoder().decode(bytes));
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

/** Claims of a JWT (header.payload.signature), unverified. */
export function readJwtClaims(token: string | null | undefined): Record<string, unknown> | null {
  const parts = String(token || '').split('.');
  return parts.length === 3 ? b64urlJson(parts[1]) : null;
}

/** Payload of a backend claim token or session code (payload.signature), unverified. */
export function readSignedCodeClaims(code: string | null | undefined): Record<string, unknown> | null {
  const parts = String(code || '').split('.');
  return parts.length === 2 ? b64urlJson(parts[0]) : null;
}

function isLive(claims: Record<string, unknown> | null, nowSeconds: number): boolean {
  const exp = Number(claims?.exp);
  return Number.isFinite(exp) && exp > nowSeconds;
}

/**
 * The merchant an existing, unexpired portal session belongs to, or null when there is no
 * usable session. An expired token is no session: there is nothing to protect.
 */
export function liveSessionMerchantId(
  token: string | null | undefined,
  nowSeconds = Math.floor(Date.now() / 1000),
): string | null {
  const claims = readJwtClaims(token);
  if (!claims || !isLive(claims, nowSeconds)) return null;
  const merchantId = String(claims.merchant_id || '').trim();
  return merchantId || null;
}

/**
 * Whether trading the code would replace a session for ANOTHER merchant. Then the installer must
 * confirm first: someone could have sent them an install link for a store that is not theirs.
 */
export function needsSwitchConfirm(
  existingToken: string | null | undefined,
  installMerchantId: string | null | undefined,
  nowSeconds = Math.floor(Date.now() / 1000),
): boolean {
  const claims = readJwtClaims(existingToken);
  if (!claims || !isLive(claims, nowSeconds)) return false; // no live session: nothing to lose
  const current = String(claims.merchant_id || '').trim();
  const incoming = String(installMerchantId || '').trim();
  // Any live session that is not already this merchant's (another merchant, or a staff session
  // with no merchant_id) is only replaced after the installer says so.
  return !incoming || current !== incoming;
}

export function isInstallSessionToken(
  token: string | null | undefined,
  nowSeconds = Math.floor(Date.now() / 1000),
): boolean {
  const claims = readJwtClaims(token);
  return Boolean(claims && claims.install_session === true && isLive(claims, nowSeconds));
}

/** True while the stored claim token can still be used on the claim form. */
export function claimTokenUsable(
  claimToken: string | null | undefined,
  nowSeconds = Math.floor(Date.now() / 1000),
): boolean {
  return isLive(readSignedCodeClaims(claimToken), nowSeconds);
}

export function claimFormHref(setup: InstallSetup): string {
  return `/app/install/claim?token=${encodeURIComponent(setup.claimToken)}${
    setup.shop ? `&shop=${encodeURIComponent(setup.shop)}` : ''
  }`;
}

export function saveInstallSetup(setup: InstallSetup): void {
  try {
    sessionStorage.setItem(INSTALL_SETUP_KEY, JSON.stringify(setup));
  } catch {
    // Private mode or storage off: the banner then falls back to "reopen from Shopify admin".
  }
}

export function loadInstallSetup(): InstallSetup | null {
  try {
    const parsed = JSON.parse(sessionStorage.getItem(INSTALL_SETUP_KEY) || 'null');
    if (parsed && typeof parsed.claimToken === 'string') {
      return { claimToken: parsed.claimToken, shop: String(parsed.shop || '') };
    }
  } catch {
    // fall through
  }
  return null;
}
