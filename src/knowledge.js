/**
 * The synthetic Woodgrove policy library, chunked by clause.
 *
 * The same files are what you would load into Azure AI Search for the Compliance Reviewer (one search
 * document per clause, with policy_id and clause fields). Code reads them here so the citation guard
 * and the agent can never look at different policy text.
 */

import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const KNOWLEDGE_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', 'knowledge');

export const clauseKey = (policyId, clause) => `${String(policyId ?? '').trim().toUpperCase()} ${String(clause ?? '').trim()}`;

/** Parse one policy markdown file into clause records. */
export function parsePolicy(markdown) {
  const text = String(markdown).replace(/\r\n/g, '\n');
  const fm = /^---\n([\s\S]*?)\n---\n/.exec(text);
  if (!fm) throw new Error('Policy file has no front matter');
  const meta = Object.fromEntries(
    fm[1].split('\n').map((l) => l.split(/:\s*/, 2)).filter((p) => p.length === 2).map(([k, v]) => [k.trim(), v.trim()]),
  );
  const body = text.slice(fm[0].length);
  const clauses = [];
  const re = /^## ([0-9]{1,2}(?:\.[0-9]{1,2}){0,2}) (.+)\n([\s\S]*?)(?=^## |(?![\s\S]))/gm;
  let m;
  while ((m = re.exec(body))) {
    clauses.push({
      key: clauseKey(meta.policy_id, m[1]),
      policy_id: meta.policy_id,
      policy_title: meta.title,
      area: meta.area,
      clause: m[1],
      title: m[2].trim(),
      text: m[3].replace(/\s+/g, ' ').trim(),
    });
  }
  return { meta, clauses };
}

/** @returns {Map<string, object>} clause key -> clause record */
export function loadPolicyIndex(dir = KNOWLEDGE_DIR) {
  const index = new Map();
  for (const f of readdirSync(dir).filter((n) => /^WG-[A-Z]+-.*\.md$/.test(n)).sort()) {
    for (const c of parsePolicy(readFileSync(join(dir, f), 'utf8')).clauses) index.set(c.key, c);
  }
  return index;
}
