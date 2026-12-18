import { test as base, expect } from '@playwright/test';
import { env } from '../../config/env';
import { AutomationExerciseApi } from '../api/AutomationExerciseApi';
import { buildUser, type UserData } from '../data/user';
import {
  AuthPage,
  CartPage,
  CheckoutPage,
  ContactPage,
  ProductDetailPage,
  ProductsPage,
} from '../pages';
import { log } from '../utils/logger';
import { clip, redact, sanitizeUrl } from '../utils/sanitize';

interface AccountTracker {
  /** Register an account for guaranteed cleanup (also runs when the test fails). */
  track(user: UserData): void;
}

interface Fixtures {
  api: AutomationExerciseApi;
  accounts: AccountTracker;
  /** Fresh identity, NOT yet registered (for UI registration flows). */
  newUser: UserData;
  /** Identity already registered via API 11 and auto-deleted after the test. */
  registeredUser: UserData;
  auth: AuthPage;
  products: ProductsPage;
  detail: ProductDetailPage;
  cart: CartPage;
  checkout: CheckoutPage;
  contact: ContactPage;
}

const BLOCKED = new RegExp(env.blockedThirdPartyHosts.map((h) => h.replace(/\./g, '\\.')).join('|'));
const FIRST_PARTY = new URL(env.baseURL).hostname;

export const test = base.extend<Fixtures>({
  /** Page with ad-noise blocking, consent handling and failure evidence capture. */
  page: async ({ page }, use, testInfo) => {
    await page.context().route(BLOCKED, (route) => route.abort('blockedbyclient'));
    // A consent banner may appear in some regions; dismiss it whenever it blocks an action.
    await page.addLocatorHandler(page.getByRole('button', { name: /^Consent$/ }), async (btn) => {
      await btn.click();
    });

    const consoleErrors: string[] = [];
    const requestFailures: Array<Record<string, unknown>> = [];
    const httpErrors: Array<Record<string, unknown>> = [];

    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(clip(redact(msg.text()), 300));
    });
    page.on('requestfailed', (req) => {
      if (BLOCKED.test(req.url())) return; // our own noise policy, not evidence
      const host = safeHost(req.url());
      requestFailures.push({
        method: req.method(),
        url: sanitizeUrl(req.url()),
        resourceType: req.resourceType(),
        firstParty: host === FIRST_PARTY,
        failure: req.failure()?.errorText ?? 'unknown',
      });
    });
    page.on('response', (res) => {
      if (res.status() >= 400 && safeHost(res.url()) === FIRST_PARTY) {
        httpErrors.push({ status: res.status(), url: sanitizeUrl(res.url()), method: res.request().method() });
      }
    });

    await use(page);

    if (testInfo.status !== testInfo.expectedStatus) {
      const evidence = {
        scenario: testInfo.tags,
        pageUrlAtFailure: sanitizeUrl(page.url()),
        consoleErrors: consoleErrors.slice(-20),
        requestFailures: requestFailures.slice(-20),
        httpErrors: httpErrors.slice(-20),
        annotations: testInfo.annotations,
      };
      await testInfo.attach('rca-evidence', {
        body: JSON.stringify(evidence, null, 2),
        contentType: 'application/json',
      });
    }
  },

  api: async ({ request }, use) => {
    await use(new AutomationExerciseApi(request));
  },

  accounts: async ({ api }, use, testInfo) => {
    const tracked: UserData[] = [];
    await use({ track: (u) => tracked.push(u) });

    const results: Array<{ account: string; status: string }> = [];
    for (const u of tracked) {
      try {
        const res = await api.deleteAccount(u.email, u.password);
        // 200 = deleted; 404 = already deleted by the test itself (e.g. UI delete scenario).
        const ok = res.body.responseCode === 200 || res.body.responseCode === 404;
        results.push({ account: redact(u.email), status: ok ? `cleaned(${res.body.responseCode})` : `FAILED(${res.body.responseCode})` });
      } catch (e) {
        results.push({ account: redact(u.email), status: `ERROR(${(e as Error).message})` });
      }
    }
    if (results.length) {
      log(results.every((r) => r.status.startsWith('cleaned')) ? 'info' : 'warn', 'account-cleanup', {
        test: testInfo.titlePath.join(' > '),
        results,
      });
      await testInfo.attach('cleanup-log', { body: JSON.stringify(results, null, 2), contentType: 'application/json' });
    }
  },

  newUser: async ({ accounts }, use, testInfo) => {
    const user = buildUser(testInfo.workerIndex);
    accounts.track(user); // cleanup even if registration only half-completed
    await use(user);
  },

  registeredUser: async ({ api, accounts }, use, testInfo) => {
    const user = buildUser(testInfo.workerIndex);
    accounts.track(user);
    const res = await api.createAccount(user);
    expect(res.body.responseCode, `fixture: create account via API 11 (${res.body.message})`).toBe(201);
    await use(user);
  },

  auth: async ({ page }, use) => use(new AuthPage(page)),
  products: async ({ page }, use) => use(new ProductsPage(page)),
  detail: async ({ page }, use) => use(new ProductDetailPage(page)),
  cart: async ({ page }, use) => use(new CartPage(page)),
  checkout: async ({ page }, use) => use(new CheckoutPage(page)),
  contact: async ({ page }, use) => use(new ContactPage(page)),
});

export { expect };

function safeHost(url: string): string {
  try {
    return new URL(url).hostname;
  } catch {
    return '';
  }
}
