import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';
import frontendRules from './eslint-config.mjs';

// Run node --test scripts/*.test.mjs with ESLint available from cwd or NODE_PATH.
const require = createRequire(`${process.cwd()}/package.json`);
try {
  require.resolve('eslint');
} catch (cause) {
  throw new Error('Integration tests require ESLint 9 or 10. Set NODE_PATH to a project’s node_modules and rerun node --test scripts/*.test.mjs.', { cause });
}
const { Linter } = require('eslint');

const styleId = 'frontend-rules/no-static-inline-style';
function lint(source, rules = {}) {
  return new Linter().verify(source, [
    { languageOptions: { parserOptions: { ecmaFeatures: { jsx: true } } } },
    ...frontendRules({ rules }),
  ]);
}

test('distinguishes finite choices, geometry and opaque inputs', () => {
  for (const [style, expected] of [
    ['{ width: 10 }', 'static'],
    ['{ width: compact ? 10 : 20 }', 'static'],
    ['compact ? { width: 10 } : { width: 20 }', 'static'],
    ['{ width: size }', 'static'],
    ['{ width: `${level(value, max) * 10}%` }', 'review'],
    ['{ left: `${pointOffset(burst, point) * 100}%` }', 'review'],
    ['{ left: `${point.start / duration * 100}%` }', null],
    ['{ flexGrow: Math.max(1, span ? burst.duration / span : 1) }', null],
    ['{ width: progress, color: "red" }', 'static'],
    ['{ color: palette.current }', 'review'],
    ['{ ...props }', 'review'],
    ['styles', 'review'],
  ]) {
    const results = lint(`const size = active ? 1 : 2; <i style={${style}} />`);
    assert.deepEqual(results.map(m => [m.ruleId, m.messageId, m.severity]),
      expected ? [[styleId, expected, 2]] : [], style);
  }
});

test('style exception preserves other diagnostics and typography guidance', () => {
  const results = lint(`// eslint-disable-next-line ${styleId} -- library requires a style object
<span style={styles} className="text-xs rounded-md" />`);
  assert.equal(results.length, 2);
  assert.ok(results.some(m => m.ruleId === 'no-restricted-syntax' && /line height/.test(m.message)));
  assert.ok(results.some(m => m.ruleId === 'frontend-rules/radius' && m.severity === 1));
});

test('overrides leave unrelated rules and default severities intact', () => {
  const source = '<span className="text-xs rounded-md rounded bg-red-500 bg-brand-surface" />';
  const overrides = { 'redundant-base-class': 'off', radius: 'off' };
  const findings = lint(source, overrides);
  assert.equal(findings.length, 2);
  assert.ok(findings.some(m => /palette color/.test(m.message)));
  assert.ok(findings.some(m => /Bare/.test(m.message)));
  assert.equal(lint(source).length, 4);
  assert.deepEqual(lint('<div className="bg-brand-surface" />'), []);
});

test('rule severity changes are independent', () => {
  const findings = lint('<i className="rounded-lg dark:bg-card" style={{width: 1}} />',
    { radius: 'error', 'dark-variant': 'warn', 'inline-style': 'off' });
  assert.deepEqual(findings.map(m => m.severity).sort(), [1, 2]);
  assert.ok(findings.some(m => m.ruleId === 'frontend-rules/radius' && m.severity === 2));
});

test('rejects unknown options, rules and invalid severities', () => {
  assert.throws(() => frontendRules({ portable: true }), /portable/);
  assert.throws(() => frontendRules({ rules: { radii: 'off' } }), /radii/);
  assert.throws(() => frontendRules({ rules: { radius: 'oops' } }), /oops/);
});
