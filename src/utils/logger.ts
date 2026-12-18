import { redact } from './sanitize';

type Level = 'info' | 'warn' | 'error';

/** Minimal structured logger; output is redacted before printing. */
export function log(level: Level, event: string, data: Record<string, unknown> = {}): void {
  const line = JSON.stringify({ ts: new Date().toISOString(), level, event, ...data });
  const safe = redact(line);
  if (level === 'error') console.error(safe);
  else if (level === 'warn') console.warn(safe);
  else console.log(safe);
}
