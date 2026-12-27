// Exercise the same server render as a signed-out reader, without browser JS.
module.exports = ({ check, render, h, text, assert }) => {
  const guide = require('@/lib/merchant-guide');
  const { default: Page, metadata } = require('@/app/agents/page');
  const markdown = guide.guideMarkdown(guide.merchantSections(true));
  const origin = 'https://merchant.pivota.cc';

  check('merchant guide: HTML and Markdown cover the same instructions and links', () => {
    const html = render(h(Page));
    const plain = text(html);
    for (const line of markdown.split('\n').filter(Boolean)) {
      if (line.startsWith('- ')) {
        const [, label, href] = line.match(/^- \[(.+)\]\((https:\/\/.+)\)$/) ?? line.match(/^- (.+) <(https:\/\/.+)>$/);
        assert(html.includes(`href="${href}"`) && plain.includes(label), line);
      } else {
        const copy = line.replace(/^(?:#{1,3}|>|\d+\.) /, '').replace(/^\*\*(\w+)\*\* /, '$1 ');
        assert(plain.includes(copy), copy);
      }
    }
    assert.match(html, /href="\/agents\.md"/);
    assert(plain.includes('Copy guide URL'));
    assert.equal(metadata.alternates.canonical, origin + '/agents');
    assert.equal(metadata.alternates.types['text/markdown'], origin + '/agents.md');
    const md = require('@/app/agents.md/route').GET();
    assert.equal(md.headers.get('Content-Type'), 'text/markdown; charset=utf-8');
    assert.equal(md.headers.get('Link'), `<${origin}/agents>; rel="canonical"`);
  });

  const publicCopy = () => [
    guide.merchantIndex, markdown, guide.guideMarkdown(guide.merchantSections(false)), text(render(h(Page))),
  ];

  check('merchant guide: first walkthrough starts with an eligible product URL and follows a single buyer-approved order', () => {
    const html = render(h(Page));
    assert.match(html, /<main[^>]*>.*href="https:\/\/pivota\.cc\/developers\/first-call#product-link".*href="\/agents\.md"/s);
    assert.match(html, /<section[^>]+id="product-link"/);
    assert.match(html, /href="#product-link"/);
    for (const copy of publicCopy()) {
      const sequence = ['Start with a product URL from your store', 'prepare_purchase', 'After consent',
        'start_purchase', 'Whenever next_action.action_url appears', 'latest link unchanged with the buyer alone',
        'get_order', 'even if no link has appeared yet', 'Only completed confirms placement', 'SHOPLINE'];
      const positions = sequence.map(token => copy.indexOf(token));
      assert(positions.every((position, i) => position >= 0 && (i === 0 || positions[i - 1] < position)), positions);
      assert.match(copy, /directly to AgenPaz even if the item is outside Pivota’s catalog/);
      assert.match(copy, /Marketplace listings, short links and checkout URLs aren’t eligible/);
      assert.match(copy, /same buyer identity and session.*poll_after_seconds/);
      assert.match(copy, /sandbox key.*verified US test item in USD.*production access.*verified buyer.*supported merchant and market/);
      assert.match(copy, /Stripe.*Keep your existing checkout.*MerchPaz.*across stores.*AgenPaz/);
    }
  });

  check('merchant guide: distinguish catalog setup and listing coverage from checkout eligibility', () => {
    for (const copy of publicCopy()) {
      assert.match(copy, /Shopify, WooCommerce, Wix or BigCommerce directly in the merchant portal/);
      assert.match(copy, /Ask Pivota about catalog setup for SHOPLINE, Shoplazza or Cafe24/);
      assert.match(copy, /DHgate or Shopee.*confirm coverage for each listing.*eligibility separately/);
      assert.doesNotMatch(copy, /APAC|Asia Pacific|worldwide checkout/i);
    }
  });

  check('merchant guide: REST and webhook references are public and separate from AgenPaz polling', () => {
    for (const copy of publicCopy()) {
      assert.match(copy, /AgenPaz purchases, poll get_order over MCP in both sandbox and production.*no webhooks/);
      assert.match(copy, /REST order lookups and signed webhook events only for the separate checkout flows/);
    }
    for (const document of [guide.merchantIndex, markdown, guide.guideMarkdown(guide.merchantSections(false)), render(h(Page))]) {
      for (const path of ['reference/rest', 'reference/webhooks', 'reference/webhooks.json', 'developers/openapi.json']) {
        const url = 'https://developer.pivota.cc/' + path;
        assert(document.includes(`(${url})`) || document.includes(`<${url}>`) || document.includes(`href="${url}"`), url);
      }
      for (const path of ['first-call#product-link', 'first-call#checkout', 'merchpaz#cps']) {
        assert(document.includes('https://pivota.cc/developers/' + path), path);
      }
    }
  });

  check('merchant guide: platform and setup copy follow the available portal', () => {
    const { START_PLATFORMS } = require('@/components/recovery-v2/StartView');
    const { recoveryV2EnMessages } = require('@/lib/i18n/recovery-v2');
    for (const { label } of START_PLATFORMS) assert(markdown.includes(label), label);
    for (const key of ['recovery.start.links.title', 'recovery.start.connect.title', 'recovery.settings.storeManage', 'recovery.stores.sync']) {
      assert(markdown.includes(recoveryV2EnMessages[key]), key);
    }
    assert.match(markdown, /without syncing your catalog/);
    assert.match(markdown, /Only the buyer can approve/);
    const legacy = guide.guideMarkdown(guide.merchantSections(false));
    assert.match(legacy, /Integrations → Sales channels/);
    assert.doesNotMatch(legacy, /Manage store connections|Start with product links/);
  });

  check('merchant guide: login and signup link to the English guide before hydration', () => {
    for (const route of ['login', 'signup']) {
      const html = render(h(require(`@/app/${route}/page`).default));
      assert.match(html, /href="\/agents"/);
      assert.match(html, /hrefLang="en"/i);
    }
    const { SUPPORTED_PORTAL_LANGUAGES, translatePortalMessage } = require('@/lib/i18n/merchant-portal');
    const labels = SUPPORTED_PORTAL_LANGUAGES.map((lang) => translatePortalMessage(lang, 'auth.shell.agentGuide'));
    assert.equal(new Set(labels).size, SUPPORTED_PORTAL_LANGUAGES.length);
  });

  check('merchant guide: Shopify instructions match the portal’s custom app form', () => {
    const { default: ConnectStoreModal } = require('@/components/ConnectStoreModal');
    const { getIntegrationGuide } = require('@/lib/integration-guides');
    const { getStoreFormCopy } = require('@/lib/integration-form-copy');
    const form = render(h(ConnectStoreModal, { isOpen: true, initialPlatform: 'shopify', merchantId: 'example' }));
    assert.match(form, /mystore\.myshopify\.com/);
    assert.match(form, /Client ID/);
    assert.match(form, /Client Secret/);
    assert.match(form, /type="password"/);
    for (const v2 of [true, false]) {
      const copy = guide.guideMarkdown(guide.merchantSections(v2));
      assert.match(copy, /myshopify\.com.*custom app.*client ID.*secret/i);
      assert.match(copy, /chat or email/);
    }
    for (const lang of ['en', 'zh-CN']) {
      const setup = getIntegrationGuide(lang, 'shopify');
      const { customDescription, shopifyCredentialHelp } = getStoreFormCopy(lang);
      const instructions = [...setup.steps, ...(setup.optionalNotes ?? []), customDescription, shopifyCredentialHelp].join(' ');
      assert.match(instructions, /Dev Dashboard/);
      assert.match(instructions, /read_products/);
      assert.match(instructions, /Client ID.*Client Secret/);
      assert.doesNotMatch(instructions, /Develop apps|OAuth|write_orders|write_webhooks/);
    }
  });

  check('merchant guide: a Shopify merchant can verify the exact variant and keep checkout', () => {
    const html = render(h(Page));
    const href = origin + '/agents#shopify-variants';
    assert(guide.merchantIndex.includes(`](${href})`));
    assert(html.includes('id="shopify-variants"') && html.includes('href="#shopify-variants"'));
    assert.match(html, /<h3[^>]*>Shopify example with sample variant IDs<\/h3>/);
    for (const v2 of [true, false]) {
      const copy = guide.guideMarkdown(guide.merchantSections(v2));
      assert.match(copy, /AI agents and keep Shopify checkout\?\n\nYes\./);
      assert.match(copy, /successful sync confirms that Pivota imported catalog data/);
      assert.match(copy, /\*\*Before\*\* .*variant=301.*30 mL.*USD 24/);
      assert.match(copy, /\*\*Fix\*\* .*variant ID.*sync again/);
      assert.match(copy, /\*\*After\*\* .*variant=501.*50 mL.*USD 36.*stock/);
      assert.match(copy, /Does connecting a store enable automated checkout\?\n\nNo\./);
      // The illustrative paths must never send a shopper to a made-up product.
      assert.doesNotMatch(copy + html, /(?:href=["']|\]\()([^"')\n]*)\?variant=/);
    }
  });

  check('merchant guide: own-URL commission eligibility is conditional across public formats', () => {
    const legacy = guide.guideMarkdown(guide.merchantSections(false));
    for (const copy of [guide.merchantIndex, markdown, legacy]) {
      const intro = copy.split('\n## ')[0];
      assert.match(intro, /own product URLs to AgenPaz can qualify for commission without MerchPaz discovery/);
      assert.match(intro, /proposed stockout pilot/);
      assert.match(intro, /early access.*written agreement.*active merchant program.*seller, market and route/);
      assert.match(intro, /verified attribution.*catalog alone does not enroll/);
    }
    for (const copy of [guide.merchantIndex, markdown, legacy, text(render(h(Page)))]) {
      assert.match(copy, /selling store records the sale.*fulfillment.*returns and refunds/);
      assert.match(copy, /referring store can earn a separate commission/);
      assert.match(copy, /MerchPaz attributes qualifying sales.*separately from order confirmation/);
      assert.match(copy, /Returns and cancellations can reverse credit.*Sandbox orders earn nothing/);
      assert.match(copy, /direct product URL.*without a referral link.*does not carry over third-party affiliate tracking/);
      assert.match(copy, /approved link unchanged.*affiliate_url.*click alone earns nothing/);
      assert.match(copy, /agreement for your share of net commission, attribution window, payout timing and any minimum/);
      assert.match(copy, /overlapping claims.*count each qualifying sale once/);
      assert.match(copy, /disclose any commission alongside the offer/i);
    }
  });

  check('merchant guide: stockout pilot follows store setup and illustrates buyer choice', () => {
    const html = render(h(Page));
    assert.match(html, /href="#stockout-pilot"/);
    assert(html.indexOf('id="shopify-variants"') < html.indexOf('id="stockout-pilot"'));
    const pilot = html.match(/<section[^>]+id="stockout-pilot"[^>]*>(.*?)<\/section>/s)[1];
    const copy = text(pilot);
    assert.match(copy, /proposed stockout pilot.*50 mL serum.*approved seller/);
    assert.match(copy, /best fit even if it pays no commission/);
    assert.match(copy, /restock alert and the partner offer.*Only the buyer can approve/);
    assert.match(copy, /Never open a second checkout for a pending order/);
    assert.match(copy, /We may earn a commission.*See the partner offer.*Notify me when it’s back/);
    assert.match(copy, /Keep credentials and customer details private/);
    assert.deepEqual([...pilot.matchAll(/href="([^"]+)"/g)].map(match => match[1]), ['https://pivota.cc/#contact']);
    assert.doesNotMatch(pilot, /<(button|form)\b/);
  });

  check('merchant guide: discovery points to public resources only', () => {
    const index = require('@/app/llms.txt/route').GET();
    assert.equal(index.headers.get('Content-Type'), 'text/plain; charset=utf-8');
    assert(guide.merchantIndex.includes(`(${origin}/agents.md)`));
    assert(guide.merchantIndex.includes('(https://developer.pivota.cc/llms.txt)'));
    const sitemap = require('@/app/sitemap').default();
    assert.deepEqual(sitemap.map(({ url }) => url), [origin + '/agents', origin + '/privacy']);
    const robots = require('@/app/robots').default();
    assert.equal(robots.sitemap, origin + '/sitemap.xml');
    for (const path of ['/agents', '/agents.md', '/llms.txt']) assert(robots.rules.allow.includes(path));
    for (const path of ['/dashboard', '/share/', '/app/']) assert(robots.rules.disallow.includes(path));
    assert.doesNotMatch(guide.merchantIndex + markdown + render(h(Page)), /\/dashboard|\/share\/|\/app\/install|ak_(?:test|live)_|[?&](?:email|token|code)=/);
  });
};
