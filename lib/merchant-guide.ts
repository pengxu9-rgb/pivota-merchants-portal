// Public content only. The HTML, Markdown and discovery index are statically
// generated without reading an account, an install session or a query string.
export const merchantOrigin = "https://merchant.pivota.cc";
export const guideUrl = `${merchantOrigin}/agents`;
export const markdownUrl = `${guideUrl}.md`;
export const indexUrl = `${merchantOrigin}/llms.txt`;
export const reviewed = "2026-12-27";
export const reviewDate = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "long",
  timeZone: "UTC",
}).format(new Date(reviewed));

export const title = "Connect your store to AI shopping agents";
export const summary =
  "Start with a product URL from your store. AgenPaz checks the variant and price, handles eligible purchases with buyer approval and tracks merchant confirmation. MerchPaz helps agents compare sellers for the same item.";
const productExample =
  "A shopper wants your 50 mL serum. An agent can bring your store’s product URL directly to AgenPaz even if the item is outside Pivota’s catalog. Marketplace listings, short links and checkout URLs aren’t eligible product pages.";
const productSteps = [
  "Call prepare_purchase to verify the 50 mL variant, price and eligibility for the buyer’s market. This check reserves nothing. If the item is ineligible, offer the store page before starting a purchase.",
  "Confirm the seller, variant, quantity, price and delivery address with the buyer. After consent, call start_purchase once and save the order_id. Whenever next_action.action_url appears, share the latest link unchanged with the buyer alone. They may need to add a card before approval.",
  "Poll get_order with that order_id and the same buyer identity and session even if no link has appeared yet. Follow poll_after_seconds and any reconciliation instructions. Only completed confirms placement. Never open a second checkout for a pending order.",
];
const testAndLaunch =
  "For a simulation, get a sandbox key, register a test buyer issuer and use a verified US test item in USD. A live purchase requires production access, a verified buyer and a supported merchant and market.";
const orderStatus =
  "For AgenPaz purchases, poll get_order over MCP in both sandbox and production. These purchases send no webhooks. Use REST order lookups and signed webhook events only for the separate checkout flows that support them.";
const existingCheckout =
  "Already using Stripe? Keep your existing checkout. If the 50 mL bottle sells out, try MerchPaz to compare price and delivery across stores for the exact variant. AgenPaz can handle an eligible purchase from the seller the buyer chooses.";
const catalogAccess =
  "Stores selling across markets can connect Shopify, WooCommerce, Wix or BigCommerce directly in the merchant portal. Ask Pivota about catalog setup for SHOPLINE, Shoplazza or Cafe24. For DHgate or Shopee, confirm coverage for each listing. Check purchase eligibility separately for the seller and destination market.";
const referralSummary =
  "Partners who bring their own product URLs to AgenPaz can qualify for commission without MerchPaz discovery. In the proposed stockout pilot, your store could refer a buyer to another seller. During early access, a written agreement and an active merchant program must cover the seller, market and route. Credit requires verified attribution. Connecting your catalog alone does not enroll you.";
const referralRoutes = [
  { label: "AgenPaz", detail: "Bring the seller’s direct product URL through your own integration. A qualifying sale can earn commission without a referral link. Standard AgenPaz checkout does not carry over third-party affiliate tracking." },
  { label: "Referral", detail: "For checkout at the selling store, send the buyer the approved link unchanged, including all tracking parameters in affiliate_url. A click alone earns nothing." },
];
const saleAndCommission =
  "The selling store records the sale and handles fulfillment, customer service, returns and refunds. The referring store can earn a separate commission. MerchPaz attributes qualifying sales. Pivota verifies the referral separately from order confirmation.";
const terms =
  "Check your agreement for your share of net commission, attribution window, payout timing and any minimum. Resolve overlapping claims with Pivota and count each qualifying sale once. Returns and cancellations can reverse credit. Sandbox orders earn nothing.";

type Resource = { label: string; href: string };
export const productLink = { label: "See the product URL example", href: "https://pivota.cc/developers/first-call#product-link" };
const links = {
  sandbox: { label: "Simulate checkout in the sandbox", href: "https://pivota.cc/developers/first-call#checkout" },
  commission: { label: "Commission rules for both routes", href: "https://pivota.cc/developers/merchpaz#cps" },
  guide: { label: "Merchant guide in Markdown", href: markdownUrl },
  variants: { label: "Fix a Shopify link that opens the wrong size", href: `${guideUrl}#shopify-variants` },
  shopify: { label: "Shopify’s variant link guide", href: "https://shopify.dev/docs/storefronts/themes/product-merchandising/variants" },
  check: { label: "Check your store URL", href: "https://pivota.cc/ai-readiness" },
  signup: { label: "Create a merchant account", href: `${merchantOrigin}/signup` },
  login: { label: "Sign in", href: `${merchantOrigin}/login` },
  platforms: { label: "Catalog connections", href: "https://pivota.cc/merchants" },
  onboarding: { label: "Merchant onboarding", href: "https://pivota.cc/merchant-onboarding" },
  contact: { label: "Ask about setup or a feed", href: "https://pivota.cc/#contact" },
  pilot: { label: "Ask about the proposed stockout pilot", href: "https://pivota.cc/#contact" },
  checkout: { label: "How automated checkout works", href: "https://pivota.cc/merchant-native-checkout" },
  developers: { label: "Build a shopping agent", href: "https://developer.pivota.cc/llms.txt" },
  guides: { label: "Pivota product and integration guides", href: "https://pivota.cc/llms.txt" },
};
const apiReferences = [
  { label: "REST reference", href: "https://developer.pivota.cc/reference/rest" },
  { label: "Webhook reference", href: "https://developer.pivota.cc/reference/webhooks" },
  { label: "OpenAPI JSON", href: "https://developer.pivota.cc/developers/openapi.json" },
  { label: "Webhook events JSON", href: "https://developer.pivota.cc/reference/webhooks.json" },
];
export const related = [links.developers, links.guides];

type ExampleRow = { label: string; detail: string };

type Section = {
  id: string;
  topic: string;
  heading: string;
  overview?: string;
  paragraphs?: string[];
  steps?: string[];
  example?: { title: string; rows: ExampleRow[] };
  notes?: string[];
  resources: Resource[];
};

export function merchantSections(recoveryV2: boolean): Section[] {
  return [
    {
      id: "product-link",
      topic: "Start with a product URL",
      heading: "Can an agent buy from my product URL?",
      paragraphs: [productExample],
      steps: productSteps,
      notes: [testAndLaunch, existingCheckout],
      resources: [productLink, links.sandbox],
    },
    {
      id: "store-check",
      topic: "Check your store",
      heading: "Can I check my store before connecting it?",
      paragraphs: [
        "Yes. Enter your public store URL to see whether your site advertises a way for shopping agents to start checkout.",
        ...(recoveryV2 ? [
          "For a closer look, sign in and start a new check. Choose “Start with product links” and review any credit cost before you run it. This checks individual pages without syncing your catalog.",
        ] : []),
      ],
      resources: [links.check, links.signup, links.login],
    },
    {
      id: "catalog",
      topic: "Connect your catalog",
      heading: "Can I make my products discoverable to AI agents and keep Shopify checkout?",
      paragraphs: [
        "Yes. Connect your catalog so agents can match a shopper’s request to a product and send the shopper to its page. The buyer can still pay through your Shopify checkout.",
      ],
      steps: [
        recoveryV2
          ? "As a store administrator, sign in and choose “Connect your store” when starting a check. Select Shopify, WooCommerce, Wix or BigCommerce."
          : "As a store administrator, sign in and open Integrations → Sales channels. Choose “Connect channel” and select your platform.",
        "Follow the setup guide for your platform. To connect Shopify from this portal, use your myshopify.com domain and a custom app’s client ID and secret. Enter credentials only in the signed-in portal. Never send them in chat or email.",
        recoveryV2
          ? "In Settings → Manage store connections, choose “Sync products” if needed. Check the connection status, last sync time and product count."
          : "In Sales channels, sync your products and check the store’s status and product count.",
        "Compare the links, prices, currencies and stock of two variants with your storefront. Fix any mismatches before sending shoppers to the offer.",
      ],
      resources: [links.onboarding],
    },
    {
      id: "shopify-variants",
      topic: "Check a Shopify variant",
      heading: "How do I fix a Shopify link that opens the wrong size?",
      paragraphs: [
        "Match each size to its own Shopify variant ID. A successful sync confirms that Pivota imported catalog data. It cannot guarantee that your theme selects the right size or that an agent will recommend it.",
      ],
      example: {
        title: "Shopify example with sample variant IDs",
        rows: [
          { label: "Before", detail: "A shopper asks for 50 mL of serum. The offer says USD 36, but /products/serum?variant=301 opens the 30 mL bottle at USD 24." },
          { label: "Fix", detail: "Select 50 mL in Shopify. Correct the variant ID in the product link or feed, then sync again. If the correct link still opens the default size, check how the theme handles variant links." },
          { label: "After", detail: "Open /products/serum?variant=501 in a private window. The 50 mL bottle should be selected at USD 36. Check that the offer and storefront agree on stock in the same market." },
        ],
      },
      resources: [links.shopify],
    },
    {
      id: "platforms",
      topic: "Platform coverage",
      heading: "Which store platforms can I connect?",
      paragraphs: [
        catalogAccess,
        "For help with setup or a product feed, share your public store URL, platform, buyer’s market and one sample product link.",
      ],
      resources: [links.platforms, links.contact],
    },
    {
      id: "checkout",
      topic: "Checkout eligibility",
      heading: "Does connecting a store enable automated checkout?",
      paragraphs: [
        "No. Start by linking shoppers to your product pages. To explore AgenPaz, confirm eligibility with Pivota, complete business verification and payment setup, and arrange a test order. Match the variant, quantity and total, then confirm that payment and order updates reach your store.",
        "Only the buyer can approve an AgenPaz purchase. For orders placed with your store, you record the sale and manage inventory, shipping, customer service, returns and refunds.",
        "Payment support depends on the buyer, seller, market and payment provider. Check which methods the buyer can authorize before offering checkout.",
      ],
      resources: [links.checkout],
    },
    {
      id: "commission",
      topic: "Commission rules",
      heading: "Can my store earn commission with a product URL or a referral link?",
      overview: referralSummary,
      example: { title: "Choose one route before checkout", rows: referralRoutes },
      notes: [saleAndCommission, terms],
      resources: [links.commission],
    },
    {
      id: "stockout-pilot",
      topic: "Proposed stockout pilot",
      heading: "What if the item is out of stock?",
      paragraphs: [
        "In the proposed stockout pilot, you could offer the same 50 mL serum from an approved seller when you sell out. Bring that seller’s direct product URL to AgenPaz or compare offers with MerchPaz first.",
      ],
      steps: [
        "Check your own stock first. Verify the other store’s variant, availability, delivered price and delivery date for the buyer’s market. Recommend the best fit even if it pays no commission.",
        "Name the seller, show the return terms and disclose any commission alongside the offer. Let the buyer choose between a restock alert and the partner offer.",
        "Only the buyer can approve an AgenPaz purchase. Never open a second checkout for a pending order.",
      ],
      example: {
        title: "Sold out here. Available through a partner.",
        rows: [
          { label: "Sample", detail: "“The 50 mL bottle is sold out here. Our partner Example Beauty has it for USD 36 delivered by Friday. They’ll sell and ship it to you and handle returns. We may earn a commission if you buy from them.”" },
          { label: "Choices", detail: "“See the partner offer” or “Notify me when it’s back”" },
        ],
      },
      notes: [
        "To discuss the pilot, share both stores’ public URLs, one example product link and the target market. Keep credentials and customer details private.",
      ],
      resources: [links.pilot],
    },
    {
      id: "order-status",
      topic: "REST and webhooks",
      heading: "Will my integration receive an order webhook?",
      paragraphs: [orderStatus, "Read these references without signing in. API access and event delivery depend on your integration."],
      resources: apiReferences,
    },
  ];
}

function linkList(items: Resource[]) {
  return items.map(({ label, href }) => `- [${label}](${href})`).join("\n");
}

function numberedSteps(steps: string[]) {
  return steps.map((step, index) => `${index + 1}. ${step}`).join("\n");
}

function exampleRows(rows: ExampleRow[]) {
  return rows.map(({ label, detail }) => `**${label}** ${detail}`);
}

export function guideMarkdown(sections: Section[]) {
  return [
    `# ${title} with Pivota`,
    `> ${summary}`,
    // Surface eligibility early while the first example covers the product URL.
    ...sections.map(({ overview }) => overview),
    ...sections.flatMap(({ id, heading, paragraphs, steps, example, notes, resources }) => [
      `## ${heading}`,
      ...(paragraphs ?? []),
      steps && numberedSteps(steps),
      example && `### ${example.title}`,
      ...exampleRows(example?.rows ?? []),
      ...(notes ?? []),
      id === "order-status"
        ? resources.map(({ label, href }) => `- ${label} <${href}>`).join("\n")
        : linkList(resources),
    ]),
    "## Related guides",
    linkList(related),
    `Last reviewed ${reviewDate}\n`,
  ].filter(Boolean).join("\n\n");
}

export const merchantIndex = [
  "# Pivota Merchant Portal",
  `> ${summary}`,
  referralSummary,
  "## Start with a product URL",
  productExample,
  numberedSteps(productSteps),
  testAndLaunch,
  existingCheckout,
  linkList([productLink, links.sandbox]),
  "## Connect your store",
  catalogAccess,
  linkList([links.guide, links.variants, links.check, links.platforms, links.onboarding, links.checkout]),
  "## Commission rules",
  "If an item sells out, let the buyer choose between a restock alert and an offer from another seller. Name the seller and disclose any commission alongside the offer. Choose one route before checkout.",
  ...exampleRows(referralRoutes),
  saleAndCommission,
  terms,
  linkList([links.commission, links.pilot]),
  "## Public REST and webhook references",
  orderStatus,
  linkList(apiReferences),
  "## Account access",
  linkList([links.signup, links.login]),
  "## Other ways to work with Pivota",
  linkList([links.contact, ...related]),
  "",
].join("\n\n");
