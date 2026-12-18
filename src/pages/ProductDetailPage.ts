import { expect, type Locator, type Page } from '@playwright/test';
import { BasePage } from './BasePage';
import { parsePrice } from '../utils/money';

export class ProductDetailPage extends BasePage {
  readonly info: Locator;
  readonly name: Locator;
  readonly price: Locator;
  readonly quantity: Locator;
  readonly addToCartButton: Locator;
  readonly cartModal: Locator;

  constructor(page: Page) {
    super(page);
    this.info = page.locator('.product-information');
    this.name = this.info.locator('h2');
    this.price = this.info.locator('span > span').first();
    this.quantity = page.locator('#quantity');
    this.addToCartButton = this.info.getByRole('button', { name: /Add to cart/i });
    this.cartModal = page.locator('#cartModal');
  }

  async read(): Promise<{ name: string; price: number }> {
    await expect(this.name).toBeVisible();
    return { name: (await this.name.innerText()).trim(), price: parsePrice(await this.price.innerText()) };
  }

  async addToCart(quantity: number): Promise<void> {
    await this.quantity.fill(String(quantity));
    await this.addToCartButton.click();
    await expect(this.cartModal).toBeVisible();
  }

  async writeReview(name: string, email: string, text: string): Promise<void> {
    await expect(this.page.getByRole('link', { name: /Write Your Review/i })).toBeVisible();
    await this.page.locator('#name').fill(name);
    await this.page.locator('#email').fill(email);
    await this.page.locator('#review').fill(text);
    await this.page.locator('#button-review').click();
  }
}
