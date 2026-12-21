/**
 * Redaction and leak checks for content that leaves a private context.
 *
 * Jira stories and Confluence pages are read by many more people than the complaint or the email a
 * product owner pasted into the idea. Before an agent draft is written to either, customer
 * identifiers and contact details are removed. The same function redacts telemetry and the steering
 * summary. Patterns are a floor: they catch the common shapes, not every possible identifier.
 */

export const REDACTION_PATTERNS = Object.freeze([
  { kind: 'email', re: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g },
  { kind: 'bank-account', re: /\b\d{3}-\d{3}\s+\d{6,10}\b/g },
  { kind: 'card-number', re: /\b(?:\d[ -]?){13,19}\b/g },
  { kind: 'member-number', re: /\b(?:member|customer|account|client)\s*(?:no\.?|number|#|id)?\s*[:#]?\s*[A-Z]{0,3}\d{6,12}\b/gi },
  { kind: 'tax-file-number', re: /\b\d{3}\s\d{3}\s\d{3}\b/g },
  { kind: 'phone', re: /(?:\+61\s?|\b0)[2-478](?:[ -]?\d){8}\b/g },
  { kind: 'date-of-birth', re: /\b(?:dob|date of birth|born)\s*[:\-]?\s*\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4}\b/gi },
]);

/**
 * @param {string} text
 * @param {{ keepEmailDomains?: string[] }} [options]  Staff addresses at these domains are kept.
 * @returns {{ text: string, redactions: string[] }}
 */
export function redact(text, { keepEmailDomains = [] } = {}) {
  const kinds = new Set();
  let s = String(text ?? '');
  const keep = keepEmailDomains.map((d) => d.toLowerCase());
  for (const { kind, re } of REDACTION_PATTERNS) {
    s = s.replace(re, (match) => {
      if (kind === 'email' && keep.includes(match.split('@')[1].toLowerCase())) return match;
      kinds.add(kind);
      return `[${kind} removed]`;
    });
  }
  return { text: s, redactions: [...kinds] };
}

/** Redact every string value in a plain object, recursively. */
export function redactDeep(value, options) {
  const kinds = new Set();
  const walk = (v) => {
    if (typeof v === 'string') {
      const r = redact(v, options);
      r.redactions.forEach((k) => kinds.add(k));
      return r.text;
    }
    if (Array.isArray(v)) return v.map(walk);
    if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, walk(x)]));
    return v;
  };
  return { value: walk(value), redactions: [...kinds] };
}
