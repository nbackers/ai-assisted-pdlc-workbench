/**
 * Strict JSON for every agent output.
 *
 * Each Foundry agent has a strict JSON schema response format. Structured output narrows what a model
 * returns; it does not replace checking it. The same schema files are enforced here, including the
 * length limits that strict mode does not accept. Prose, or JSON wrapped in prose, is rejected: there
 * is no "find the JSON in the answer" fallback.
 */

import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const SCHEMA_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', 'agents', 'foundry', 'schemas');

const cache = new Map();

/** @param {'brief'|'compliance'|'stories'} name */
export function loadSchema(name) {
  if (!/^[a-z]+$/.test(name)) throw new Error(`Bad schema name ${name}`);
  if (!cache.has(name)) cache.set(name, JSON.parse(readFileSync(join(SCHEMA_DIR, `${name}.json`), 'utf8')));
  return cache.get(name);
}

const typeOf = (v) => (v === null ? 'null' : Array.isArray(v) ? 'array' : Number.isInteger(v) ? 'integer' : typeof v);

function typeMatches(v, t) {
  const actual = typeOf(v);
  if (t === 'number') return actual === 'number' || actual === 'integer';
  return actual === t;
}

/**
 * Validate a value against the subset of JSON Schema used by the agent schemas.
 * @returns {string[]} errors, empty when valid
 */
export function validate(value, schema, path = '$') {
  const errors = [];
  const types = schema.type === undefined ? null : [].concat(schema.type);
  if (types && !types.some((t) => typeMatches(value, t))) {
    errors.push(`${path}: expected ${types.join(' or ')}, got ${typeOf(value)}`);
    return errors;
  }
  if (value === null) return errors;
  if (schema.enum && !schema.enum.includes(value)) errors.push(`${path}: must be one of ${schema.enum.join(', ')}`);

  if (typeof value === 'string') {
    if (schema.minLength !== undefined && value.length < schema.minLength) errors.push(`${path}: shorter than ${schema.minLength}`);
    if (schema.maxLength !== undefined && value.length > schema.maxLength) errors.push(`${path}: longer than ${schema.maxLength}`);
    if (schema.pattern && !new RegExp(schema.pattern).test(value)) errors.push(`${path}: does not match ${schema.pattern}`);
  }

  if (Array.isArray(value)) {
    if (schema.minItems !== undefined && value.length < schema.minItems) errors.push(`${path}: fewer than ${schema.minItems} items`);
    if (schema.maxItems !== undefined && value.length > schema.maxItems) errors.push(`${path}: more than ${schema.maxItems} items`);
    if (schema.items) value.forEach((v, i) => errors.push(...validate(v, schema.items, `${path}[${i}]`)));
  }

  if (typeOf(value) === 'object') {
    for (const k of schema.required ?? []) if (!(k in value)) errors.push(`${path}: missing ${k}`);
    const props = schema.properties ?? {};
    for (const [k, v] of Object.entries(value)) {
      if (props[k]) errors.push(...validate(v, props[k], `${path}.${k}`));
      else if (schema.additionalProperties === false) errors.push(`${path}: unexpected property ${k}`);
    }
  }
  return errors;
}

/**
 * Parse an agent's raw text output. It must be one JSON object and nothing else.
 *
 * @param {string} raw
 * @param {'brief'|'compliance'|'stories'} schemaName
 * @returns {{ ok: true, value: object } | { ok: false, errors: string[] }}
 */
export function parseAgentOutput(raw, schemaName) {
  const text = String(raw ?? '').trim();
  if (!text.startsWith('{') || !text.endsWith('}')) {
    return { ok: false, errors: ['output is not a single JSON object (prose, or JSON wrapped in prose)'] };
  }
  let value;
  try {
    value = JSON.parse(text);
  } catch (e) {
    return { ok: false, errors: [`invalid JSON: ${e.message}`] };
  }
  const errors = validate(value, loadSchema(schemaName));
  return errors.length ? { ok: false, errors } : { ok: true, value };
}
