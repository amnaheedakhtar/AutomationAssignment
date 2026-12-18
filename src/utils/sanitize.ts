/**
 * Redaction applied to anything that leaves the test process: attachments,
 * RCA bundles and AI prompts. Defence in depth — we already use dummy data.
 */
const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
const LONG_DIGITS = /\b\d{12,19}\b/g; // card-like numbers
const SECRET_KV = /\b(password|passwd|pwd|api[_-]?key|token|secret|cvc|card_number|authorization)\b(\s*[:=]\s*)("?)[^\s"&,]+/gi;
const QUERY = /\?[^\s"']*/g;

export function redact(text: string): string {
  return text
    .replace(SECRET_KV, '$1$2$3[REDACTED]')
    .replace(EMAIL, '[EMAIL]')
    .replace(LONG_DIGITS, '[NUMBER]');
}

/** Strip query strings (may contain form values) and redact. */
export function sanitizeUrl(url: string): string {
  return redact(url.replace(QUERY, ''));
}

/** Trim to keep AI context small and relevant. */
export function clip(text: string | undefined, max = 1500): string {
  if (!text) return '';
  return text.length > max ? `${text.slice(0, max)}…[truncated ${text.length - max} chars]` : text;
}

/**
 * Neutralise instruction-like text found in untrusted artifacts before it is
 * shown to a model. The model is also told to treat evidence as data.
 */
export function neutraliseInstructions(text: string): string {
  return text.replace(
    /(ignore (all|any|previous|prior)[^.\n]*|disregard [^.\n]*instructions[^.\n]*|you are now[^.\n]*|system prompt[^.\n]*)/gi,
    '[UNTRUSTED-INSTRUCTION-REMOVED]',
  );
}
