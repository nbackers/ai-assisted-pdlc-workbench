import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, extname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const TEXT = new Set(['.md', '.js', '.mjs', '.json', '.yml', '.yaml', '.html', '.css', '.py', '.ps1', '.txt']);
const SKIP_DIRS = new Set(['.git', 'node_modules']);

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    if (SKIP_DIRS.has(name)) continue;
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (TEXT.has(extname(name)) || name === 'LICENSE' || name.startsWith('.')) out.push(p);
  }
  return out;
}
const files = walk(ROOT).map((p) => ({ path: relative(ROOT, p).split(sep).join('/'), buf: readFileSync(p) }));
const text = (f) => f.buf.toString('utf8');
const self = 'tests/hygiene.test.js';

test('text files are UTF-8 without a byte order mark', () => {
  for (const f of files) {
    assert.ok(!(f.buf[0] === 0xef && f.buf[1] === 0xbb && f.buf[2] === 0xbf), `${f.path} has a BOM`);
    assert.ok(!text(f).includes('\uFFFD'), `${f.path} is not valid UTF-8`);
  }
});

test('no GUIDs anywhere: tenant, subscription and connection ids are placeholders', () => {
  const guid = /\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/i;
  for (const f of files) if (f.path !== self) assert.doesNotMatch(text(f), guid, f.path);
});

test('no secrets or key material', () => {
  const patterns = [
    /-----BEGIN [A-Z ]*PRIVATE KEY-----/,
    /AccountKey=[A-Za-z0-9+/=]{20,}/,
    /\bAKIA[0-9A-Z]{16}\b/,
    /\bsk-[A-Za-z0-9]{20,}/,
    /\bghp_[A-Za-z0-9]{30,}/,
    /\bxox[baprs]-[A-Za-z0-9-]{10,}/,
    /api[_-]?key\s*[:=]\s*["'][A-Za-z0-9]{16,}["']/i,
    /\beyJ[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}\./,
  ];
  for (const f of files) {
    if (f.path === self) continue;
    for (const p of patterns) assert.doesNotMatch(text(f), p, `${f.path} matches ${p}`);
  }
});

test('email addresses outside tests use fictional or reserved domains only', () => {
  const allowed = ['woodgrovebank.com', 'fabrikam.com', 'fabrikam.net', 'example.com', 'example.net', 'example.org', 'users.noreply.github.com'];
  const email = /[A-Za-z0-9._%+-]+@([A-Za-z0-9.-]+\.[A-Za-z]{2,})/g;
  for (const f of files) {
    if (f.path.startsWith('tests/')) continue;
    for (const m of text(f).matchAll(email)) {
      const d = m[1].toLowerCase();
      assert.ok(allowed.some((a) => d === a || d.endsWith(`.${a}`)), `${f.path}: ${m[0]}`);
    }
  }
});

test('documentation has no em dashes, no emoji headings, and carries a review date', () => {
  const emoji = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;
  for (const f of files.filter((x) => x.path.endsWith('.md'))) {
    const t = text(f);
    assert.ok(!t.includes('\u2014'), `${f.path} has an em dash`);
    for (const line of t.split('\n').filter((l) => /^#{1,6} /.test(l))) assert.doesNotMatch(line, emoji, `${f.path}: ${line}`);
  }
  for (const f of files.filter((x) => /^docs\/[^/]+\.md$/.test(x.path) || x.path === 'README.md')) {
    assert.match(text(f), /Last reviewed: December 2026/, f.path);
  }
});

test('no em dashes in code, data or demo either', () => {
  for (const f of files) if (f.path !== self) assert.ok(!text(f).includes('\u2014'), `${f.path} has an em dash`);
});

test('docs never claim the workbench makes a product compliant', () => {
  const claim = /\b(guarantees? compliance|ensures? compliance|fully compliant|certified compliant|makes? (?:it|the product|changes?) compliant)\b/i;
  for (const f of files.filter((x) => x.path.endsWith('.md') || x.path.startsWith('demo/'))) assert.doesNotMatch(text(f), claim, f.path);
});

test('every demo mock is labelled as illustrative', () => {
  const html = text(files.find((f) => f.path === 'demo/app.js'));
  assert.match(html, /Illustrative mock rendered from synthetic fixtures - not a product screenshot/);
});
