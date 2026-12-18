/**
 * Deterministic failure collector (Detect + Collect stages).
 * Reads the Playwright JSON report and writes reports/rca/bundle.json.
 * Never throws on missing input: a missing report is itself recorded.
 */
import { execSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { clip, redact } from '../../src/utils/sanitize';
import type { Bundle, FailureEvidence, FailureItem, RunMeta } from './types';

const REPORT = process.env.PW_JSON_REPORT ?? 'reports/playwright-results.json';
const OUT_DIR = 'reports/rca';

// Minimal shape of Playwright's JSON reporter output that we rely on.
interface PwAttachment { name: string; contentType: string; path?: string; body?: string }
interface PwError { message?: string; stack?: string; location?: { file: string; line: number; column: number } }
interface PwResult { retry: number; status: string; error?: PwError; errors?: PwError[]; attachments: PwAttachment[]; steps?: PwStep[] }
interface PwStep { title: string; error?: PwError; steps?: PwStep[] }
interface PwTest { projectName: string; status: string; annotations: Array<{ type: string; description?: string }>; results: PwResult[] }
interface PwSpec { title: string; file: string; line: number; tags?: string[]; tests: PwTest[] }
interface PwSuite { title: string; file?: string; specs?: PwSpec[]; suites?: PwSuite[] }
interface PwReport { config?: { rootDir?: string }; suites: PwSuite[]; stats?: { expected: number; unexpected: number; flaky: number; skipped: number; duration: number } }

// eslint-disable-next-line no-control-regex -- stripping terminal colour codes from error text
const ANSI = /\u001b\[[0-9;]*m/g;
const strip = (s = '') => s.replace(ANSI, '');

function git(cmd: string): string {
  try {
    return execSync(`git ${cmd}`, { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
  } catch {
    return '';
  }
}

function runMeta(reportFound: boolean, report?: PwReport): RunMeta {
  const baseRef = process.env.RCA_BASE_REF || 'HEAD~1';
  const committed = git(`diff --name-only ${baseRef} HEAD`).split('\n');
  const uncommitted = git('diff --name-only HEAD').split('\n');
  const changedFiles = [...new Set([...committed, ...uncommitted].filter(Boolean))];
  const server = process.env.GITHUB_SERVER_URL;
  return {
    generatedAt: new Date().toISOString(),
    commitSha: process.env.GITHUB_SHA || git('rev-parse HEAD') || 'unknown',
    branch: process.env.GITHUB_HEAD_REF || process.env.GITHUB_REF_NAME || git('rev-parse --abbrev-ref HEAD') || 'unknown',
    event: process.env.GITHUB_EVENT_NAME || 'local',
    runUrl: server ? `${server}/${process.env.GITHUB_REPOSITORY}/actions/runs/${process.env.GITHUB_RUN_ID}` : 'local',
    baseRef,
    changedFiles,
    reportFound,
    stats: report?.stats
      ? { ...report.stats, durationMs: Math.round(report.stats.duration) }
      : null,
  };
}

/** Deepest step that carries an error = the step where the failure started. */
function failedStep(steps: PwStep[] = [], trail: string[] = []): string | undefined {
  for (const s of steps) {
    if (s.error) return failedStep(s.steps, [...trail, s.title]) ?? [...trail, s.title].join(' > ');
  }
  return undefined;
}

function decodeEvidence(atts: PwAttachment[]): FailureEvidence | null {
  const a = atts.find((x) => x.name === 'rca-evidence');
  if (!a) return null;
  try {
    const raw = a.body ? Buffer.from(a.body, 'base64').toString('utf8') : a.path && existsSync(a.path) ? readFileSync(a.path, 'utf8') : '';
    return raw ? (JSON.parse(raw) as FailureEvidence) : null;
  } catch {
    return null;
  }
}

let rootDir = '';

function toFailure(spec: PwSpec, test: PwTest, titlePath: string[]): FailureItem {
  const failedResults = test.results.filter((r) => r.status !== 'passed' && r.status !== 'skipped');
  const first = failedResults[0] ?? test.results[0];
  const err = first?.error ?? first?.errors?.[0] ?? {};
  const allAtts = test.results.flatMap((r) => r.attachments);
  const pick = (name: string) => allAtts.find((a) => a.name === name && a.path)?.path;
  const tags = spec.tags ?? [];
  const ids = [...new Set([...tags, spec.title].join(' ').match(/AE-\d{2}|API-\d+/g) ?? [])];
  const risk = (tags.map((t) => t.replace('@', '')).find((t) => /^P[0-2]$/.test(t)) as FailureItem['risk']) ?? 'unknown';
  const rel = (p?: string) => (p ? path.relative(process.cwd(), p) : undefined);
  // spec.file is relative to config.rootDir; make it repo-relative so it matches git diff paths.
  const file = rootDir ? path.relative(process.cwd(), path.join(rootDir, spec.file)) : spec.file;

  return {
    id: `${file}:${spec.line}:${test.projectName}`,
    title: spec.title,
    titlePath,
    file,
    line: spec.line,
    project: test.projectName,
    scenarioIds: ids,
    risk,
    outcome: test.status === 'flaky' ? 'flaky' : 'unexpected',
    attempts: test.results.length,
    passedOnRetry: test.status === 'flaky',
    firstError: {
      message: clip(redact(strip(err.message)), 2000),
      stack: clip(redact(strip(err.stack)), 2500),
      location: err.location ? `${path.relative(process.cwd(), err.location.file)}:${err.location.line}` : undefined,
    },
    failedStep: failedStep(first?.steps),
    artifacts: {
      trace: rel(pick('trace')),
      screenshot: rel(pick('screenshot')),
      video: rel(pick('video')),
      other: allAtts.filter((a) => a.path && !['trace', 'screenshot', 'video'].includes(a.name)).map((a) => rel(a.path)!),
    },
    evidence: decodeEvidence(allAtts),
    annotations: test.annotations,
  };
}

function walk(suite: PwSuite, trail: string[], out: FailureItem[]): void {
  const here = suite.title ? [...trail, suite.title] : trail;
  for (const spec of suite.specs ?? []) {
    for (const t of spec.tests) {
      if (t.status === 'unexpected' || t.status === 'flaky') out.push(toFailure(spec, t, [...here, spec.title]));
    }
  }
  for (const s of suite.suites ?? []) walk(s, here, out);
}

export function collect(): Bundle {
  mkdirSync(OUT_DIR, { recursive: true });
  let bundle: Bundle;
  if (!existsSync(REPORT)) {
    console.warn(`[rca:collect] No report at ${REPORT}. Recording NO_REPORT (tests may not have run).`);
    bundle = { run: runMeta(false), failures: [] };
  } else {
    let report: PwReport | undefined;
    try {
      report = JSON.parse(readFileSync(REPORT, 'utf8')) as PwReport;
    } catch (e) {
      console.warn(`[rca:collect] Report unreadable: ${(e as Error).message}`);
    }
    rootDir = report?.config?.rootDir ?? '';
    const failures: FailureItem[] = [];
    for (const s of report?.suites ?? []) walk(s, [], failures);
    bundle = { run: runMeta(!!report, report), failures };
  }
  writeFileSync(path.join(OUT_DIR, 'bundle.json'), JSON.stringify(bundle, null, 2));
  console.log(`[rca:collect] ${bundle.failures.length} failing/flaky test(s) collected -> ${OUT_DIR}/bundle.json`);
  return bundle;
}

if (require.main === module) {
  try {
    collect();
  } catch (e) {
    // Never fail the pipeline from the collector; the test step owns the result.
    console.error(`[rca:collect] unexpected error: ${(e as Error).message}`);
  }
}
