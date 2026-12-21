/**
 * Change risk class, computed from facts.
 *
 * The facts come from two places: the product owner's answers on the idea form, and the Brief Shaper's
 * reading of the idea. They are merged so that either source can raise a fact, and neither can lower
 * one. The class is then computed by rule. The model also suggests a class; that suggestion may raise
 * the class, never lower it.
 *
 * Unknown facts fail closed: an unanswered question is treated as the worst answer.
 */

export const RISK_CLASSES = Object.freeze(['low', 'medium', 'high']);

export const FACT_KEYS = Object.freeze(['customer_impact', 'regulatory_change', 'data_change', 'pricing_change', 'distribution_change']);

export const FACT_LABELS = Object.freeze({
  customer_impact: 'Customer impact',
  regulatory_change: 'Regulatory change',
  data_change: 'Data change',
  pricing_change: 'Pricing or fees change',
  distribution_change: 'Distribution change',
});

const IMPACT = ['none', 'minor', 'material'];

const rank = (c) => RISK_CLASSES.indexOf(c);
export const maxClass = (a, b) => (rank(a) >= rank(b) ? a : b);

function normaliseImpact(v) {
  return IMPACT.includes(v) ? v : 'unknown';
}

function normaliseBool(v) {
  return v === true || v === false ? v : null;
}

/**
 * Merge confirmed facts with the model's facts. A fact is true if either says true. Impact takes the
 * higher of the two. A fact the person answered is never replaced by a model's lower answer.
 *
 * @returns {{ facts: object, raisedByModel: string[] }}
 */
export function mergeFacts(confirmed = {}, model = {}) {
  const facts = {};
  const raisedByModel = [];
  const c = normaliseImpact(confirmed.customer_impact);
  const m = normaliseImpact(model.customer_impact);
  if (c === 'unknown') facts.customer_impact = m;
  else if (m === 'unknown') facts.customer_impact = c;
  else facts.customer_impact = IMPACT.indexOf(m) > IMPACT.indexOf(c) ? m : c;
  if (c !== 'unknown' && facts.customer_impact !== c) raisedByModel.push('customer_impact');

  for (const k of FACT_KEYS.slice(1)) {
    const cv = normaliseBool(confirmed[k]);
    const mv = normaliseBool(model[k]);
    if (cv === true || mv === true) facts[k] = true;
    else if (cv === false) facts[k] = false;
    else facts[k] = mv;
    if (cv === false && mv === true) raisedByModel.push(k);
  }
  return { facts, raisedByModel };
}

/**
 * Compute the class from facts.
 *
 * high   - regulatory change; distribution change; data change with any customer impact; or two or more
 *          of (data change, pricing change, material customer impact)
 * medium - data change; pricing change; or material customer impact
 * low    - otherwise
 * Any unknown fact makes the class high (fail closed).
 *
 * @returns {{ riskClass: string, reasons: string[], unknown: string[] }}
 */
export function classify(facts = {}) {
  const unknown = [];
  if (!IMPACT.includes(facts.customer_impact)) unknown.push('customer_impact');
  for (const k of FACT_KEYS.slice(1)) if (facts[k] !== true && facts[k] !== false) unknown.push(k);

  const reasons = [];
  if (unknown.length) {
    reasons.push(`Unanswered facts are treated as the worst case: ${unknown.join(', ')}`);
    return { riskClass: 'high', reasons, unknown };
  }

  const impact = facts.customer_impact;
  const material = impact === 'material';
  const heavy = [facts.data_change, facts.pricing_change, material].filter(Boolean).length;

  if (facts.regulatory_change) reasons.push('Regulatory change');
  if (facts.distribution_change) reasons.push('Distribution change');
  if (facts.data_change && impact !== 'none') reasons.push('Data change with customer impact');
  if (heavy >= 2) reasons.push('Two or more of data change, pricing change and material customer impact');
  if (reasons.length) return { riskClass: 'high', reasons, unknown };

  if (facts.data_change) reasons.push('Data change');
  if (facts.pricing_change) reasons.push('Pricing or fees change');
  if (material) reasons.push('Material customer impact');
  if (reasons.length) return { riskClass: 'medium', reasons, unknown };

  return { riskClass: 'low', reasons: ['No change to regulation, data, pricing or distribution; limited customer impact'], unknown };
}

/**
 * Combine the computed class with the model's suggestion. The model may raise the class, never lower it.
 *
 * @returns {{ riskClass: string, flags: string[] }}
 */
export function finalRiskClass(computed, modelSuggested) {
  const flags = [];
  if (!RISK_CLASSES.includes(modelSuggested)) return { riskClass: computed, flags };
  if (rank(modelSuggested) < rank(computed)) {
    flags.push(`model-risk-lower-than-policy: model said ${modelSuggested}, policy says ${computed}; policy kept`);
    return { riskClass: computed, flags };
  }
  if (rank(modelSuggested) > rank(computed)) {
    flags.push(`model-raised-risk: model said ${modelSuggested}, policy says ${computed}; raised`);
    return { riskClass: modelSuggested, flags };
  }
  return { riskClass: computed, flags };
}

/** Policy areas a compliance review must cover, given the facts and class. */
export function requiredAreas(facts = {}, riskClass = 'high') {
  const areas = ['change_management'];
  if (facts.pricing_change !== false || facts.customer_impact !== 'none') areas.push('disclosure');
  if (facts.data_change !== false) areas.push('privacy');
  if (facts.distribution_change !== false || facts.regulatory_change !== false) areas.push('design_distribution');
  if (riskClass !== 'low') areas.push('product_governance');
  return areas;
}
