import { expect, type Locator, type Page } from '@playwright/test';
import { BasePage } from './BasePage';
import { parsePrice } from '../utils/money';

export interface CartLine {
  name: string;
  unitPrice: number;
  quantity: number;
  total: number;
}

export class CartPage extends BasePage {
  readonly rows: Locator;
  readonly emptyCart: Locator;
  readonly checkoutModal: Locator;

  constructor(page: Page) {
    super(page);
    this.rows = page.locator('#cart_info_table tbody tr');
    this.emptyCart = page.locator('#empty_cart');
    this.checkoutModal = page.locator('#checkoutModal');
  }

  async openCart(): Promise<void> {
    await this.open('/view_cart');
  }

  async readLines(): Promise<CartLine[]> {
    const count = await this.rows.count();
    const lines: CartLine[] = [];
    for (let i = 0; i < count; i++) {
      const row = this.rows.nth(i);
      lines.push({
        name: (await row.locator('.cart_description h4').innerText()).trim(),
        unitPrice: parsePrice(await row.locator('.cart_price').innerText()),
        quantity: Number((await row.locator('.cart_quantity').innerText()).trim()),
        total: parsePrice(await row.locator('.cart_total').innerText()),
      });
    }
    return lines;
  }

  rowByName(name: string): Locator {
    return this.rows.filter({ has: this.page.locator('.cart_description h4', { hasText: name }) });
  }

  async remove(name: string): Promise<void> {
    const row = this.rowByName(name);
    await row.locator('.cart_quantity_delete').click();
    await expect(row).toHaveCount(0);
  }

  async proceedToCheckout(): Promise<void> {
    await this.page.getByText('Proceed To Checkout').click();
  }

  /** Guest checkout shows a modal asking to register/login. */
  async chooseRegisterLoginFromModal(): Promise<void> {
    await expect(this.checkoutModal).toBeVisible();
    await this.checkoutModal.getByRole('link', { name: /Register \/ Login/ }).click();
    await expect(this.page).toHaveURL(/\/login/);
  }
}
