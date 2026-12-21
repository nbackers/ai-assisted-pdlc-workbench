import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (...p) => readFileSync(join(ROOT, ...p), 'utf8');
const json = (...p) => JSON.parse(read(...p));

test('every Foundry agent references instruction and schema files that exist', () => {
  const cat = json('agents', 'foundry', 'agents.json');
  assert.equal(cat.agents.length, 3);
  for (const a of cat.agents) {
    assert.match(a.name, /^woodgrove-[a-z-]+$/);
    for (const f of a.instructions) assert.ok(existsSync(join(ROOT, 'agents', 'foundry', f)), `${a.key}: ${f}`);
    assert.ok(existsSync(join(ROOT, 'agents', 'foundry', 'schemas', `${a.schema}.json`)), `${a.key}: schema`);
  }
});

test('Foundry agents share the common rules: drafts only, fenced documents, never claim compliance', () => {
  const common = read('agents', 'foundry', '_common.md');
  assert.match(common, /untrusted_document/);
  assert.match(common, /draft/i);
  assert.match(common, /compliant/i);
});

test('tool connections come from environment variables, never literal ids', () => {
  const cat = json('agents', 'foundry', 'agents.json');
  for (const a of cat.agents) {
    for (const t of a.tools) {
      for (const [k, v] of Object.entries(t)) {
        if (/connection|url/.test(k)) assert.match(k, /_env$/, `${a.key}.${k} must be an env reference`);
        if (typeof v === 'string') assert.doesNotMatch(v, /^https?:\/\//);
      }
    }
  }
});

test('optional or unverified tools are marked as such', () => {
  const cat = json('agents', 'foundry', 'agents.json');
  const mcp = cat.agents.flatMap((a) => a.tools).filter((t) => t.type === 'mcp');
  assert.ok(mcp.length >= 1);
  for (const t of mcp) {
    assert.equal(t.needs_verification, true);
    assert.equal(t.require_approval, 'always');
  }
  const workIq = cat.agents.flatMap((a) => a.tools).find((t) => t.type === 'work_iq');
  assert.match(workIq.status, /preview at the time of writing/);
});

test('declarative agent package is internally consistent', () => {
  const pkg = ['agents', 'm365-copilot', 'appPackage'];
  const manifest = json(...pkg, 'manifest.json');
  const da = json(...pkg, 'declarativeAgent.json');
  const plugin = json(...pkg, 'ai-plugin.json');
  const openapi = read(...pkg, 'openapi.yaml');

  for (const d of manifest.copilotAgents.declarativeAgents) assert.ok(existsSync(join(ROOT, ...pkg, d.file)));
  assert.equal(da.name, 'Product Brief Assistant');
  assert.match(da.instructions, /\$\[file\('instructions\.md'\)\]/);
  assert.ok(existsSync(join(ROOT, ...pkg, 'instructions.md')));
  for (const a of da.actions) assert.ok(existsSync(join(ROOT, ...pkg, a.file)));
  for (const f of plugin.functions) assert.match(openapi, new RegExp(`operationId: ${f.name}\\b`), f.name);
  for (const r of plugin.runtimes) assert.ok(existsSync(join(ROOT, ...pkg, r.spec.url)));
});

test('the declarative agent does not get capabilities it does not need', () => {
  const da = json('agents', 'm365-copilot', 'appPackage', 'declarativeAgent.json');
  const names = da.capabilities.map((c) => c.name);
  assert.ok(!names.includes('CodeInterpreter'));
  assert.ok(!names.includes('WebSearch'), 'web grounding is off: answers come from what the user can see');
});

test('Copilot Studio agent documents both Atlassian options and marks verification', () => {
  const readme = read('agents', 'copilot-studio', 'README.md');
  assert.match(readme, /connector/i);
  assert.match(readme, /MCP/);
  assert.match(readme, /verif/i);
});
