import { test, expect } from '../../src/fixtures/test';
import { parsePrice } from '../../src/utils/money';
import { expectAddressMatchesUser } from '../../src/utils/assertions';

test.describe('UI / API consistency', () => {
  test('AE-24 catalogue: UI products equal API 1 products', { tag: ['@AE-24', '@P1'] }, async ({ products, api }) => {
    const apiRes = await api.getProducts();
    await products.openAll();
    const ui = await products.readCards();

    expect(ui, 'AE-24 [P1] same product count').toHaveLength(apiRes.body.products.length);
    const apiByName = new Map(apiRes.body.products.map((p) => [p.name, parsePrice(p.price)]));
    for (const c of ui) {
      expect(apiByName.get(c.name), `AE-24 [P1] price for "${c.name}" matches API`).toBe(c.price);
    }
  });

  test('AE-24 brands: UI sidebar equals API 3 brand list', { tag: ['@AE-24', '@P1'] }, async ({ products, api, page }) => {
    const apiBrands = (await api.getBrands()).body.brands.map((b) => b.brand);
    await products.openAll();
    const uiBrands = (await page.locator('.brands-name a').allTextContents()).map((t) => t.replace(/\(\d+\)/, '').trim());
    // textContent ignores CSS text-transform, so we compare the real brand names.
    expect(new Set(uiBrands), 'AE-24 [P1] same brand set').toEqual(new Set(apiBrands));
  });

  test('AE-16 checkout address equals fixture and API 14 record', { tag: ['@AE-16', '@P0'] }, async ({ auth, products, cart, checkout, registeredUser, api }) => {
    const stored = await api.getExistingUser(registeredUser.email);
    expect(stored, 'AE-16 [P0] API 14 record equals fixture').toMatchObject({
      address1: registeredUser.address1,
      city: registeredUser.city,
      zipcode: registeredUser.zipcode,
      country: registeredUser.country,
    });

    await auth.loginViaUi(registeredUser);
    await products.openAll();
    const [first] = await products.readCards();
    await products.addToCartFromCard(products.cardByName(first.name));
    await products.viewCartFromModal();
    await cart.proceedToCheckout();
    await checkout.expectOnCheckout();
    expectAddressMatchesUser(await checkout.readAddress(checkout.delivery), registeredUser, 'AE-16 [P0] delivery');
    expectAddressMatchesUser(await checkout.readAddress(checkout.billing), registeredUser, 'AE-16 [P0] billing');
  });
});
