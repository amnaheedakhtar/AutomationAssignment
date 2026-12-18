import { expect, type Locator, type Page } from '@playwright/test';
import { BasePage } from './BasePage';
import { parsePrice } from '../utils/money';

export interface ProductCard {
  name: string;
  price: number;
}

/** /products, search results, category and brand listing pages. */
export class ProductsPage extends BasePage {
  readonly searchInput: Locator;
  readonly searchButton: Locator;
  readonly listingTitle: Locator;
  readonly cards: Locator;
  readonly cartModal: Locator;

  constructor(page: Page) {
    super(page);
    this.searchInput = page.getByPlaceholder('Search Product');
    this.searchButton = page.locator('#submit_search');
    this.listingTitle = page.locator('.features_items h2.title');
    this.cards = page.locator('.features_items .product-image-wrapper');
    this.cartModal = page.locator('#cartModal');
  }

  async openAll(): Promise<void> {
    await this.open('/products');
    await expect(this.listingTitle).toHaveText(/All Products/i);
  }

  async search(term: string): Promise<void> {
    await this.searchInput.fill(term);
    await this.searchButton.click();
    await expect(this.listingTitle).toHaveText(/Searched Products/i);
  }

  async readCards(): Promise<ProductCard[]> {
    const infos = this.cards.locator('.productinfo');
    const count = await infos.count();
    const out: ProductCard[] = [];
    for (let i = 0; i < count; i++) {
      const info = infos.nth(i);
      out.push({
        name: (await info.locator('p').innerText()).trim(),
        price: parsePrice(await info.locator('h2').innerText()),
      });
    }
    return out;
  }

  cardByName(name: string): Locator {
    return this.cards.filter({ has: this.page.locator('.productinfo p', { hasText: new RegExp(`^${escapeRe(name)}$`) }) }).first();
  }

  async openProduct(name: string): Promise<void> {
    await this.cardByName(name).getByRole('link', { name: /View Product/ }).click();
    await expect(this.page).toHaveURL(/\/product_details\/\d+/);
  }

  /** Adds from the listing card (the overlay duplicates the button; use the visible one). */
  async addToCartFromCard(card: Locator): Promise<void> {
    await card.hover();
    await card.locator('.productinfo').getByText('Add to cart').click();
    await expect(this.cartModal).toBeVisible();
  }

  async continueShopping(): Promise<void> {
    await this.cartModal.getByRole('button', { name: 'Continue Shopping' }).click();
    await expect(this.cartModal).toBeHidden();
  }

  async viewCartFromModal(): Promise<void> {
    await this.cartModal.getByRole('link', { name: 'View Cart' }).click();
    await expect(this.page).toHaveURL(/\/view_cart/);
  }

  async openCategory(parent: string, sub: string): Promise<void> {
    const sidebar = this.page.locator('#accordian');
    await sidebar.getByRole('link', { name: new RegExp(`\\b${escapeRe(parent)}\\b`, 'i') }).click();
    await sidebar.locator(`#${parent}`).getByRole('link', { name: new RegExp(escapeRe(sub), 'i') }).click();
  }

  async openBrand(brand: string): Promise<void> {
    await this.page.locator('.brands-name').getByRole('link', { name: new RegExp(escapeRe(brand), 'i') }).click();
    await expect(this.listingTitle).toContainText(`Brand - ${brand} Products`);
  }
}

function escapeRe(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
