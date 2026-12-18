/**
 * Non-secret environment settings. Secrets (AI_API_KEY) are read only from
 * process env / CI secrets and never written to reports.
 */
export const env = {
  baseURL: process.env.BASE_URL ?? 'https://automationexercise.com',
  /** Keep traffic to the public practice site low. */
  workers: Number(process.env.PW_WORKERS ?? 2),
  retries: process.env.CI ? 1 : 0,
  faultInjection: process.env.FAULT_INJECTION ?? '',
  /** Third-party ad/consent hosts blocked to remove noise (not an anti-bot bypass). */
  blockedThirdPartyHosts: [
    'googlesyndication.com',
    'doubleclick.net',
    'googleadservices.com',
    'adservice.google.com',
    'google-analytics.com',
    'googletagmanager.com',
    'fundingchoicesmessages.google.com',
  ],
} as const;
