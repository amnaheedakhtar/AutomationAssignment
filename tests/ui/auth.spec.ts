import { test, expect } from '../../src/fixtures/test';

test.describe('Authentication', () => {
  test('AE-01 account registration via UI, then UI delete', { tag: ['@AE-01', '@P0'] }, async ({ auth, newUser, api }) => {
    await auth.registerViaUi(newUser);

    // Oracle beyond visibility: the account really exists server-side with our data.
    const stored = await api.getExistingUser(newUser.email);
    expect(stored, 'AE-01 [P0] API 14 record matches registration data').toMatchObject({
      first_name: newUser.firstName,
      last_name: newUser.lastName,
      city: newUser.city,
      zipcode: newUser.zipcode,
    });

    await auth.deleteAccountViaUi();
    const after = await api.verifyLogin(newUser.email, newUser.password);
    expect(after.body.responseCode, 'AE-01 [P0] deleted account can no longer log in').toBe(404);
  });

  test('AE-02 valid login and logout', { tag: ['@AE-02', '@P0', '@smoke'] }, async ({ auth, registeredUser, page }) => {
    await auth.loginViaUi(registeredUser);
    await auth.logout();
    await expect(auth.loggedInAs, 'AE-02 [P0] no session after logout').toHaveCount(0);
    await expect(page.getByTestId('login-button')).toBeVisible();
  });

  test('AE-03 invalid login: wrong password for existing user', { tag: ['@AE-03', '@P0', '@negative'] }, async ({ auth, registeredUser }) => {
    await auth.open('/login');
    await auth.login(registeredUser.email, `${registeredUser.password}x`);
    await expect(auth.loginError, 'AE-03 [P0] error shown').toBeVisible();
    await expect(auth.loggedInAs, 'AE-03 [P0] not logged in').toHaveCount(0);
  });

  test('AE-03 invalid login: unknown email', { tag: ['@AE-03', '@P0', '@negative'] }, async ({ auth, newUser }) => {
    await auth.open('/login');
    await auth.login(newUser.email, newUser.password); // never registered
    await expect(auth.loginError, 'AE-03 [P0] error shown').toBeVisible();
    await expect(auth.loggedInAs).toHaveCount(0);
  });

  test('AE-04 duplicate registration is rejected', { tag: ['@AE-04', '@P1', '@negative'] }, async ({ auth, registeredUser, page }) => {
    await auth.open('/login');
    await auth.startSignup('Another Name', registeredUser.email);
    await expect(auth.signupError, 'AE-04 [P1] duplicate email message').toBeVisible();
    await expect(page, 'AE-04 [P1] stays on login page').toHaveURL(/\/signup|\/login/);
    await expect(page.getByText('Enter Account Information')).toHaveCount(0);
  });
});
