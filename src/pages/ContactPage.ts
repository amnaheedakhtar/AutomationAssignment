import { expect, type Locator, type Page } from '@playwright/test';
import { BasePage } from './BasePage';

export class ContactPage extends BasePage {
  readonly success: Locator;

  constructor(page: Page) {
    super(page);
    this.success = page.locator('.contact-form .status.alert-success');
  }

  async submit(form: { name: string; email: string; subject: string; message: string; filePath: string }): Promise<void> {
    const p = this.page;
    await this.open('/contact_us');
    await expect(p.getByText('Get In Touch')).toBeVisible();
    await p.getByTestId('name').fill(form.name);
    await p.getByTestId('email').fill(form.email);
    await p.getByTestId('subject').fill(form.subject);
    await p.getByTestId('message').fill(form.message);
    await p.locator('input[name="upload_file"]').setInputFiles(form.filePath);
    // The site asks for confirm(); accept exactly this one dialog.
    p.once('dialog', (d) => void d.accept());
    await p.getByTestId('submit-button').click();
  }
}
