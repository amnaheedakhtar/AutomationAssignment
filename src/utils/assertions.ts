import { expect } from '@playwright/test';
import type { AddressBlock } from '../pages/CheckoutPage';
import type { UserData } from '../data/user';

/**
 * Field-by-field comparison against the source fixture (not "text is present").
 * `label` should include scenario ID and risk, e.g. "AE-16 [P0] delivery".
 */
export function expectAddressMatchesUser(actual: AddressBlock, user: UserData, label: string): void {
  const title = user.title === 'Mr' ? 'Mr.' : 'Mrs.';
  expect(actual.fullName, `${label}: name`).toBe(`${title} ${user.firstName} ${user.lastName}`);
  expect(actual.lines, `${label}: company/address lines`).toEqual([user.company, user.address1, user.address2]);
  expect(actual.cityStateZip, `${label}: city/state/zip`).toBe(`${user.city} ${user.state} ${user.zipcode}`);
  expect(actual.country, `${label}: country`).toBe(user.country);
  expect(actual.phone, `${label}: phone`).toBe(user.mobileNumber);
}
