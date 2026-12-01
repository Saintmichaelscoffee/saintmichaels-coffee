import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';

const host = 'g1gzkr-fe.myshopify.com';
const variantId = (id) => 'gid://shopify/ProductVariant/' + id;
const planId = (id) => 'gid://shopify/SellingPlan/' + id;
const variants = {
  answerGround: ['67784669987051', 2299],
  standGround: ['67784671658219', 2349],
  answerWhole: ['68979120963819', 2299],
  standWhole: ['68979120996587', 2349],
};
const monthly = '11806703851';
const biweekly = '11806736619';
const attr = { key: 'sm_affiliate_code', value: 'QA-NO-ORDER' };
const line = (product, quantity, plan) => ({
  merchandiseId: variantId(variants[product][0]),
  quantity, ...(plan && { sellingPlanId: planId(plan) }),
});
const money = (value) => {
  assert.equal(value?.currencyCode, 'USD');
  assert.match(value.amount, /^\d+(\.\d{1,2})?$/);
  return Math.round(Number(value.amount) * 100);
};
const query = `mutation CheckoutSmoke($input: CartInput!) {
  cartCreate(input: $input) {
    userErrors { code } warnings { code }
    cart {
      checkoutUrl totalQuantity attributes { key value }
      cost { subtotalAmount { amount currencyCode } }
      lines(first: 10) { nodes {
        quantity merchandise { ... on ProductVariant { id } }
        sellingPlanAllocation { sellingPlan { id } }
        cost { totalAmount { amount currencyCode } }
      } }
    }
  }
}`;
const cases = [
  ['Answer ground, one-time', [line('answerGround', 2)], 4598],
  ['Stand ground, one-time', [line('standGround', 1)], 2349],
  ['Answer whole, one-time', [line('answerWhole', 1)], 2299],
  ['Stand whole, one-time', [line('standWhole', 1)], 2349],
  ['One Answer whole monthly: 5%', [line('answerWhole', 1, monthly)], 2185],
  ['One Stand ground biweekly: 5%', [line('standGround', 1, biweekly)], 2232],
  ['One Stand whole monthly: 5%', [line('standWhole', 1, monthly)], 2232],
  ['Two Answer ground monthly: 10%', [line('answerGround', 2, monthly)], 4140],
  ['Two Answer ground biweekly: 10%', [line('answerGround', 2, biweekly)], 4140],
  ['Two Answer whole monthly: 10%', [line('answerWhole', 2, monthly)], 4140],
  ['Two Stand whole monthly: 10%', [line('standWhole', 2, monthly)], 4230],
  ['Mixed monthly formats: 10%', [line('standGround', 1, monthly), line('answerWhole', 1, monthly)], 4185],
  ['Mixed subscription and one-time: no discount on one-time', [line('answerGround', 2, biweekly), line('standWhole', 1)], 6489],
];
for (const [label, lines, expected] of cases) {
  try {
    // Anonymous, ephemeral carts only. Never follow the checkout URL or place an order.
    const response = await fetch(`https://${host}/api/2026-10/graphql.json`, {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ query, variables: { input: { lines, attributes: [attr] } } }),
      signal: AbortSignal.timeout(15000),
    });
    assert.ok(response.ok, `Shopify HTTP ${response.status}`);
    const body = await response.json();
    const payload = body.data?.cartCreate;
    assert.ok(!body.errors?.length && payload?.cart, 'Shopify did not return a cart');
    assert.equal(payload.userErrors.length, 0, 'Shopify rejected a cart input');
    assert.equal(payload.warnings.length, 0, 'Shopify returned a cart warning');
    const cart = payload.cart;
    assert.equal(cart.totalQuantity, lines.reduce((total, x) => total + x.quantity, 0));
    assert.ok(cart.attributes.some((x) => x.key === attr.key && x.value === attr.value), 'Missing referral cart attribute');
    assert.equal(cart.lines.nodes.length, lines.length);
    assert.deepEqual(cart.lines.nodes.map((x) => [
      x.merchandise.id, x.quantity, x.sellingPlanAllocation?.sellingPlan.id ?? '',
    ].map(String).join('|')).sort(), lines.map((x) => [
      x.merchandiseId, x.quantity, x.sellingPlanId ?? '',
    ].map(String).join('|')).sort());
    const subtotal = money(cart.cost.subtotalAmount);
    assert.equal(subtotal, expected, 'Unexpected subtotal in USD cents');
    const link = new URL(cart.checkoutUrl);
    assert.ok(link.protocol === 'https:' && [host, 'shop.app'].includes(link.hostname) &&
      !link.username && !link.password && /\/(?:cart|checkouts?)(\/|$)/.test(link.pathname), 'Invalid checkout destination');
    console.log(`PASS ${label}`);
  } catch (e) {
    console.error(`FAIL ${label}: ${e instanceof URIError || e instanceof TypeError ? e.name : e.message}`);
    process.exit(1);
  }
}
await mkdir(new URL('./dist/', import.meta.url), { recursive: true });
await writeFile(new URL('./dist/index.html', import.meta.url),
  '<!doctype html><html lang="en"><meta charset="utf-8"><title>Checkout smoke tests</title><h1>Checkout smoke tests passed</h1><p>Product, pricing, subscription, cart referral and checkout handoff checks passed. No order was placed. Paid-order attribution and renewal behavior are not covered.</p></html>');
