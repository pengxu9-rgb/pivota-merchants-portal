'use client';

import { useEffect } from 'react';
import { stripInstallSecretsInPlace } from '@/lib/install-session';

/** On mount, removes session_code / claim_token / token from the address bar. The page got
 * them from its server render already, so nothing that needs them reads the URL again. */
export function StripInstallSecrets() {
  useEffect(() => {
    try {
      stripInstallSecretsInPlace(window);
    } catch {
      // A browser that refuses replaceState keeps the URL; the code is still one-time.
    }
  }, []);
  return null;
}
