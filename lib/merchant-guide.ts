// Public content only. The HTML, Markdown and discovery index are statically
// generated without reading an account, an install session or a query string.
export const merchantOrigin = "https://merchant.pivota.cc";
export const guideUrl = `${merchantOrigin}/agents`;
export const markdownUrl = `${guideUrl}.md`;
export const indexUrl = `${merchantOrigin}/llms.txt`;
export const reviewed = "2026-12-26";
export const reviewDate = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "long",
  timeZone: "UTC",
}).format(new Date(reviewed));

export const title = "Connect your store to AI shopping agents";
export const summary =
  "Pivota’s MerchPaz helps shopping agents match a buyer’s request to the right product, variant and offer in your store. Keep your existing checkout or explore buyer-approved orders through AgenPaz for eligible purchases.";

type Resource = { label: string; href: string };
const links = {
  guide: { label: "Merchant guide in Markdown", href: markdownUrl },
  variants: { label: "Fix a Shopify link that opens the wrong size", href: `${guideUrl}#shopify-variants` },
  shopify: { label: "Shopify’s variant link guide", href: "https://shopify.dev/docs/storefronts/themes/product-merchandising/variants" },
  check: { label: "Check your store URL", href: "https://pivota.cc/ai-readiness" },
  signup: { label: "Create a merchant account", href: `${merchantOrigin}/signup` },
  login: { label: "Sign in", href: `${merchantOrigin}/login` },
  platforms: { label: "Catalog connections", href: "https://pivota.cc/merchants" },
  onboarding: { label: "Merchant onboarding", href: "https://pivota.cc/merchant-onboarding" },
  contact: { label: "Ask about setup or a feed", href: "https://pivota.cc/#contact" },
  checkout: { label: "How automated checkout works", href: "https://pivota.cc/merchant-native-checkout" },
  developers: { label: "Build a shopping agent", href: "https://developer.pivota.cc/llms.txt" },
  guides: { label: "Pivota product and integration guides", href: "https://pivota.cc/llms.txt" },
};
export const exampleTitle = "Shopify example with sample variant IDs";
export const related = [links.developers, links.guides];

type Section = {
  id: string;
  topic: string;
  heading: string;
  paragraphs?: string[];
  steps?: string[];
  example?: { label: string; detail: string }[];
  resources: Resource[];
};

export function merchantSections(recoveryV2: boolean): Section[] {
  return [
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
      example: [
        { label: "Before", detail: "A shopper asks for 50 mL of serum. The offer says USD 36, but /products/serum?variant=301 opens the 30 mL bottle at USD 24." },
        { label: "Fix", detail: "Select 50 mL in Shopify. Correct the variant ID in the product link or feed, then sync again. If the correct link still opens the default size, check how the theme handles variant links." },
        { label: "After", detail: "Open /products/serum?variant=501 in a private window. The 50 mL bottle should be selected at USD 36. Check that the offer and storefront agree on stock in the same market." },
      ],
      resources: [links.shopify],
    },
    {
      id: "platforms",
      topic: "Other platforms",
      heading: "What if I use a different platform?",
      paragraphs: [
        "Pivota also supports catalog connections for SHOPLINE, Shoplazza and Cafe24. If your platform is missing from the portal, ask about setup or a product feed. For DHgate and Shopee, confirm coverage with Pivota first.",
        "Include your public store URL, platform, market and one sample product link.",
      ],
      resources: [links.platforms, links.contact],
    },
    {
      id: "checkout",
      topic: "Checkout eligibility",
      heading: "Does connecting a store enable automated checkout?",
      paragraphs: [
        "No. Start by linking shoppers to your product pages. To explore AgenPaz, confirm eligibility with Pivota, complete business verification and payment setup, and arrange a test order. Match the variant, quantity and total, then confirm that payment and order updates reach your store.",
        "Only the buyer can approve an AgenPaz purchase. Your store remains the seller and manages inventory, shipping, customer service, returns and refunds.",
      ],
      resources: [links.checkout],
    },
  ];
}

function linkList(items: Resource[]) {
  return items.map(({ label, href }) => `- [${label}](${href})`).join("\n");
}

export function guideMarkdown(sections: Section[]) {
  return [
    `# ${title} with Pivota`,
    `> ${summary}`,
    ...sections.flatMap(({ heading, paragraphs, steps, example, resources }) => [
      `## ${heading}`,
      ...(paragraphs ?? []),
      steps?.map((step, index) => `${index + 1}. ${step}`).join("\n"),
      example && `### ${exampleTitle}`,
      ...(example ?? []).map(({ label, detail }) => `**${label}** ${detail}`),
      linkList(resources),
    ]),
    "## Related guides",
    linkList(related),
    `Last reviewed ${reviewDate}\n`,
  ].filter(Boolean).join("\n\n");
}

export const merchantIndex = [
  "# Pivota Merchant Portal",
  `> ${summary}`,
  "## Start here",
  linkList([links.guide, links.variants, links.check, links.platforms, links.onboarding, links.checkout]),
  "## Account access",
  linkList([links.signup, links.login]),
  "## Other ways to work with Pivota",
  linkList([links.contact, ...related]),
  "",
].join("\n\n");
