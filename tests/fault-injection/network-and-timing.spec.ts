import { test, expect } from '../../src/fixtures/test';
import { env } from '../../config/env';

/**
 * Controlled fault injection. Faults exist ONLY inside this local browser
 * context via route interception — the public site is never affected.
 * These tests are expected to FAIL; the RCA must classify them correctly
 * and must never report a product defect.
 */

test('FI-02 network fault: add-to-cart request aborted', {
  tag: ['@AE-11', '@P0', '@fault-injection'],
  annotation: { type: 'fault-injection', description: 'FI-02' },
}, async ({ products, page }) => {
  test.skip(env.faultInjection !== 'FI-02', 'Run with FAULT_INJECTION=FI-02 (npm run fi:02)');
  await page.route(/\/add_to_cart\/\d+/, (route) => route.abort('failed'));

  await products.openAll();
  const [first] = await products.readCards();
  // Same user action as AE-11; the request fails so the modal never appears.
  await products.addToCartFromCard(products.cardByName(first.name));
});

test('FI-03 timing fault: delayed add-to-cart response', {
  tag: ['@AE-11', '@P0', '@fault-injection'],
  annotation: { type: 'fault-injection', description: 'FI-03' },
}, async ({ products, page }) => {
  test.skip(env.faultInjection !== 'FI-03', 'Run with FAULT_INJECTION=FI-03 (npm run fi:03)');
  const delayMs = Number(process.env.FI03_DELAY_MS ?? 12_000); // > 10s expect timeout => fails
  await page.route(/\/add_to_cart\/\d+/, async (route) => {
    await new Promise((r) => setTimeout(r, delayMs)); // delay lives in the interceptor, not the test
    await route.continue();
  });

  await products.openAll();
  const [first] = await products.readCards();
  const card = products.cardByName(first.name);
  await card.hover();
  await card.locator('.productinfo').getByText('Add to cart').click();
  await expect(products.cartModal, 'FI-03 modal within default expect timeout').toBeVisible();
});
