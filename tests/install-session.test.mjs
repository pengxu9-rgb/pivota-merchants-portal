import assert from "node:assert/strict";
import test from "node:test";

import {
  claimFormHref,
  claimTokenUsable,
  isInstallSessionToken,
  liveSessionMerchantId,
  needsSwitchConfirm,
  readSignedCodeClaims,
  stripInstallSecretsInPlace,
  withoutInstallSecrets,
} from "../lib/install-session.ts";

const NOW = 1_800_000_000;

function b64url(obj) {
  return Buffer.from(JSON.stringify(obj)).toString("base64url");
}

// Same shapes the backend issues: a JWT (header.payload.sig) and a signed code (payload.sig).
function jwtWith(claims) {
  return `${b64url({ alg: "HS256", typ: "JWT" })}.${b64url(claims)}.sig`;
}
function codeWith(claims) {
  return `${b64url(claims)}.sig`;
}

test("a live session for another merchant needs the switch confirm", () => {
  const other = jwtWith({ merchant_id: "merch_mine", exp: NOW + 60 });
  assert.equal(needsSwitchConfirm(other, "merch_shopify_new", NOW), true);
});

test("no session, the same merchant, or an expired session exchanges at once", () => {
  assert.equal(needsSwitchConfirm(null, "merch_shopify_new", NOW), false);
  assert.equal(needsSwitchConfirm("", "merch_shopify_new", NOW), false);
  assert.equal(needsSwitchConfirm("garbage", "merch_shopify_new", NOW), false);
  const same = jwtWith({ merchant_id: "merch_shopify_new", exp: NOW + 60 });
  assert.equal(needsSwitchConfirm(same, "merch_shopify_new", NOW), false);
  const expired = jwtWith({ merchant_id: "merch_mine", exp: NOW - 1 });
  assert.equal(needsSwitchConfirm(expired, "merch_shopify_new", NOW), false);
});

test("a live staff session with no merchant_id also needs the confirm", () => {
  const staff = jwtWith({ role: "employee", exp: NOW + 60 });
  assert.equal(liveSessionMerchantId(staff, NOW), null);
  assert.equal(needsSwitchConfirm(staff, "merch_shopify_new", NOW), true);
  // A live session and no merchant_id on the redirect: we cannot tell, so ask.
  const mine = jwtWith({ merchant_id: "merch_mine", exp: NOW + 60 });
  assert.equal(needsSwitchConfirm(mine, "", NOW), true);
});

test("install session tokens are recognised only while live", () => {
  assert.equal(isInstallSessionToken(jwtWith({ install_session: true, exp: NOW + 60 }), NOW), true);
  assert.equal(isInstallSessionToken(jwtWith({ install_session: true, exp: NOW - 1 }), NOW), false);
  assert.equal(isInstallSessionToken(jwtWith({ install_session: "true", exp: NOW + 60 }), NOW), false);
  assert.equal(isInstallSessionToken(jwtWith({ exp: NOW + 60 }), NOW), false);
});

test("the claim token's own exp decides between the setup link and 'reopen from Shopify'", () => {
  const live = codeWith({ typ: "pivota_shopify_claim", exp: NOW + 60 });
  const dead = codeWith({ typ: "pivota_shopify_claim", exp: NOW - 1 });
  assert.equal(claimTokenUsable(live, NOW), true);
  assert.equal(claimTokenUsable(dead, NOW), false);
  assert.equal(claimTokenUsable("not-a-code", NOW), false);
  assert.equal(readSignedCodeClaims(live).typ, "pivota_shopify_claim");
});

test("claim form link carries the token and shop, encoded", () => {
  assert.equal(
    claimFormHref({ claimToken: "a.b+c", shop: "demo-shop.myshopify.com" }),
    "/app/install/claim?token=a.b%2Bc&shop=demo-shop.myshopify.com",
  );
  assert.equal(claimFormHref({ claimToken: "t.s", shop: "" }), "/app/install/claim?token=t.s");
});

test("the success page URL drops session_code and claim_token and keeps the rest", () => {
  const href =
    "https://merchant.example.com/app/install/success?installed=shopify&merchant_id=m1" +
    "&shop=demo-shop.myshopify.com&status=success&claim_token=c.s&session_code=s.s";
  const cleaned = withoutInstallSecrets(href);
  const url = new URL(cleaned);
  assert.equal(url.searchParams.has("session_code"), false);
  assert.equal(url.searchParams.has("claim_token"), false);
  assert.equal(url.searchParams.get("shop"), "demo-shop.myshopify.com");
  assert.equal(url.searchParams.get("merchant_id"), "m1");
  assert.equal(withoutInstallSecrets("https://merchant.example.com/app/install/success?shop=x"), null);
});

test("after mount the address bar no longer carries the secrets, without a navigation", () => {
  const calls = [];
  const win = {
    location: { href: "https://merchant.example.com/app/install/success?shop=x&claim_token=c.s&session_code=s.s" },
    history: {
      state: { __NA: true },
      replaceState(data, unused, url) {
        calls.push([data, url]);
        win.location.href = url;
      },
    },
  };
  assert.equal(stripInstallSecretsInPlace(win), true);
  assert.equal(calls.length, 1);
  // null, never the router's own state object: Next's patched replaceState ignores a URL change
  // made with its internal marker and later restores the old URL.
  assert.equal(calls[0][0], null);
  assert.equal(win.location.href, "https://merchant.example.com/app/install/success?shop=x");
  assert.equal(stripInstallSecretsInPlace(win), false); // nothing left: no second write
});
