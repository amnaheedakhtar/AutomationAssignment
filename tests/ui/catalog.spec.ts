import { test, expect } from '../../src/fixtures/test';
import { BRANDS, CATEGORY, SEARCH } from '../../src/data/products';

test.describe('Catalogue, search and filters', () => {
  test('AE-06 product catalogue lists products and details', { tag: ['@AE-06', '@P0', '@smoke'] }, async ({ products, detail, page }) => {
    await products.openAll();
    const cards = await products.readCards();
    expect(cards.length, 'AE-06 [P0] catalogue not empty').toBeGreaterThan(0);
    for (const c of cards) {
      expect(c.name, 'AE-06 [P0] every card has a name').not.toBe('');
      expect(c.price, `AE-06 [P0] positive price for ${c.name}`).toBeGreaterThan(0);
    }

    await products.openProduct(cards[0].name);
    const d = await detail.read();
    expect(d.name, 'AE-06 [P0] detail name matches card').toBe(cards[0].name);
    expect(d.price, 'AE-06 [P0] detail price matches card').toBe(cards[0].price);
    for (const field of ['Category:', 'Availability:', 'Condition:', 'Brand:']) {
      await expect(page.locator('.product-information'), `AE-06 detail shows ${field}`).toContainText(field);
    }
  });

  test('AE-07 search returns relevant results consistent with API', { tag: ['@AE-07', '@P0', '@smoke'] }, async ({ products, api }) => {
    await products.openAll();
    await products.search(SEARCH.broad);
    const ui = await products.readCards();
    expect(ui.length, 'AE-07 [P0] search has results').toBeGreaterThan(0);
    for (const c of ui) {
      expect(c.name, 'AE-07 [P0] result name relevant to term').toMatch(new RegExp(SEARCH.broad, 'i'));
    }

    const apiRes = await api.searchProducts(SEARCH.broad);
    const apiNames = apiRes.body.products.map((p) => p.name).sort();
    expect(ui.map((c) => c.name).sort(), 'AE-07 [P0] UI results equal API 5 results').toEqual(apiNames);
  });

  test('AE-08 zero-result search shows no products', { tag: ['@AE-08', '@P1', '@negative'] }, async ({ products }) => {
    await products.openAll();
    await products.search(SEARCH.zeroResult);
    await expect(products.cards, 'AE-08 [P1] no product cards').toHaveCount(0);
  });

  test('AE-09 category filtering', { tag: ['@AE-09', '@P1'] }, async ({ products, page }) => {
    await products.open('/');
    await products.openCategory(CATEGORY.parent, CATEGORY.sub);
    await expect(page).toHaveURL(/\/category_products\/\d+/);
    await expect(products.listingTitle, 'AE-09 [P1] category heading').toHaveText(CATEGORY.heading);
    expect((await products.readCards()).length, 'AE-09 [P1] category has products').toBeGreaterThan(0);

    await products.openCategory('Men', 'Tshirts');
    await expect(products.listingTitle, 'AE-09 [P1] switch category').toHaveText(/Men\s*-\s*Tshirts Products/i);
  });

  test('AE-10 brand filtering matches API brand data', { tag: ['@AE-10', '@P1'] }, async ({ products, api }) => {
    await products.openAll();
    await products.openBrand(BRANDS.first);
    const ui = await products.readCards();
    expect(ui.length, 'AE-10 [P1] brand page has products').toBeGreaterThan(0);

    const all = await api.getProducts();
    const apiBrandNames = all.body.products.filter((p) => p.brand === BRANDS.first).map((p) => p.name).sort();
    expect(ui.map((c) => c.name).sort(), 'AE-10 [P1] UI brand list equals API products of that brand').toEqual(apiBrandNames);

    await products.openBrand(BRANDS.second);
    expect((await products.readCards()).length).toBeGreaterThan(0);
  });
});
