/**
 * Offline unit tests for the deterministic RCA rules. No browser, no network.
 * Run: npx playwright test --project=rca-unit
 */
import { test, expect } from '@playwright/test';
import { classify, decide } from './classify';
import type { FailureItem, RunMeta } from './types';

const run = (changedFiles: string[] = []): RunMeta => ({
  generatedAt: '', commitSha: 'x', branch: 'b', event: 'local', runUrl: 'local', baseRef: 'HEAD~1',
  changedFiles, reportFound: true, stats: null,
});

const failure = (over: Partial<FailureItem> = {}): FailureItem => ({
  id: 'id', title: 't', titlePath: ['t'], file: 'tests/ui/cart.spec.ts', line: 1, project: 'ui',
  scenarioIds: ['AE-12'], risk: 'P0', outcome: 'unexpected', attempts: 2, passedOnRetry: false,
  firstError: { message: '', stack: '' }, artifacts: { trace: 'trace.zip', screenshot: 's.png', other: [] },
  evidence: null, annotations: [], ...over,
});

const VALUE = 'Error: AE-12 [P0] total\n\nExpected: 2500\nReceived: 2000';
const LOCATOR = "Error: expect(locator).toBeVisible() failed\nLocator: locator('#cartModal')\nExpected: visible\nTimeout: 10000ms\nError: element(s) not found\nCall log:\n  - waiting for locator('#cartModal')";

function verdict(f: FailureItem, r: RunMeta) {
  const { signals, hypotheses } = classify(f, r);
  return decide(hypotheses, signals);
}

test('FI-01: value mismatch + failing spec changed => TEST_SCRIPT_DEFECT', () => {
  const v = verdict(failure({ firstError: { message: VALUE, stack: '' } }), run(['tests/ui/cart.spec.ts']));
  expect(v.classification).toBe('TEST_SCRIPT_DEFECT');
  expect(v.confidence).toBeGreaterThanOrEqual(0.8);
});

test('FI-01 (locator variant): locator timeout + spec changed => TEST_SCRIPT_DEFECT', () => {
  const v = verdict(failure({ firstError: { message: LOCATOR, stack: '' } }), run(['tests/ui/cart.spec.ts']));
  expect(v.classification).toBe('TEST_SCRIPT_DEFECT');
});

test('FI-02: first-party request aborted => ENVIRONMENT_OR_NETWORK, never PRODUCT_DEFECT', () => {
  const f = failure({
    firstError: { message: LOCATOR, stack: '' },
    annotations: [{ type: 'fault-injection', description: 'FI-02' }],
    evidence: { requestFailures: [{ method: 'GET', url: 'https://automationexercise.com/add_to_cart/1', resourceType: 'xhr', firstParty: true, failure: 'net::ERR_FAILED' }] },
  });
  const { signals, hypotheses } = classify(f, run());
  expect(decide(hypotheses, signals).classification).toBe('ENVIRONMENT_OR_NETWORK');
  expect(hypotheses.find((h) => h.category === 'PRODUCT_DEFECT')?.score ?? 0).toBe(0);
});

test('FI-03: injected delay => TIMING_OR_FLAKINESS', () => {
  const f = failure({ firstError: { message: LOCATOR, stack: '' }, annotations: [{ type: 'fault-injection', description: 'FI-03' }] });
  expect(verdict(f, run()).classification).toBe('TIMING_OR_FLAKINESS');
});

test('locator timeout, no code change, no network failure => LOCATOR_OR_UI_CHANGE', () => {
  expect(verdict(failure({ firstError: { message: LOCATOR, stack: '' } }), run()).classification).toBe('LOCATOR_OR_UI_CHANGE');
});

test('passed on retry => TIMING_OR_FLAKINESS even if spec changed', () => {
  const f = failure({ passedOnRetry: true, outcome: 'flaky', firstError: { message: VALUE, stack: '' } });
  expect(verdict(f, run(['tests/ui/cart.spec.ts'])).classification).toBe('TIMING_OR_FLAKINESS');
});

test('unvalidated value mismatch is UNKNOWN, not a product defect', () => {
  const v = verdict(failure({ firstError: { message: VALUE, stack: '' } }), run());
  expect(v.classification).toBe('UNKNOWN');
  expect(v.flags).toContain('BELOW_DECISION_THRESHOLD');
});

test('missing trace lowers confidence', () => {
  const withTrace = verdict(failure({ firstError: { message: VALUE, stack: '' } }), run(['tests/ui/cart.spec.ts']));
  const noTrace = verdict(failure({ firstError: { message: VALUE, stack: '' }, artifacts: { other: [] } }), run(['tests/ui/cart.spec.ts']));
  expect(noTrace.confidence).toBeLessThan(withTrace.confidence);
  expect(noTrace.flags).toContain('TRACE_MISSING');
});

test('browser setup failure => ENVIRONMENT_OR_NETWORK', () => {
  const f = failure({ firstError: { message: "browserType.launch: Executable doesn't exist at /ms-playwright/chromium", stack: '' } });
  expect(verdict(f, run()).classification).toBe('ENVIRONMENT_OR_NETWORK');
});
