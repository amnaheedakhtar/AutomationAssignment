/**
 * RCA analyzer (Hypothesize -> Recommend -> Publish).
 * 1. Deterministic classification always runs (works with AI disabled).
 * 2. If configured, an AI opinion is requested and MERGED under strict rules:
 *    the model can never silently override evidence, never upgrade an injected
 *    fault to PRODUCT_DEFECT, and every record requires human approval.
 * 3. Writes reports/rca/rca-report.json, rca-summary.md and audit.jsonl.
 * Exit code is always 0: the test step owns pass/fail.
 */
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { collect } from './collect';
import { classify, decide, DECISION_THRESHOLD, type Signals } from './classify';
import { aiConfig, aiOpinion, audit } from './ai';
import type { Bundle, Category, FailureItem, RcaRecord } from './types';

const OUT = 'reports/rca';

const OWNER: Record<Category, string> = {
  PRODUCT_DEFECT: 'Product/dev team (after QA validation)',
  TEST_SCRIPT_DEFECT: 'QA automation engineer',
  LOCATOR_OR_UI_CHANGE: 'QA automation engineer',
  TEST_DATA_OR_STATE: 'QA automation engineer',
  ENVIRONMENT_OR_NETWORK: 'CI/infra owner',
  TIMING_OR_FLAKINESS: 'QA automation engineer',
  THIRD_PARTY_DEPENDENCY: 'QA lead (assess dependency)',
  UNKNOWN: 'QA automation engineer (triage)',
};

const ACTION: Record<Category, string> = {
  PRODUCT_DEFECT: 'Re-run isolated; reproduce manually; if confirmed, raise a defect with trace and steps. Do not change the test.',
  TEST_SCRIPT_DEFECT: 'Review the diff of the failing spec/page object; propose a minimal patch on a branch; prove pass after fix.',
  LOCATOR_OR_UI_CHANGE: 'Open trace/DOM snapshot; confirm the element changed; update locator per policy (role/label first). No timeout increases.',
  TEST_DATA_OR_STATE: 'Check fixture uniqueness and cleanup logs; fix data generation or isolation.',
  ENVIRONMENT_OR_NETWORK: 'Inspect request failures; re-run when the site/network is healthy; do not file a product defect.',
  TIMING_OR_FLAKINESS: 'Reproduce with --repeat-each; find the missing synchronization (web-first assertion / wait for response). No fixed sleeps.',
  THIRD_PARTY_DEPENDENCY: 'Confirm the third-party host is the trigger; consider stubbing/blocking it in tests.',
  UNKNOWN: 'Insufficient evidence. Re-run isolated with trace, inspect artifacts, and classify manually.',
};

function severity(f: FailureItem, c: Category): RcaRecord['business_severity'] {
  if (c === 'PRODUCT_DEFECT' && f.risk === 'P0') return 'critical';
  return f.risk === 'P0' ? 'high' : f.risk === 'P1' ? 'medium' : 'low';
}

function symptom(f: FailureItem): string {
  const lines = f.firstError.message.split('\n').map((l) => l.trim()).filter(Boolean);
  const head = lines[0] ?? 'no error message';
  const exp = lines.find((l) => l.startsWith('Expected'));
  const rec = lines.find((l) => l.startsWith('Received'));
  return [head, exp, rec].filter(Boolean).join(' | ').slice(0, 400);
}

function evidenceList(f: FailureItem, s: Signals): RcaRecord['evidence'] {
  const ev: RcaRecord['evidence'] = [];
  if (f.artifacts.trace) ev.push({ type: 'trace', path: f.artifacts.trace });
  if (f.artifacts.screenshot) ev.push({ type: 'screenshot', path: f.artifacts.screenshot });
  if (f.artifacts.video) ev.push({ type: 'video', path: f.artifacts.video });
  if (f.firstError.location) ev.push({ type: 'failing-assertion', path: f.firstError.location });
  if (f.failedStep) ev.push({ type: 'failed-step', detail: f.failedStep });
  for (const r of f.evidence?.requestFailures?.slice(0, 5) ?? []) {
    ev.push({ type: r.firstParty ? 'request-failure(first-party)' : 'request-failure(third-party)', detail: `${r.method} ${r.url} -> ${r.failure}` });
  }
  for (const h of f.evidence?.httpErrors?.slice(0, 5) ?? []) ev.push({ type: 'http-error', detail: `${h.method} ${h.url} -> ${h.status}` });
  if (s.testFileChanged || s.testCodeChanged) ev.push({ type: 'code-diff', detail: 'test/src files changed since base ref (see run.changedFiles)' });
  if (f.passedOnRetry) ev.push({ type: 'retry', detail: `passed on retry after ${f.attempts - 1} failure(s)` });
  return ev;
}

async function analyzeOne(f: FailureItem, bundle: Bundle, cfg: ReturnType<typeof aiConfig>): Promise<RcaRecord> {
  const { signals, hypotheses } = classify(f, bundle.run);
  const decision = decide(hypotheses, signals);
  let { classification, confidence } = decision;
  const flags = decision.flags;
  const ai: RcaRecord['ai'] = { mode: 'deterministic-only' };

  if (cfg.enabled) {
    const r = await aiOpinion(cfg, f, bundle.run.changedFiles, hypotheses);
    Object.assign(ai, { mode: 'ai-assisted', provider: cfg.provider, model: cfg.model, latency_ms: r.latencyMs });
    if (r.error) ai.error = r.error;
    if (r.opinion) {
      ai.opinion = r.opinion;
      let aiClass = r.opinion.classification;
      if (signals.injectedFault && aiClass === 'PRODUCT_DEFECT') {
        flags.push('AI_PRODUCT_DEFECT_ON_INJECTED_FAULT_REJECTED');
        aiClass = 'UNKNOWN';
      }
      if (aiClass === classification) {
        ai.agreement = 'agrees';
        confidence = Math.min(0.95, Math.round((confidence + 0.05) * 100) / 100);
      } else if (classification === 'UNKNOWN' && aiClass !== 'UNKNOWN' && r.opinion.confidence >= 0.6) {
        // AI may propose a category only where rules had none — capped and flagged.
        ai.agreement = 'disagrees';
        classification = aiClass === 'PRODUCT_DEFECT' ? 'UNKNOWN' : aiClass;
        confidence = Math.min(0.6, r.opinion.confidence);
        flags.push('AI_PROPOSED_CATEGORY_REVIEW_REQUIRED');
      } else {
        ai.agreement = 'disagrees';
        confidence = Math.max(0.05, Math.round((confidence - 0.1) * 100) / 100);
        flags.push('AI_DISAGREES_REVIEW_REQUIRED');
      }
      if (confidence < DECISION_THRESHOLD && classification !== 'UNKNOWN') {
        classification = 'UNKNOWN';
        flags.push('BELOW_DECISION_THRESHOLD_AFTER_MERGE');
      }
    }
  } else {
    ai.agreement = 'not-applicable';
  }

  const alternatives = hypotheses.filter((h) => h.category !== classification && h.score > 0).map((h) => `${h.category} (${h.score})`);
  if (ai.opinion && ai.opinion.classification !== classification) alternatives.push(`AI suggested ${ai.opinion.classification} (${ai.opinion.confidence})`);

  const reproduce = `npx playwright test ${f.file}:${f.line} --project=${f.project} --repeat-each=3 --retries=0`;
  return {
    scenario_id: f.scenarioIds.join(',') || 'unmapped',
    test: f.titlePath.join(' > '),
    location: `${f.file}:${f.line}`,
    classification,
    confidence,
    status: 'HYPOTHESIS_PENDING_REVIEW',
    business_severity: severity(f, classification),
    symptom: symptom(f),
    first_failure: f.failedStep ?? f.firstError.location ?? 'see trace',
    evidence: evidenceList(f, signals),
    hypotheses,
    alternatives,
    validation: `Re-run isolated (${reproduce}); open trace (npx playwright show-trace ${f.artifacts.trace ?? '<trace.zip>'}); compare with diff ${bundle.run.baseRef}..HEAD.`,
    reproduction: reproduce,
    recommended_action: ACTION[classification],
    owner: OWNER[classification],
    injected_fault: signals.injectedFault,
    ai,
    flags,
    requires_human_approval: true,
  };
}

function markdown(bundle: Bundle, records: RcaRecord[], aiNote: string): string {
  const r = bundle.run;
  const st = r.stats;
  const lines = [
    '# RCA summary',
    '',
    `- Commit: \`${r.commitSha.slice(0, 12)}\` on \`${r.branch}\` (${r.event})`,
    `- Run: ${r.runUrl}`,
    `- Report found: ${r.reportFound ? 'yes' : '**NO — tests may not have run; check the test step log**'}`,
    st ? `- Results: ${st.expected} passed, ${st.unexpected} failed, ${st.flaky} flaky, ${st.skipped} skipped in ${(st.durationMs / 1000).toFixed(0)}s` : '- Results: n/a',
    `- RCA mode: ${aiNote}`,
    '',
  ];
  if (!records.length) {
    lines.push(r.reportFound ? 'No failing or flaky tests. Nothing to classify.' : 'No data to classify.');
    return lines.join('\n');
  }
  lines.push('| Scenario | Test | Classification | Confidence | Severity | Flags |', '|---|---|---|---|---|---|');
  for (const x of records) {
    lines.push(`| ${x.scenario_id} | ${x.test.replace(/\|/g, '/')} | **${x.classification}** | ${x.confidence} | ${x.business_severity} | ${x.flags.join(', ') || '-'} |`);
  }
  for (const x of records) {
    lines.push('', `## ${x.scenario_id} — ${x.classification} (${x.confidence})`, '', `**Symptom:** ${x.symptom}`, '', `**First failure:** ${x.first_failure}`);
    if (x.injected_fault) lines.push('', `**Injected fault:** ${x.injected_fault} (test-controlled; not a product defect)`);
    lines.push('', '**Hypotheses (ranked):**');
    for (const h of x.hypotheses) {
      lines.push(`- ${h.category} — ${h.score}`);
      for (const e of h.evidence_for) lines.push(`  - for: ${e}`);
      for (const e of h.evidence_against) lines.push(`  - against: ${e}`);
    }
    lines.push('', '**Evidence:**', ...x.evidence.map((e) => `- ${e.type}: ${e.path ?? e.detail ?? ''}`));
    if (x.ai.opinion) lines.push('', `**AI opinion (${x.ai.agreement}):** ${x.ai.opinion.classification} (${x.ai.opinion.confidence}) — ${x.ai.opinion.rationale}`);
    if (x.ai.error) lines.push('', `**AI error:** ${x.ai.error} (deterministic result used)`);
    lines.push('', `**Validate:** ${x.validation}`, '', `**Recommended action:** ${x.recommended_action} — owner: ${x.owner}`, '', '**Status:** HYPOTHESIS_PENDING_REVIEW — requires human approval.');
  }
  return lines.join('\n');
}

export async function analyze(): Promise<void> {
  mkdirSync(OUT, { recursive: true });
  const bundlePath = path.join(OUT, 'bundle.json');
  const bundle: Bundle = existsSync(bundlePath) ? JSON.parse(readFileSync(bundlePath, 'utf8')) : collect();
  const cfg = aiConfig();
  const aiNote = cfg.enabled ? `AI-assisted (${cfg.provider}/${cfg.model}) + deterministic rules` : `deterministic only — ${cfg.reason}`;
  audit({ step: 'analyze-start', failures: bundle.failures.length, mode: aiNote, commit: bundle.run.commitSha });

  const records: RcaRecord[] = [];
  for (const f of bundle.failures) records.push(await analyzeOne(f, bundle, cfg));

  const counts = records.reduce<Record<string, number>>((acc, r) => ({ ...acc, [r.classification]: (acc[r.classification] ?? 0) + 1 }), {});
  const report = { run: bundle.run, mode: aiNote, summary: { failures: records.length, byClassification: counts }, records };
  writeFileSync(path.join(OUT, 'rca-report.json'), JSON.stringify(report, null, 2));
  const md = markdown(bundle, records, aiNote);
  writeFileSync(path.join(OUT, 'rca-summary.md'), md);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${md}\n`);
  audit({ step: 'analyze-end', classifications: counts });
  console.log(`[rca:analyze] ${records.length} record(s); ${aiNote}; -> ${OUT}/rca-report.json, rca-summary.md`);
}

if (require.main === module) {
  analyze().catch((e) => {
    console.error(`[rca:analyze] unexpected error (test result unaffected): ${(e as Error).message}`);
  });
}
