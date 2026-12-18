import { test, expect } from '../../src/fixtures/test';
import { BRANDS, SEARCH } from '../../src/data/products';

test.describe('Products & brands API', () => {
  test('API-1 GET productsList returns a valid product list', { tag: ['@AE-06', '@AE-24', '@P0', '@api', '@smoke'] }, async ({ api }) => {
    const res = await api.getProducts();
    expect(res.httpStatus).toBe(200);
    expect(res.body.responseCode, 'API-1 responseCode').toBe(200);
    const ids = res.body.products.map((p) => p.id);
    expect(new Set(ids).size, 'API-1 product ids are unique').toBe(ids.length);
  });

  test('API-2 POST productsList is not supported', { tag: ['@AE-23', '@P1', '@api', '@negative'] }, async ({ api }) => {
    const res = await api.postProducts();
    expect(res.body).toEqual({ responseCode: 405, message: 'This request method is not supported.' });
  });

  test('API-3 GET brandsList contains known brands', { tag: ['@AE-10', '@P1', '@api'] }, async ({ api }) => {
    const res = await api.getBrands();
    const brands = res.body.brands.map((b) => b.brand);
    expect(brands, 'API-3 includes filter brands used by UI tests').toEqual(expect.arrayContaining([BRANDS.first, BRANDS.second]));
  });

  test('API-4 PUT brandsList is not supported', { tag: ['@AE-23', '@P1', '@api', '@negative'] }, async ({ api }) => {
    const res = await api.putBrands();
    expect(res.body).toEqual({ responseCode: 405, message: 'This request method is not supported.' });
  });

  test('API-5 POST searchProduct returns relevant products', { tag: ['@AE-07', '@P0', '@api'] }, async ({ api }) => {
    const res = await api.searchProducts(SEARCH.broad);
    expect(res.body.responseCode).toBe(200);
    expect(res.body.products.length, 'API-5 non-empty results').toBeGreaterThan(0);
    for (const p of res.body.products) expect(p.name, 'API-5 result relevant to term').toMatch(new RegExp(SEARCH.broad, 'i'));
  });

  test('API-5 negative: zero-result search returns an empty list', { tag: ['@AE-08', '@P1', '@api', '@negative'] }, async ({ api }) => {
    const res = await api.searchProducts(SEARCH.zeroResult);
    expect(res.body.responseCode).toBe(200);
    // Observation-based oracle: site returns 200 + empty list for no match.
    expect(res.body.products, 'API-5 empty list for unknown term').toEqual([]);
  });

  test('API-6 POST searchProduct without parameter is a bad request', { tag: ['@AE-08', '@P1', '@api', '@negative'] }, async ({ api }) => {
    const res = await api.searchProductsWithoutParam();
    expect(res.body).toEqual({ responseCode: 400, message: 'Bad request, search_product parameter is missing in POST request.' });
  });
});
