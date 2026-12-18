import { test, expect } from '../../src/fixtures/test';
import { buildUser } from '../../src/data/user';

test.describe('User & login API', () => {
  test('API-7 verifyLogin with valid credentials', { tag: ['@AE-05', '@P1', '@api', '@smoke'] }, async ({ api, registeredUser }) => {
    const res = await api.verifyLogin(registeredUser.email, registeredUser.password);
    expect(res.body).toEqual({ responseCode: 200, message: 'User exists!' });
  });

  test('API-8 verifyLogin without email is a bad request', { tag: ['@AE-05', '@P1', '@api', '@negative'] }, async ({ api }) => {
    const res = await api.verifyLoginWithoutEmail('irrelevant');
    expect(res.body).toEqual({ responseCode: 400, message: 'Bad request, email or password parameter is missing in POST request.' });
  });

  test('API-9 DELETE verifyLogin is not supported', { tag: ['@AE-23', '@P1', '@api', '@negative'] }, async ({ api }) => {
    const res = await api.deleteVerifyLogin();
    expect(res.body).toEqual({ responseCode: 405, message: 'This request method is not supported.' });
  });

  test('API-10 verifyLogin with invalid credentials', { tag: ['@AE-03', '@AE-05', '@P0', '@api', '@negative'] }, async ({ api }, testInfo) => {
    const ghost = buildUser(testInfo.workerIndex);
    const res = await api.verifyLogin(ghost.email, ghost.password);
    expect(res.body).toEqual({ responseCode: 404, message: 'User not found!' });
  });

  test('API-11..14 account CRUD lifecycle', { tag: ['@AE-22', '@P1', '@api'] }, async ({ api, accounts }, testInfo) => {
    const user = buildUser(testInfo.workerIndex);
    accounts.track(user);

    await test.step('API-11 create', async () => {
      const res = await api.createAccount(user);
      expect(res.body).toEqual({ responseCode: 201, message: 'User created!' });
    });

    await test.step('API-11 negative: duplicate create rejected', async () => {
      const res = await api.createAccount(user);
      expect(res.body.responseCode, 'AE-22 duplicate email').toBe(400);
    });

    await test.step('API-14 read back equals source data', async () => {
      const stored = await api.getExistingUser(user.email);
      expect(stored).toMatchObject({
        name: user.name,
        email: user.email,
        first_name: user.firstName,
        last_name: user.lastName,
        address1: user.address1,
        city: user.city,
        zipcode: user.zipcode,
        country: user.country,
      });
    });

    const updated = { ...user, city: 'Ottawa', address1: '99 Updated Road' };

    await test.step('API-13 update and verify persisted', async () => {
      const res = await api.updateAccount(updated);
      expect(res.body).toEqual({ responseCode: 200, message: 'User updated!' });
      expect(await api.getExistingUser(user.email)).toMatchObject({ city: 'Ottawa', address1: '99 Updated Road' });
    });

    await test.step('API-12 delete and verify gone', async () => {
      const res = await api.deleteAccount(user.email, user.password);
      expect(res.body).toEqual({ responseCode: 200, message: 'Account deleted!' });
      const read = await api.getUserByEmail(user.email);
      expect(read.body.responseCode, 'API-14 after delete').toBe(404);
    });
  });
});
