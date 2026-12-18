import { writeFile } from 'node:fs/promises';
import { test, expect } from '../../src/fixtures/test';
import { buildUser } from '../../src/data/user';

test.describe('Ancillary features', () => {
  test('AE-18 product review submission', { tag: ['@AE-18', '@P1'] }, async ({ products, detail, page }, testInfo) => {
    const reviewer = buildUser(testInfo.workerIndex);
    await products.openAll();
    const [first] = await products.readCards();
    await products.openProduct(first.name);
    await detail.writeReview(reviewer.name, reviewer.email, 'Automated review: dummy text for QA practice.');
    await expect(page.getByText('Thank you for your review.'), 'AE-18 [P1] confirmation').toBeVisible();
  });

  test('AE-19 contact form with file upload', { tag: ['@AE-19', '@P1'] }, async ({ contact, page }, testInfo) => {
    const file = testInfo.outputPath('upload.txt');
    await writeFile(file, 'Dummy attachment for QA practice. No personal data.');
    const sender = buildUser(testInfo.workerIndex);
    await contact.submit({ name: sender.name, email: sender.email, subject: 'QA test', message: 'Automated contact test.', filePath: file });
    await expect(contact.success, 'AE-19 [P1] success message').toHaveText(/Success! Your details have been submitted successfully\./);
    await page.getByRole('link', { name: /Home/ }).first().click();
    await expect(page, 'AE-19 back to home').toHaveURL(/\/$/);
  });

  test('AE-20 subscription from home and cart footers', { tag: ['@AE-20', '@P2'] }, async ({ products, cart }, testInfo) => {
    const email = buildUser(testInfo.workerIndex).email;
    await products.open('/');
    await products.subscribe(email);
    await expect(products.subscribeSuccess, 'AE-20 [P2] home subscription').toContainText('You have been successfully subscribed!');

    await cart.openCart();
    await cart.subscribe(email);
    await expect(cart.subscribeSuccess, 'AE-20 [P2] cart subscription').toContainText('You have been successfully subscribed!');
  });

  test('AE-21 recommended item can be added to cart', { tag: ['@AE-21', '@P2'] }, async ({ products, cart, page }) => {
    await products.open('/');
    const section = page.locator('.recommended_items');
    await section.scrollIntoViewIfNeeded();
    await expect(section.getByRole('heading', { name: /recommended items/i })).toBeVisible();
    const item = section.locator('.item.active .productinfo').first();
    const name = (await item.locator('p').innerText()).trim();
    await item.getByText('Add to cart').click();
    await products.viewCartFromModal();
    expect((await cart.readLines()).map((l) => l.name), 'AE-21 [P2] recommended item in cart').toContain(name);
  });
});
