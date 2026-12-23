import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Read as text: the catalog imports its neighbours without extensions, which Node cannot resolve.
const catalog = readFileSync(new URL('../lib/i18n/merchant-portal.ts', import.meta.url), 'utf8');
const texts = (key) => [...catalog.matchAll(new RegExp(`"${key.replaceAll('.', '\\.')}": "(.*)",`, 'g'))].map((m) => m[1]);

test('the show/hide password button names its field in every language', () => {
  const languages = texts('auth.login.forgotPassword').length;
  const all = [...texts('auth.password.show'), ...texts('auth.password.hide')];
  assert.equal(languages, 6);
  assert.equal(all.length, languages * 2);
  assert.equal(new Set(all).size, all.length);
  for (const text of all) assert.match(text, /\{label\}/);
});
