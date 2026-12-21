import { test } from 'node:test';
import assert from 'node:assert/strict';

import { loadSchema, parseAgentOutput, validate } from '../src/schema.js';
import { loadPolicyIndex, parsePolicy } from '../src/knowledge.js';

const STRICT_UNSUPPORTED = ['maxLength', 'minLength', 'maxItems', 'minItems', 'pattern'];

function walkObjects(schema, path, visit) {
  visit(schema, path);
  for (const [k, v] of Object.entries(schema.properties ?? {})) walkObjects(v, `${path}.${k}`, visit);
  if (schema.items) walkObjects(schema.items, `${path}[]`, visit);
}

for (const name of ['brief', 'compliance', 'stories']) {
  test(`${name} schema is strict-mode shaped: every object closed and every property required`, () => {
    walkObjects(loadSchema(name), name, (s, path) => {
      if ([].concat(s.type).includes('object')) {
        assert.equal(s.additionalProperties, false, `${path} must set additionalProperties false`);
        assert.deepEqual([...(s.required ?? [])].sort(), Object.keys(s.properties ?? {}).sort(), `${path} must require every property`);
      }
    });
  });
}

test('provision.py strips the keywords strict mode does not accept', async () => {
  const { readFileSync } = await import('node:fs');
  const py = readFileSync(new URL('../agents/foundry/provision.py', import.meta.url), 'utf8');
  for (const k of STRICT_UNSUPPORTED) assert.ok(py.includes(`"${k}"`), `provision.py should strip ${k}`);
});

test('prose is rejected', () => {
  const r = parseAgentOutput('Here is the brief: the idea is good.', 'brief');
  assert.equal(r.ok, false);
});

test('JSON in a code fence is rejected, with no extraction fallback', () => {
  assert.equal(parseAgentOutput('```json\n{"title":"x"}\n```', 'brief').ok, false);
});

test('JSON with text after it is rejected', () => {
  assert.equal(parseAgentOutput('{"a":1} trailing', 'brief').ok, false);
});

test('extra properties are rejected', () => {
  const errors = validate({ ready: true, concerns: [], extra: 1 }, loadSchema('stories').properties.dor_self_check);
  assert.ok(errors.some((e) => e.includes('unexpected property extra')));
});

test('enums, patterns and lengths are enforced in code', () => {
  const f = loadSchema('compliance').properties.findings.items;
  const errors = validate({ id: 'X1', area: 'tax', obligation: 'o', assessment: 'a'.repeat(900), severity: 'blocking', citation: null, quote: null }, f);
  assert.ok(errors.some((e) => e.includes('$.id')));
  assert.ok(errors.some((e) => e.includes('$.area')));
  assert.ok(errors.some((e) => e.includes('$.assessment')));
});

test('the policy library parses into clauses with areas', () => {
  const index = loadPolicyIndex();
  assert.ok(index.size >= 25);
  assert.equal(index.get('WG-DISC 2.2').area, 'disclosure');
  assert.equal(index.get('WG-PRIV 2.1').area, 'privacy');
  for (const c of index.values()) assert.ok(c.text.length > 40, `${c.key} has text`);
});

test('a policy without front matter is rejected', () => {
  assert.throws(() => parsePolicy('## 1.1 Clause\ntext'));
});
