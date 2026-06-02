/**
 * Secret redaction. Everything that could reach a log, stdout, or the spend
 * ledger passes through here. Never let APIFY_TOKEN or cookie material escape.
 */

const SECRET_KEYS = /^(apify_token|token|authorization|cookie|cookies|password|secret)$/i;
const APIFY_TOKEN_RE = /apify_api_[A-Za-z0-9]+/g;
const BEARER_RE = /(Bearer\s+)\S+/gi;
const GENERIC_SECRET_RE = /\b(token|secret|password|api[-_]?key)\s*=\s*\S+/gi;

/** Replace known secret patterns inside a free-text string. */
export function redactString(input: string): string {
  return input
    .replace(APIFY_TOKEN_RE, 'apify_api_***')
    .replace(BEARER_RE, '$1***')
    .replace(GENERIC_SECRET_RE, (_, k: string) => `${k}=***`);
}

/** Deep-redact an object/array for safe serialization. */
export function redact(value: unknown): unknown {
  if (typeof value === 'string') return redactString(value);
  if (Array.isArray(value)) return value.map(redact);
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) {
      out[k] = SECRET_KEYS.test(k) ? '***' : redact(v);
    }
    return out;
  }
  return value;
}
