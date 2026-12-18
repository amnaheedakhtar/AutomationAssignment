import { readFile } from 'node:fs/promises';
import { test, expect } from '../../src/fixtures/test';
import { CART_QUANTITY, SEARCH } from '../../src/data/products';
import { lineTotal } from '../../src/utils/money';
import { expectAddressMatchesUser } from '../../src/utils/assertions';
import { log } from '../../src/utils/logger';

test.describe('Checkout', () => {
  /**
   * Flagship scenario (handout section 6). Steps map 1:1 to the handout.
   * Covers AE-15 end-to-end order, AE-16 address consistency, AE-17 invoice.
   */
  test('AE-15 flagship purchase journey: register at checkout, order, invoice, delete', {
    tag: ['@AE-15', '@AE-16', '@AE-17', '@P0', '@flagship'],
  }, async ({ products, detail, cart, auth, checkout, newUser, page }, testInfo) => {
    let expectedTotal = 0;

    // Step 1: unique identity from fixture (newUser) — auto-cleaned even on failure.

    const first = await test.step('2-3. search known product, open details, add quantity 4', async () => {
      await products.openAll();
      await products.search(SEARCH.known);
      await products.openProduct(SEARCH.known);
      const item = await detail.read();
      await detail.addToCart(CART_QUANTITY);
      await products.viewCartFromModal();
      const [line] = await cart.readLines();
      expect(line, 'AE-15 [P0] first line').toMatchObject({ name: item.name, quantity: CART_QUANTITY });
      expect(line.total, 'AE-15 [P0] first line total').toBe(lineTotal(item.price, CART_QUANTITY));
      return item;
    });

    await test.step('4. add a second distinct product and check arithmetic', async () => {
      await products.openAll();
      const cards = await products.readCards();
      const second = cards.find((c) => c.name !== first.name);
      expect(second, 'AE-15 a distinct second product exists').toBeTruthy();
      await products.addToCartFromCard(products.cardByName(second!.name));
      await products.viewCartFromModal();
      const lines = await cart.readLines();
      expect(lines, 'AE-15 [P0] two lines').toHaveLength(2);
      for (const l of lines) expect(l.total, `AE-15 [P0] line total ${l.name}`).toBe(lineTotal(l.unitPrice, l.quantity));
      expectedTotal = lines.reduce((sum, l) => sum + l.total, 0);
    });

    await test.step('5. checkout requires registration: register, return to cart', async () => {
      await cart.proceedToCheckout();
      await cart.chooseRegisterLoginFromModal();
      await auth.startSignup(newUser.name, newUser.email);
      await auth.completeAccountForm(newUser);
      await auth.expectLoggedInAs(newUser.name);
      await cart.openCart();
      expect(await cart.readLines(), 'AE-15 [P0] cart survives registration').toHaveLength(2);
      await cart.proceedToCheckout();
      await checkout.expectOnCheckout();
    });

    await test.step('6. delivery and billing addresses equal the source fixture', async () => {
      expectAddressMatchesUser(await checkout.readAddress(checkout.delivery), newUser, 'AE-16 [P0] delivery');
      expectAddressMatchesUser(await checkout.readAddress(checkout.billing), newUser, 'AE-16 [P0] billing');
      const totalRow = page.locator('#cart_info tr').filter({ hasText: 'Total Amount' });
      await expect(totalRow, 'AE-15 [P0] checkout total amount').toContainText(String(expectedTotal));
    });

    await test.step('7. comment + dummy payment, verify success', async () => {
      await checkout.placeOrder(`Automated order ${testInfo.testId}`);
      await checkout.pay();
    });

    await test.step('8. download invoice and validate content', async () => {
      const download = await checkout.downloadInvoice();
      const target = testInfo.outputPath(download.suggestedFilename() || 'invoice.txt');
      await download.saveAs(target);
      const content = await readFile(target, 'utf8');
      expect(content.length, 'AE-17 [P1] invoice not empty').toBeGreaterThan(0);
      expect(content, 'AE-17 [P1] invoice names the customer').toContain(newUser.lastName);
      const amount = content.match(/amount is\s*(\d+)/i)?.[1];
      // Handout: validate content "when parseable". The invoice format is undocumented, so the
      // amount check is conditional and an observation is recorded when it cannot be parsed.
      // eslint-disable-next-line playwright/no-conditional-in-test
      if (amount) {
        // eslint-disable-next-line playwright/no-conditional-expect
        expect(Number(amount), 'AE-17 [P1] invoice amount equals cart total').toBe(expectedTotal);
      } else {
        testInfo.annotations.push({ type: 'observation', description: 'Invoice amount not parseable; only existence/non-empty/name asserted.' });
      }
      await testInfo.attach('invoice', { path: target, contentType: 'text/plain' });
    });

    await test.step('9. delete disposable account and log cleanup status', async () => {
      await auth.deleteAccountViaUi();
      log('info', 'flagship-cleanup', { scenario: 'AE-15', status: 'deleted-via-ui' });
      // Fixture teardown also calls API 12 and accepts 404 (already deleted), so failures are covered.
    });
  });

  test('AE-17 invoice download for a registered user', { tag: ['@AE-17', '@P1'] }, async ({ auth, products, cart, checkout, registeredUser }, testInfo) => {
    await auth.loginViaUi(registeredUser);
    await products.openAll();
    const [first] = await products.readCards();
    await products.addToCartFromCard(products.cardByName(first.name));
    await products.viewCartFromModal();
    await cart.proceedToCheckout();
    await checkout.expectOnCheckout();
    await checkout.placeOrder('Invoice check');
    await checkout.pay();

    const download = await checkout.downloadInvoice();
    const target = testInfo.outputPath('invoice.txt');
    await download.saveAs(target);
    const content = await readFile(target, 'utf8');
    expect(content.trim().length, 'AE-17 [P1] invoice non-empty').toBeGreaterThan(0);
    expect(content, 'AE-17 [P1] invoice amount plausible').toMatch(new RegExp(String(first.price)));
  });

  test('AE-15 negative: guest cannot reach checkout without login', { tag: ['@AE-15', '@P0', '@negative'] }, async ({ products, cart, page }) => {
    await products.openAll();
    const [first] = await products.readCards();
    await products.addToCartFromCard(products.cardByName(first.name));
    await products.viewCartFromModal();
    await cart.proceedToCheckout();
    await expect(cart.checkoutModal, 'AE-15 [P0] login required modal').toBeVisible();
    await expect(page, 'AE-15 [P0] still on cart').toHaveURL(/\/view_cart/);
  });
});
