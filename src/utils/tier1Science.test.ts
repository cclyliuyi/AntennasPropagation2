import test from 'node:test';
import assert from 'node:assert/strict';
import { C0, ETA0, ruzeEfficiency, ruzeLossDb } from '../kernel/index.ts';
import { evalGnssLink } from '../kernel/propIono/index.ts';
import { BOOK_SEARCH_INDEX } from '../data/bookCatalog.ts';
import { ENGINEERING_CASES } from '../data/engineeringCasesData.ts';
import { APPENDIX_D_REFERENCES, APPENDIX_E_GLOSSARY } from '../data/academicAppendixData.ts';

test('E1 GB 8702—2014 public exposure limit matches exact CODATA plane-wave power density', () => {
  const eRms = 12; // V/m
  const powerDensity = (eRms * eRms) / ETA0;
  assert.ok(Math.abs(powerDensity - 0.382236) < 0.0005);
  assert.ok(powerDensity <= 0.4);
  assert.equal(ENGINEERING_CASES.E1.chapter, 1);
});

test('E3 FAST 300 m @ 3 GHz with sigma = 5 mm matches exact CODATA Ruze golden value', () => {
  const lambdaMm = (C0 / 3e9) * 1000;
  assert.ok(Math.abs(lambdaMm - 99.9308) < 0.001);

  const eta = ruzeEfficiency(5.0, 3.0);
  const loss = ruzeLossDb(5.0, 3.0);
  assert.ok(Math.abs(eta - 0.6735) < 0.0005, `Expected ~0.6735, got ${eta}`);
  assert.ok(Math.abs(loss - 1.717) < 0.005, `Expected ~1.717 dB, got ${loss}`);
});

test('E5 BeiDou-3 B1C + B2a at 50 TECU zenith yields exact single-freq delays and zero 1st-order residual', () => {
  const res = evalGnssLink({
    vtecTecu: 50,
    elevDeg: 90,
    hShellKm: 350,
    f1Mhz: 1575.42,
    f2Mhz: 1176.45,
    sigmaCodeM: 0.3,
    seed: 202611,
    numSamples: 16,
  });

  assert.ok(Math.abs(res.f1.codeDelayM - 8.1186) < 0.01, `B1C delay=${res.f1.codeDelayM}`);
  assert.ok(Math.abs(res.f2.codeDelayM - 14.5589) < 0.01, `B2a delay=${res.f2.codeDelayM}`);
  assert.ok(Math.abs(res.combo.a1 - 2.2606) < 0.002, `a1=${res.combo.a1}`);
  assert.ok(Math.abs(res.combo.a2 - -1.2606) < 0.002, `a2=${res.combo.a2}`);
  const combinedResidual = res.combo.a1 * res.f1.codeDelayM + res.combo.a2 * res.f2.codeDelayM;
  assert.ok(Math.abs(combinedResidual) < 1e-9, `Residual=${combinedResidual}`);
});

test('Appendix D & E integrity: sufficient monographs/standards/papers and 50+ glossary entries covering all 12 chapters', () => {
  const monographs = APPENDIX_D_REFERENCES.filter((r) => r.category === 'monograph');
  const standards = APPENDIX_D_REFERENCES.filter((r) => r.category === 'standard');
  const papers = APPENDIX_D_REFERENCES.filter((r) => r.category === 'paper');
  assert.ok(monographs.length >= 10);
  assert.ok(standards.length >= 10);
  assert.ok(papers.length >= 5);

  assert.ok(APPENDIX_E_GLOSSARY.length >= 50);
  const coveredChapters = new Set(APPENDIX_E_GLOSSARY.map((g) => g.chapter));
  assert.equal(coveredChapters.size, 12, 'Glossary must cover all 12 chapters');
});

test('BOOK_SEARCH_INDEX formulaTex complies with GB/T 3102.11 Roman imaginary/exponential/differential rules', () => {
  for (const item of BOOK_SEARCH_INDEX) {
    if (!item.formulaTex) continue;
    assert.ok(
      !/(^|[^\\a-zA-Z])jkr/.test(item.formulaTex),
      `Un-romanized jkr in ${item.id}: ${item.formulaTex}`,
    );
    assert.ok(
      !/(^|[^\\a-zA-Z])e\^\{jk/.test(item.formulaTex),
      `Un-romanized e^{jk in ${item.id}: ${item.formulaTex}`,
    );
    assert.ok(
      !/(^|[^\\a-zA-Z])dx'dy'/.test(item.formulaTex),
      `Un-romanized dx'dy' in ${item.id}: ${item.formulaTex}`,
    );
  }
});
