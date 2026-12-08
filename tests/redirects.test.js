/* _redirects: every rule is well formed, points at a real page, and cannot loop.
   Run: node --test tests/redirects.test.js */
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const rules = fs.readFileSync(path.join(root, '_redirects'), 'utf8').split('\n')
  .filter(l => l.trim() && !/^\s*#/.test(l)).map(l => l.trim().split(/\s+/));
const exists = p => fs.existsSync(path.join(root, p.slice(1) + '.html')) || fs.existsSync(path.join(root, p.slice(1)));
test('rules are "/from /to status"', () => {
  assert.ok(rules.length > 10);
  rules.forEach(r => { assert.strictEqual(r.length, 3, r.join(' ')); assert.ok(r[0][0] === '/' && r[1][0] === '/'); assert.ok(/^30[12]$/.test(r[2])); });
});
test('every destination is a real page', () => rules.forEach(r => assert.ok(exists(r[1]), r[1] + ' does not exist')));
test('no source is a real page, duplicate or a loop', () => {
  const seen = new Set();
  rules.forEach(r => {
    assert.ok(!seen.has(r[0]), 'duplicate ' + r[0]); seen.add(r[0]);
    assert.ok(!exists(r[0]), r[0] + ' is a real page; a redirect would hide it');
    assert.notStrictEqual(r[0], r[1]);
  });
  rules.forEach(r => assert.ok(!seen.has(r[1]), r[1] + ' is also a source (chain)'));
});
