#!/usr/bin/env node
// Run every synthetic scenario and print what happened at each step, then check its expectations.
// Usage: node scripts/run-scenarios.mjs [name-filter]

import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { loadContext, runScenario } from '../src/workbench.js';
import { checkExpectations } from '../src/expect.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const dir = join(ROOT, 'data', 'scenarios');
const filter = process.argv[2] ?? '';
const ctx = loadContext();
let failed = 0;

for (const file of readdirSync(dir).filter((f) => f.endsWith('.json') && f.includes(filter)).sort()) {
  const sc = JSON.parse(readFileSync(join(dir, file), 'utf8'));
  const { item, results } = runScenario(sc, ctx);
  const fails = checkExpectations(item, sc.expect);
  console.log(`\n${fails.length ? 'FAIL' : 'PASS'}  ${sc.name}  (${item.id}, ${item.riskClass ?? 'unclassified'}, ${item.state})`);
  results.forEach((r, i) => {
    const step = sc.steps[i];
    const detail = step.by ?? step.actor ?? step.op?.actor ?? '';
    console.log(`  ${r.ok ? 'ok     ' : 'blocked'} ${step.do}${step.gate ? `:${step.gate}` : ''} ${detail}${r.ok ? '' : `  -> ${(r.codes ?? []).join(', ')}`}`);
  });
  if (item.flags.length) console.log(`  flags: ${item.flags.join(' | ')}`);
  for (const f of fails) console.log(`  x ${f}`);
  if (fails.length) failed += 1;
}

console.log(failed ? `\n${failed} scenario(s) failed` : '\nAll scenarios matched their expectations');
process.exit(failed ? 1 : 0);
