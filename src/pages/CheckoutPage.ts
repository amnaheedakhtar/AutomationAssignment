import { expect, type Download, type Locator, type Page } from '@playwright/test';
import { BasePage } from './BasePage';
import { DUMMY_PAYMENT } from '../data/user';

export interface AddressBlock {
  fullName: string; // e.g. "Mr. Test User1234"
  lines: string[]; // company, address1, address2
  cityStateZip: string;
  country: string;
  phone: string;
}

export class CheckoutPage extends BasePage {
  readonly delivery: Locator;
  readonly billing: Locator;
  readonly comment: Locator;

  constructor(page: Page) {
    super(page);
    this.delivery = page.locator('#address_delivery');
    this.billing = page.locator('#address_invoice');
    this.comment = page.locator('textarea[name="message"]');
  }

  async expectOnCheckout(): Promise<void> {
    await expect(this.page).toHaveURL(/\/checkout/);
    await expect(this.delivery).toBeVisible();
  }

  async readAddress(block: Locator): Promise<AddressBlock> {
    return {
      fullName: (await block.locator('.address_firstname').innerText()).trim(),
      lines: (await block.locator('.address_address1').allInnerTexts()).map((t) => t.trim()),
      cityStateZip: (await block.locator('.address_city').innerText()).replace(/\s+/g, ' ').trim(),
      country: (await block.locator('.address_country_name').innerText()).trim(),
      phone: (await block.locator('.address_phone').innerText()).trim(),
    };
  }

  async placeOrder(comment: string): Promise<void> {
    await this.comment.fill(comment);
    await this.page.getByRole('link', { name: 'Place Order' }).click();
    await expect(this.page).toHaveURL(/\/payment/);
  }

  /** Dummy practice-site payment only. */
  async pay(): Promise<void> {
    const p = this.page;
    await p.getByTestId('name-on-card').fill(DUMMY_PAYMENT.nameOnCard);
    await p.getByTestId('card-number').fill(DUMMY_PAYMENT.cardNumber);
    await p.getByTestId('cvc').fill(DUMMY_PAYMENT.cvc);
    await p.getByTestId('expiry-month').fill(DUMMY_PAYMENT.expiryMonth);
    await p.getByTestId('expiry-year').fill(DUMMY_PAYMENT.expiryYear);
    await p.getByTestId('pay-button').click();
    await expect(p.getByTestId('order-placed'), 'order placed banner').toBeVisible();
    await expect(p.getByText(/Congratulations! Your order has been confirmed!/)).toBeVisible();
  }

  async downloadInvoice(): Promise<Download> {
    const downloadPromise = this.page.waitForEvent('download');
    await this.page.getByRole('link', { name: /Download Invoice/i }).click();
    return downloadPromise;
  }
}
