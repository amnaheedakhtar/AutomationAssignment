import { test, expect } from '../../src/fixtures/test';
import { CART_QUANTITY, SEARCH } from '../../src/data/products';
import { lineTotal } from '../../src/utils/money';

test.describe('Cart', () => {
  test('AE-11 cart holds multiple distinct items with correct prices', { tag: ['@AE-11', '@P0', '@smoke'] }, async ({ products, cart }) => {
    await products.openAll();
    const [first, second] = await products.readCards();

    await products.addToCartFromCard(products.cardByName(first.name));
    await products.continueShopping();
    await products.addToCartFromCard(products.cardByName(second.name));
    await products.viewCartFromModal();

    const lines = await cart.readLines();
    expect(lines.map((l) => l.name), 'AE-11 [P0] both items in cart').toEqual([first.name, second.name]);
    expect(lines.map((l) => l.unitPrice), 'AE-11 [P0] unit prices match catalogue').toEqual([first.price, second.price]);
    for (const l of lines) {
      expect(l.quantity, 'AE-11 [P0] quantity 1').toBe(1);
      expect(l.total, `AE-11 [P0] line total for ${l.name}`).toBe(lineTotal(l.unitPrice, l.quantity));
    }
  });

  test('AE-12 quantity calculation from product detail', { tag: ['@AE-12', '@P0', '@smoke'] }, async ({ products, detail, cart }) => {
    await products.openAll();
    await products.search(SEARCH.known);
    await products.openProduct(SEARCH.known);
    const item = await detail.read();
    await detail.addToCart(CART_QUANTITY);
    await products.viewCartFromModal();

    const [line] = await cart.readLines();
    expect(line.name, 'AE-12 [P0] item name').toBe(item.name);
    expect(line.quantity, 'AE-12 [P0] cart quantity').toBe(CART_QUANTITY);
    expect(line.total, 'AE-12 [P0] total = unit price x quantity').toBe(lineTotal(item.price, CART_QUANTITY));
  });

  test('AE-12 boundary: large but site-accepted quantity', { tag: ['@AE-12', '@P1', '@edge'] }, async ({ products, detail, cart }) => {
    // Oracle: the site has no documented max quantity; we only assert arithmetic stays correct.
    const qty = 25;
    await products.openAll();
    await products.search(SEARCH.known);
    await products.openProduct(SEARCH.known);
    const item = await detail.read();
    await detail.addToCart(qty);
    await products.viewCartFromModal();
    const [line] = await cart.readLines();
    expect(line.quantity, 'AE-12 [P1] boundary quantity kept').toBe(qty);
    expect(line.total, 'AE-12 [P1] boundary total').toBe(lineTotal(item.price, qty));
  });

  test('AE-13 remove items until the cart is empty', { tag: ['@AE-13', '@P0', '@edge'] }, async ({ products, cart }) => {
    await products.openAll();
    const [first, second] = await products.readCards();
    await products.addToCartFromCard(products.cardByName(first.name));
    await products.continueShopping();
    await products.addToCartFromCard(products.cardByName(second.name));
    await products.viewCartFromModal();

    await cart.remove(first.name);
    expect((await cart.readLines()).map((l) => l.name), 'AE-13 [P0] only second item remains').toEqual([second.name]);
    await cart.remove(second.name);
    await expect(cart.emptyCart, 'AE-13 [P0] empty-cart message').toBeVisible();
  });

  test('AE-14 guest cart persists after login', { tag: ['@AE-14', '@P0'] }, async ({ products, cart, auth, registeredUser }) => {
    await products.openAll();
    await products.search(SEARCH.broad);
    const results = await products.readCards();
    for (const r of results) {
      await products.addToCartFromCard(products.cardByName(r.name));
      await products.continueShopping();
    }
    await cart.openCart();
    const before = (await cart.readLines()).map((l) => l.name).sort();
    expect(before, 'AE-14 [P0] guest cart has all search results').toEqual(results.map((r) => r.name).sort());

    await auth.loginViaUi(registeredUser);
    await cart.openCart();
    const after = (await cart.readLines()).map((l) => l.name).sort();
    expect(after, 'AE-14 [P0] same items after login').toEqual(before);
  });
});
