import { randomBytes } from 'node:crypto';

export type Title = 'Mr' | 'Mrs';

export interface UserData {
  name: string;
  email: string;
  password: string;
  title: Title;
  birthDay: string; // "1".."31"
  birthMonth: string; // "1".."12" (UI select uses month names; see MONTHS)
  birthYear: string;
  firstName: string;
  lastName: string;
  company: string;
  address1: string;
  address2: string;
  country: string; // must be one of the site's country options
  state: string;
  city: string;
  zipcode: string;
  mobileNumber: string;
}

export const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
] as const;

/**
 * Unique, worker-safe identity. Never reuses a shared account between tests.
 * Uses the reserved example.com domain so no real mailbox is ever targeted.
 */
export function uniqueId(workerIndex = 0): string {
  return `${Date.now().toString(36)}w${workerIndex}${randomBytes(3).toString('hex')}`;
}

export function buildUser(workerIndex = 0, overrides: Partial<UserData> = {}): UserData {
  const id = uniqueId(workerIndex);
  return {
    name: `QA ${id}`,
    email: `qa.${id}@example.com`,
    password: `Pw!${randomBytes(6).toString('hex')}`,
    title: 'Mr',
    birthDay: '15',
    birthMonth: '6',
    birthYear: '1995',
    firstName: 'Test',
    lastName: `User${id.slice(-4)}`,
    company: 'QA Dummy Co',
    address1: `${id.slice(-3)} Test Street`,
    address2: 'Suite 4',
    country: 'Canada',
    state: 'Ontario',
    city: 'Toronto',
    zipcode: 'M5V2T6',
    mobileNumber: '0000000000',
    ...overrides,
  };
}

/** Invented dummy payment data for the practice site only. Never real card data. */
export const DUMMY_PAYMENT = {
  nameOnCard: 'QA Dummy Card',
  cardNumber: '4111111111111111',
  cvc: '123',
  expiryMonth: '12',
  expiryYear: '2030',
} as const;
