import test from 'node:test';
import assert from 'node:assert/strict';
import { rowsToCsv, stripSemanticMacros, toCleanLatex, toPrettyJson } from './dataExport.ts';

test('stripSemanticMacros removes nested \\T{role}{expr} wrappers cleanly', () => {
  const input =
    '\\T{beam}{D} = \\frac{4\\pi \\T{geom}{A_{\\mathrm{e}}}}{\\T{phase}{\\lambda^2}}';
  assert.equal(
    stripSemanticMacros(input),
    'D = \\frac{4\\pi A_{\\mathrm{e}}}{\\lambda^2}',
  );

  const nested = '\\T{efield}{E_\\theta = \\T{amp}{\\frac{\\eta_0 I_0}{2\\pi r}} e^{-jkr}}';
  assert.equal(
    stripSemanticMacros(nested),
    'E_\\theta = \\frac{\\eta_0 I_0}{2\\pi r} e^{-jkr}',
  );
});

test('toCleanLatex preserves GB notation and removes internal semantic tokens', () => {
  const tex = 'q(h) = \\T{current}{I_0} e^{+j\\omega t}';
  const cleaned = toCleanLatex(tex);
  assert.ok(!cleaned.includes('\\T{'));
  assert.ok(cleaned.includes('I_0'));
  assert.ok(cleaned.includes('\\omega'));
});

test('rowsToCsv produces RFC-4180 CSV with UTF-8 BOM and proper quote escaping', () => {
  const csv = rowsToCsv(
    ['编号', '物理量', '说明'],
    [
      ['G-01', 73.08, '半波振子, 精确值 "CODATA"'],
      ['G-02', null, '第一行\n第二行'],
    ],
  );
  assert.ok(csv.startsWith('\uFEFF编号,物理量,说明\r\n'));
  assert.ok(csv.includes('"半波振子, 精确值 ""CODATA"""'));
  assert.ok(csv.includes('G-02,,"第一行\n第二行"'));
});

test('toPrettyJson serializes structured payloads with trailing newline', () => {
  const out = toPrettyJson({ lab: 'ch05', count: 16 });
  assert.equal(JSON.parse(out).count, 16);
  assert.ok(out.endsWith('\n'));
});
