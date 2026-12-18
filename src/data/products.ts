/**
 * Search terms and filters chosen from the live catalogue during discovery.
 * The site is third-party and may change: tests read names/prices from the page
 * at run time instead of hard-coding prices.
 */
export const SEARCH = {
  known: 'Blue Top',
  broad: 'jeans',
  zeroResult: 'zzqx-no-such-product-9876',
} as const;

export const CATEGORY = { parent: 'Women', sub: 'Dress', heading: /Women\s*-\s*Dress Products/i } as const;
export const BRANDS = { first: 'Polo', second: 'H&M' } as const;

export const CART_QUANTITY = 4;
