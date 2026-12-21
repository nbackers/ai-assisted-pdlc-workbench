/**
 * Outbound allow-list for email and Teams, and the steering summary.
 *
 * Anything that leaves the workbench by email or Teams passes through here. Recipients must be at an
 * allowed domain, matched exactly on the part after the last "@" (so "woodgrovebank.com.example.net"
 * and "someone@example.net@woodgrovebank.com" fail). Teams channel posts must target an allowed
 * channel key. One bad recipient blocks the whole send: fail closed, never "send to the good ones".
 */

import { DEFAULT_CONFIG } from './config.js';
import { redact } from './redact.js';
import { STATE_LABELS, STATES } from './gates.js';
import { ROLE_LABELS } from './approvals.js';

const EMAIL_RE = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+$/;

/**
 * @param {string[]} recipients
 * @param {{ allowedDomains?: string[] }} [config]
 * @returns {{ ok: boolean, allowed: string[], blocked: Array<{ recipient: string, reason: string }> }}
 */
export function checkRecipients(recipients, { allowedDomains = DEFAULT_CONFIG.allowedDomains } = {}) {
  const allowedSet = new Set(allowedDomains.map((d) => d.toLowerCase()));
  const allowed = [];
  const blocked = [];
  const list = Array.isArray(recipients) ? recipients : [];
  if (list.length === 0) blocked.push({ recipient: '', reason: 'no-recipients' });
  for (const raw of list) {
    const r = String(raw ?? '').trim();
    if (!EMAIL_RE.test(r)) {
      blocked.push({ recipient: r, reason: 'not-an-email-address' });
      continue;
    }
    const domain = r.slice(r.lastIndexOf('@') + 1).toLowerCase();
    if (!allowedSet.has(domain)) blocked.push({ recipient: r, reason: 'domain-not-allowed' });
    else allowed.push(r.toLowerCase());
  }
  return { ok: blocked.length === 0, allowed, blocked };
}

/**
 * @param {{ type: 'channel', channel: string } | { type: 'chat', members: string[] }} target
 * @returns {{ ok: boolean, reason?: string, blocked?: object[] }}
 */
export function checkTeamsTarget(target, config = DEFAULT_CONFIG) {
  if (target?.type === 'channel') {
    return config.allowedChannels.includes(target.channel) ? { ok: true } : { ok: false, reason: 'channel-not-allowed' };
  }
  if (target?.type === 'chat') {
    const r = checkRecipients(target.members, config);
    return r.ok ? { ok: true } : { ok: false, reason: 'member-not-allowed', blocked: r.blocked };
  }
  return { ok: false, reason: 'unknown-target' };
}

/**
 * Build the weekly steering summary from item metadata only. No pasted content, no finding text,
 * no story text: titles, states, classes, counts and time in gate. Redacted as a second line of defence.
 *
 * @param {object[]} items
 * @param {{ weekEnding: string, metrics?: object }} options
 * @returns {{ subject: string, html: string, text: string, redactions: string[] }}
 */
export function buildSteeringSummary(items, { weekEnding, metrics } = {}) {
  const byState = STATES.map((s) => [s, items.filter((i) => i.state === s)]);
  const waiting = items
    .filter((i) => i.pending?.length)
    .map((i) => `${i.id} ${i.title}: waiting for ${i.pending.map((r) => ROLE_LABELS[r] ?? r).join(', ')}`);
  const flagged = items.filter((i) => (i.flags ?? []).length).map((i) => `${i.id}: ${i.flags.length} guard intervention${i.flags.length === 1 ? '' : 's'}`);
  const lines = [
    `Woodgrove wealth and retirement: product change pipeline, week ending ${weekEnding}`,
    '',
    'Pipeline by gate:',
    ...byState.filter(([, list]) => list.length).map(([s, list]) => `- ${STATE_LABELS[s]}: ${list.map((i) => `${i.id} (${i.riskClass})`).join(', ')}`),
    '',
    'Waiting for a decision:',
    ...(waiting.length ? waiting.map((w) => `- ${w}`) : ['- Nothing waiting']),
    '',
    'Guard interventions this week:',
    ...(flagged.length ? flagged.map((f) => `- ${f}`) : ['- None']),
  ];
  if (metrics) {
    lines.push('', `Agent drafts accepted as is: ${Math.round(metrics.acceptedAsIsRate * 100)}% of ${metrics.drafts} reviewed drafts.`);
  }
  lines.push('', 'Prepared by the Lifecycle Coordinator from workbench metadata. Decisions were made by the named approvers.');
  const r = redact(lines.join('\n'), { keepEmailDomains: DEFAULT_CONFIG.allowedDomains });
  const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const html = [];
  let inList = false;
  for (const l of r.text.split('\n')) {
    const item = l.startsWith('- ');
    if (item && !inList) html.push('<ul>');
    if (!item && inList) html.push('</ul>');
    inList = item;
    if (item) html.push(`<li>${esc(l.slice(2))}</li>`);
    else if (l) html.push(`<p>${esc(l)}</p>`);
  }
  if (inList) html.push('</ul>');
  return { subject: `Product change pipeline: week ending ${weekEnding}`, html: html.join('\n'), text: r.text, redactions: r.redactions };
}

/**
 * The one function that "sends". Here it only decides; the flow or connector does the sending.
 * @returns {{ sent: boolean, to: string[], blocked: object[] }}
 */
export function guardSend({ to = [], cc = [] }, config = DEFAULT_CONFIG) {
  const r = checkRecipients([...to, ...cc], config);
  return { sent: r.ok, to: r.ok ? r.allowed : [], blocked: r.blocked };
}
