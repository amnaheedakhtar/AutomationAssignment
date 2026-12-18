import { z } from 'zod';

export const CATEGORIES = [
  'PRODUCT_DEFECT',
  'TEST_SCRIPT_DEFECT',
  'LOCATOR_OR_UI_CHANGE',
  'TEST_DATA_OR_STATE',
  'ENVIRONMENT_OR_NETWORK',
  'TIMING_OR_FLAKINESS',
  'THIRD_PARTY_DEPENDENCY',
  'UNKNOWN',
] as const;
export type Category = (typeof CATEGORIES)[number];

export interface RunMeta {
  generatedAt: string;
  commitSha: string;
  branch: string;
  event: string;
  runUrl: string;
  baseRef: string;
  changedFiles: string[];
  reportFound: boolean;
  stats: { expected: number; unexpected: number; flaky: number; skipped: number; durationMs: number } | null;
}

export interface FailureEvidence {
  pageUrlAtFailure?: string;
  consoleErrors?: string[];
  requestFailures?: Array<{ method: string; url: string; resourceType: string; firstParty: boolean; failure: string }>;
  httpErrors?: Array<{ status: number; url: string; method: string }>;
}

export interface FailureItem {
  id: string;
  title: string;
  titlePath: string[];
  file: string;
  line: number;
  project: string;
  scenarioIds: string[];
  risk: 'P0' | 'P1' | 'P2' | 'unknown';
  outcome: 'unexpected' | 'flaky';
  attempts: number;
  passedOnRetry: boolean;
  firstError: { message: string; stack: string; location?: string };
  failedStep?: string;
  artifacts: { trace?: string; screenshot?: string; video?: string; other: string[] };
  evidence: FailureEvidence | null;
  annotations: Array<{ type: string; description?: string }>;
}

export interface Bundle {
  run: RunMeta;
  failures: FailureItem[];
}

export const HypothesisSchema = z.object({
  category: z.enum(CATEGORIES),
  score: z.number().min(0).max(1),
  evidence_for: z.array(z.string()),
  evidence_against: z.array(z.string()),
});
export type Hypothesis = z.infer<typeof HypothesisSchema>;

/** What the model must return. Validated; invalid output is discarded. */
export const AiOpinionSchema = z.object({
  classification: z.enum(CATEGORIES),
  confidence: z.number().min(0).max(1),
  rationale: z.string().max(1500),
  alternatives: z.array(z.string()).max(5),
  validation: z.string().max(500),
  recommended_action: z.string().max(500),
});
export type AiOpinion = z.infer<typeof AiOpinionSchema>;

export interface RcaRecord {
  scenario_id: string;
  test: string;
  location: string;
  classification: Category;
  confidence: number;
  status: 'HYPOTHESIS_PENDING_REVIEW';
  business_severity: 'critical' | 'high' | 'medium' | 'low';
  symptom: string;
  first_failure: string;
  evidence: Array<{ type: string; path?: string; detail?: string }>;
  hypotheses: Hypothesis[];
  alternatives: string[];
  validation: string;
  reproduction: string;
  recommended_action: string;
  owner: string;
  injected_fault: string | null;
  ai: {
    mode: 'deterministic-only' | 'ai-assisted';
    provider?: string;
    model?: string;
    opinion?: AiOpinion;
    agreement?: 'agrees' | 'disagrees' | 'not-applicable';
    error?: string;
    latency_ms?: number;
  };
  flags: string[];
  requires_human_approval: true;
}
