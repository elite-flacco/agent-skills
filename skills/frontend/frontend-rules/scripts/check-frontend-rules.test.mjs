import assert from 'node:assert/strict';
import test from 'node:test';
import { checkSource, run } from './check-frontend-rules.mjs';

const rules = (src, opts) => checkSource(src, 'x.tsx', opts).map((f) => `${f.rule}:${f.token}`);

test('flags token rules in any class string', () => {
  const src = `const m = { a: 'bg-teal-100 hover:text-white/50' };
<div className="dark:bg-card text-[32px] -mt-[2px] bg-(--brand) [mask-type:luminance]" />`;
  assert.deepEqual(rules(src), [
    'palette-color:bg-teal-100',
    'palette-color:hover:text-white/50',
    'dark-variant:dark:bg-card',
    'arbitrary-value:text-[32px]',
    'arbitrary-value:-mt-[2px]',
    'arbitrary-value:bg-(--brand)',
    'arbitrary-value:[mask-type:luminance]',
  ]);
});

test('allows semantic tokens, arbitrary variants, and rounded-sm', () => {
  const src = `<div className="bg-card rounded-sm data-[state=open]:bg-muted [&>p]:mt-2 text-muted-foreground" />
<button className={cn('btn', on && 'btn-ghost')} />
<p className="text-xs" />`;
  assert.deepEqual(rules(src), []);
});

test('flags context rules only inside class contexts', () => {
  const src = `<p>rounded corners</p>
<div className="rounded" />
<button className={cn('btn-primary', x)} />
<p className="text-sm" />
<span className={cn('text-xs')} />`;
  assert.deepEqual(rules(src), [
    'bare-rounded:rounded',
    'btn-without-base:btn-primary',
    'redundant-base-class:text-sm',
    'redundant-base-class:text-xs',
  ]);
});

test('inline style is flagged unless disabled with a reason', () => {
  const src = `<div style={{ color: 'red' }} />
{/* eslint-disable-next-line frontend-rules/no-static-inline-style -- continuous timeline width */}
<div style={{ width: \`\${pct}%\` }} />
<div style={{ a: 1 }} /> {/* eslint-disable-line react/no-unknown-property */}`;
  const lines = checkSource(src, 'x.tsx').map((f) => f.line);
  assert.deepEqual(lines, [1, 4]);
});

test('disabling bare-rounded still flags raw palette colors and accepts custom token names', () => {
  const src = `<div className="text-gray-500 bg-brand-surface rounded mt-[3px]" style={{}} />`;
  assert.deepEqual(rules(src, { rules: { 'bare-rounded': 'off' } }), ['palette-color:text-gray-500', 'arbitrary-value:mt-[3px]', 'inline-style:style={...}']);
});

test('css files are checked only on @apply lines', () => {
  const css = `:root { --x: theme(text-gray-500); }\n.a { @apply bg-slate-200 rounded-sm; }`;
  assert.deepEqual(checkSource(css, 'g.css').map((f) => f.token), ['bg-slate-200']);
});

test('larger radii warn in class contexts while bare rounded remains an error', () => {
  const src = `<p>rounded-md</p>
<div className={cn("rounded-sm", "md:rounded-md", "rounded-lg!", "rounded-full")} />
<input className="rounded" />`;
  const findings = checkSource(src, 'x.tsx');
  assert.deepEqual(findings.map(({ token, severity }) => [token, severity]), [
    ['md:rounded-md', 'warn'], ['rounded-lg!', 'warn'], ['rounded', 'error'],
  ]);
  assert.deepEqual(rules(src, { rules: { radius: 'off' } }), ['bare-rounded:rounded']);
  assert.equal(checkSource('.panel { @apply rounded-md; }', 'x.css')[0].severity, 'warn');
});

test('CLI accepts repeated overrides and rejects stale flags and typos', () => {
  const file = new URL('./patterns.mjs', import.meta.url).pathname;
  assert.throws(() => run(['--portable', file]), /Unknown flag/);
  assert.throws(() => run(['--rule=radii:off', file]), /radii/);
  assert.throws(() => run(['--rule=radius:oops', file]), /oops/);
  assert.equal(run(['--rule=radius:off', '--rule=dark-variant:warn', file]).fileCount, 1);
  const findings = checkSource('<i className="rounded-lg dark:bg-card" />', 'a.tsx',
    { rules: { radius: 'error', 'dark-variant': 'warn' } });
  assert.deepEqual(findings.map(f => [f.rule, f.severity]), [['dark-variant', 'warn'], ['radius', 'error']]);
});
