import { expect, type Locator, type Page } from '@playwright/test';

/** Shared header/footer behaviour present on every page. */
export class BasePage {
  readonly header: Locator;
  readonly loggedInAs: Locator;
  readonly subscribeEmail: Locator;
  readonly subscribeButton: Locator;
  readonly subscribeSuccess: Locator;

  constructor(readonly page: Page) {
    this.header = page.locator('#header');
    this.loggedInAs = this.header.getByText(/Logged in as/);
    // Exception to role/label policy: the footer input has no label; its id is stable.
    this.subscribeEmail = page.locator('#susbscribe_email');
    this.subscribeButton = page.locator('#subscribe');
    this.subscribeSuccess = page.locator('#success-subscribe');
  }

  async open(path = '/'): Promise<void> {
    await this.page.goto(path);
  }

  navLink(name: string | RegExp): Locator {
    return this.header.getByRole('link', { name });
  }

  async goToLogin(): Promise<void> {
    await this.navLink(/Signup \/ Login/).click();
    await expect(this.page).toHaveURL(/\/login/);
  }

  async goToProducts(): Promise<void> {
    await this.navLink(/Products/).click();
    await expect(this.page).toHaveURL(/\/products/);
  }

  async goToCart(): Promise<void> {
    await this.navLink(/Cart/).click();
    await expect(this.page).toHaveURL(/\/view_cart/);
  }

  async logout(): Promise<void> {
    await this.navLink(/Logout/).click();
    await expect(this.page).toHaveURL(/\/login/);
  }

  async expectLoggedInAs(name: string): Promise<void> {
    await expect(this.loggedInAs, 'header shows logged-in user').toContainText(name);
  }

  async subscribe(email: string): Promise<void> {
    await this.subscribeEmail.scrollIntoViewIfNeeded();
    await this.subscribeEmail.fill(email);
    await this.subscribeButton.click();
  }
}
