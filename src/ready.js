/**
 * Definition of ready, checked by code.
 *
 * The Story Writer drafts stories and says whether it thinks they are ready. Code checks, and code's
 * answer is the one that counts. The rules follow WG-CHG 2.1:
 *
 *   - every story has at least one acceptance criterion, in given / when / then form
 *   - every criterion is testable: no vague words without a measurable value
 *   - no TBD, TBC, TODO or "to be confirmed" anywhere in a story
 *   - every linked compliance finding exists and is not open or awaiting review
 *   - every finding accepted as a condition is implemented by at least one story
 *   - no blocking finding is open anywhere on the item
 */

export const VAGUE_WORDS = Object.freeze([
  'user-friendly', 'user friendly', 'intuitive', 'seamless', 'seamlessly', 'fast', 'quickly', 'easy', 'easily',
  'appropriate', 'appropriately', 'as needed', 'as required', 'where possible', 'robust', 'etc',
  'and so on', 'works well', 'properly', 'correctly',
]);

const PLACEHOLDER_RE = /\b(?:TBD|TBC|TODO|to be (?:confirmed|decided|determined)|\?\?\?)\b|\?\?\?/i;
const NUMBER_RE = /\d/;

const storyText = (s) => [s.title, s.user_story, s.notes, ...(s.acceptance_criteria ?? []).flatMap((c) => [c.given, c.when, c.then])].join(' \n ');

function vagueIn(text) {
  const t = ` ${String(text ?? '').toLowerCase()} `;
  return VAGUE_WORDS.filter((w) => new RegExp(`[^a-z]${w.replace(/[-/\\^$*+?.()|[\]{}]/g, '\\$&')}[^a-z]`).test(t));
}

/**
 * @param {{ stories: object[], findings: object[] }} input
 * @returns {{ ready: boolean, problems: Array<{ story: string|null, code: string, message: string }> }}
 */
export function checkDefinitionOfReady({ stories = [], findings = [] }) {
  const problems = [];
  const add = (story, code, message) => problems.push({ story, code, message });
  const byId = new Map(findings.map((f) => [f.id, f]));

  if (stories.length === 0) add(null, 'no-stories', 'There are no stories.');

  for (const s of stories) {
    const ac = s.acceptance_criteria ?? [];
    if (ac.length === 0) add(s.id, 'no-acceptance-criteria', `${s.id} has no acceptance criteria.`);
    ac.forEach((c, i) => {
      const n = i + 1;
      if (![c.given, c.when, c.then].every((p) => String(p ?? '').trim().length >= 3)) {
        add(s.id, 'criterion-incomplete', `${s.id} criterion ${n} is missing a given, when or then.`);
      }
      const vague = vagueIn(c.then);
      if (vague.length && !NUMBER_RE.test(c.then)) {
        add(s.id, 'criterion-not-testable', `${s.id} criterion ${n} is not testable: "${vague.join('", "')}" with no measurable value.`);
      }
    });
    if (PLACEHOLDER_RE.test(storyText(s))) add(s.id, 'placeholder-text', `${s.id} contains TBD, TBC, TODO or "to be confirmed".`);
    for (const fid of s.linked_findings ?? []) {
      const f = byId.get(fid);
      if (!f) add(s.id, 'unknown-finding', `${s.id} links finding ${fid}, which does not exist.`);
      else if (f.state === 'open' || f.state === 'needs_human_review') {
        add(s.id, 'linked-finding-open', `${s.id} links finding ${fid}, which is still ${f.state.replace(/_/g, ' ')}.`);
      }
    }
  }

  const linked = new Set(stories.flatMap((s) => s.linked_findings ?? []));
  for (const f of findings) {
    if (f.state === 'accepted' && !linked.has(f.id)) {
      add(null, 'condition-not-implemented', `Finding ${f.id} was accepted as a condition but no story implements it.`);
    }
    if (f.severity === 'blocking' && (f.state === 'open' || f.state === 'needs_human_review')) {
      add(null, 'blocking-finding-open', `Blocking finding ${f.id} is still open.`);
    }
  }

  return { ready: problems.length === 0, problems };
}
