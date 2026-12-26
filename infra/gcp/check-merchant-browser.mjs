import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { chromium } from 'playwright-core';

const [origin, buildId] = process.argv.slice(2);
assert.ok(['https://merchant-candidate.pivota.cc', 'https://merchant.pivota.cc'].includes(origin),
  'Expected the merchant candidate or production origin');
assert.ok(buildId && /^[\w-]+$/.test(buildId), 'Expected the image’s .next/BUILD_ID');

const browser = await chromium.launch({ channel: 'chrome', headless: true });
try {
  const page = await browser.newPage({ baseURL: origin, serviceWorkers: 'block' });
  page.setDefaultTimeout(15_000);
  // Never submit a form or send traffic to external services during acceptance.
  await page.route('**/*', route => {
    const request = route.request();
    return request.method() === 'GET' && new URL(request.url()).origin === origin
      ? route.continue() : route.abort();
  });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));

  async function visit(path) {
    const response = await page.goto(path, { waitUntil: 'domcontentloaded' });
    assert.equal(response.status(), 200, path);
    assert.equal(response.url(), origin + path);
    // Next.js truncates the ID and replaces hyphens to make its leading HTML
    // comment safe. Check the raw ID in the embedded flight payload too.
    const html = await response.text();
    const match = html.match(/^<!DOCTYPE html>\s*<!--([\w-]+)-->/i);
    assert.equal(match?.[1], buildId.slice(0, 24).replaceAll('-', '_'), `${path} served build ${match?.[1] ?? 'unknown'}, expected ${buildId}`);
    const payloadId = html.match(/\\"b\\":\\"([\w-]+)\\"/)?.[1];
    assert.equal(payloadId, buildId, path + ' served an unexpected build ID');
  }

  async function checkForm(passwordType) {
    for (const selector of ['input[type="email"]', `input[type="password"][autocomplete="${passwordType}"]`]) {
      const field = page.locator('form ' + selector).first();
      await field.waitFor();
      assert.ok(await field.isEditable(), `${selector} must be editable`);
    }
    const submit = page.locator('form button[type="submit"]');
    await submit.waitFor();
    assert.ok(await submit.isEnabled(), 'Submit button must be enabled');
  }

  await page.goto('/');
  await page.waitForURL(origin + '/login');
  await checkForm('current-password');
  await visit('/login');
  await checkForm('current-password');
  await page.locator('a[href="/signup"]:visible').first().waitFor();
  await visit('/signup');
  await checkForm('new-password');
  await page.locator('a[href="/login"]:visible').first().waitFor();
  console.log(`${origin} build ${buildId} passed the anonymous redirect, login and signup checks`);

  if (existsSync(new URL('../../app/agents.md/route.ts', import.meta.url))) {
    await visit('/agents');
    await page.locator('a[href="/agents.md"]').waitFor();
    const heading = await page.locator('main h1').innerText();
    for (const [path, type] of [['/agents.md', 'text/markdown'], ['/llms.txt', 'text/plain']]) {
      const response = await page.request.get(path, { maxRedirects: 0 });
      assert.equal(response.status(), 200, path);
      assert.equal(response.headers()['content-type']?.split(';')[0], type, path);
      const text = await response.text();
      if (path === '/agents.md') assert.equal(text.split('\n')[0], '# ' + heading);
      else assert.ok(text.includes('(https://merchant.pivota.cc/agents.md)'), 'Missing merchant guide in llms.txt');
    }
    console.log(`${origin} passed the public HTML, Markdown and discovery checks`);
  }
  assert.deepEqual(errors, [], 'Uncaught browser errors');
} finally {
  await browser.close();
}
