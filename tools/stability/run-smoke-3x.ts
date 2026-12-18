/**
 * Repeatability gate: runs the @smoke subset three times in a row and records
 * each run's outcome. Every failure is triaged via the RCA output, never hidden.
 */
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const OUT = 'reports/stability';
mkdirSync(OUT, { recursive: true });
const runs: Array<{ run: number; exitCode: number | null; stats: unknown; startedAt: string }> = [];

for (let i = 1; i <= 3; i++) {
  const startedAt = new Date().toISOString();
  console.log(`\n=== Smoke run ${i}/3 ===`);
  const res = spawnSync('npx', ['playwright', 'test', '--grep', '@smoke', '--retries=0'], { stdio: 'inherit', shell: process.platform === 'win32' });
  let stats: unknown = null;
  if (existsSync('reports/playwright-results.json')) {
    const json = JSON.parse(readFileSync('reports/playwright-results.json', 'utf8'));
    stats = json.stats;
    cpSync('reports/playwright-results.json', `${OUT}/run-${i}.json`);
  }
  if (res.status !== 0) {
    spawnSync('npm', ['run', 'rca', '--silent'], { stdio: 'inherit', shell: process.platform === 'win32' });
    if (existsSync('reports/rca/rca-summary.md')) cpSync('reports/rca/rca-summary.md', `${OUT}/run-${i}-rca.md`);
  }
  runs.push({ run: i, exitCode: res.status, stats, startedAt });
}

const allPassed = runs.every((r) => r.exitCode === 0);
writeFileSync(`${OUT}/summary.json`, JSON.stringify({ allPassed, runs }, null, 2));
console.log(`\nStability: ${allPassed ? '3/3 clean runs' : 'failures present — triage each one (see reports/stability/*-rca.md)'}`);
process.exit(allPassed ? 0 : 1);
