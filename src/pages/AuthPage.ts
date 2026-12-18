import { expect, type Locator, type Page } from '@playwright/test';
import { BasePage } from './BasePage';
import { MONTHS, type UserData } from '../data/user';

/**
 * /login page plus the account-information form that follows "Signup".
 * Locator policy exception: these forms have no <label>s, so we use the site's
 * dedicated data-qa test attributes via getByTestId (configured in playwright.config).
 */
export class AuthPage extends BasePage {
  readonly loginEmail: Locator;
  readonly loginPassword: Locator;
  readonly loginButton: Locator;
  readonly loginError: Locator;
  readonly signupName: Locator;
  readonly signupEmail: Locator;
  readonly signupButton: Locator;
  readonly signupError: Locator;

  constructor(page: Page) {
    super(page);
    this.loginEmail = page.getByTestId('login-email');
    this.loginPassword = page.getByTestId('login-password');
    this.loginButton = page.getByTestId('login-button');
    this.loginError = page.getByText('Your email or password is incorrect!');
    this.signupName = page.getByTestId('signup-name');
    this.signupEmail = page.getByTestId('signup-email');
    this.signupButton = page.getByTestId('signup-button');
    this.signupError = page.getByText('Email Address already exist!');
  }

  async login(email: string, password: string): Promise<void> {
    await this.loginEmail.fill(email);
    await this.loginPassword.fill(password);
    await this.loginButton.click();
  }

  async startSignup(name: string, email: string): Promise<void> {
    await this.signupName.fill(name);
    await this.signupEmail.fill(email);
    await this.signupButton.click();
  }

  /** Completes the "Enter Account Information" form and verifies creation. */
  async completeAccountForm(user: UserData): Promise<void> {
    const p = this.page;
    await expect(p.getByText('Enter Account Information')).toBeVisible();
    await p.locator(user.title === 'Mr' ? '#id_gender1' : '#id_gender2').check();
    await p.getByTestId('password').fill(user.password);
    await p.getByTestId('days').selectOption(user.birthDay);
    await p.getByTestId('months').selectOption({ label: MONTHS[Number(user.birthMonth) - 1] });
    await p.getByTestId('years').selectOption(user.birthYear);
    await p.getByTestId('first_name').fill(user.firstName);
    await p.getByTestId('last_name').fill(user.lastName);
    await p.getByTestId('company').fill(user.company);
    await p.getByTestId('address').fill(user.address1);
    await p.getByTestId('address2').fill(user.address2);
    await p.getByTestId('country').selectOption(user.country);
    await p.getByTestId('state').fill(user.state);
    await p.getByTestId('city').fill(user.city);
    await p.getByTestId('zipcode').fill(user.zipcode);
    await p.getByTestId('mobile_number').fill(user.mobileNumber);
    await p.getByTestId('create-account').click();
    await expect(p.getByTestId('account-created'), 'account created banner').toBeVisible();
    await p.getByTestId('continue-button').click();
  }

  /** Full UI registration: /login -> signup -> account form -> logged in. */
  async registerViaUi(user: UserData): Promise<void> {
    await this.open('/login');
    await this.startSignup(user.name, user.email);
    await this.completeAccountForm(user);
    await this.expectLoggedInAs(user.name);
  }

  async loginViaUi(user: UserData): Promise<void> {
    await this.open('/login');
    await this.login(user.email, user.password);
    await this.expectLoggedInAs(user.name);
  }

  /** UI deletion (used where the scenario requires it; fixtures use the API). */
  async deleteAccountViaUi(): Promise<void> {
    await this.navLink(/Delete Account/).click();
    await expect(this.page.getByTestId('account-deleted')).toBeVisible();
  }
}
