import test from 'node:test';
import assert from 'node:assert/strict';
import {
  evaluateInversionSubmission,
  generateInversionTask,
  INVERSION_TEMPLATES,
  solveFeasibleReference,
  verifyInversionToken,
  type Ch04Params,
  type Ch05Params,
  type Ch07Params,
  type Ch10Params,
  type InversionTemplateId,
} from './inversionAssessment';

const ALL_IDS: InversionTemplateId[] = ['INV-CH04', 'INV-CH05', 'INV-CH07', 'INV-CH10'];

test('T3.1 Determinism: identical (studentSeed, templateId) produces bit-for-bit identical output 100 times', () => {
  for (const id of ALL_IDS) {
    const baseline = JSON.stringify(generateInversionTask('20260801', id));
    for (let i = 0; i < 100; i++) {
      assert.equal(JSON.stringify(generateInversionTask('20260801', id)), baseline);
    }
    // Case-insensitive and trimmed seed matches identically
    assert.equal(
      JSON.stringify(generateInversionTask('  20260801  ', id)),
      baseline,
    );
  }
});

test('T3.1 Distribution: distinct student seeds generate varied valid parameters and ~20% infeasible traps', () => {
  let infeasibleCount = 0;
  const total = 100;
  const seenSpecs = new Set<string>();

  for (let i = 0; i < total; i++) {
    const seed = `STU-2026-${String(i).padStart(3, '0')}`;
    const task = generateInversionTask(seed, 'INV-CH04');
    seenSpecs.add(JSON.stringify(task.spec));
    if (!task.isPhysicallyFeasible) infeasibleCount++;
  }

  assert.ok(seenSpecs.size > 90, 'Different students must receive distinct randomized parameter sets');
  assert.ok(
    infeasibleCount >= 10 && infeasibleCount <= 35,
    `Expected ~20% infeasible traps, got ${infeasibleCount}/100`,
  );
});

test('T3.1 Feasible Solver: all 4 templates have solvable feasible tasks that pass evaluation & teacher verifier', () => {
  for (const id of ALL_IDS) {
    const task = generateInversionTask('20260123', id, { forceFeasible: true });
    assert.equal(task.isPhysicallyFeasible, true);
    const solution = solveFeasibleReference(task);
    assert.ok(solution !== null, `Reference solver must find a valid solution for ${id}`);

    const ev = evaluateInversionSubmission(task, 'feasible', solution, null);
    assert.equal(ev.passed, true, `${id} reference solution failed: ${ev.summary}`);
    assert.match(ev.fingerprint, /^EM(4|5|7|10)-[0-9A-F]{4}-[0-9A-F]{4}$/);
  }
});

test('T3.1 Infeasible Traps: all 4 templates identify exact physical limit law and reject feasible claims', () => {
  const expectedLawMap = Object.fromEntries(
    INVERSION_TEMPLATES.map((t) => [t.id, t.lawId]),
  );

  for (const id of ALL_IDS) {
    const task = generateInversionTask('20260999', id, { forceInfeasible: true });
    assert.equal(task.isPhysicallyFeasible, false);
    assert.equal(task.violatedLawId, expectedLawMap[id]);

    // Submitting a feasible claim on an infeasible task MUST fail
    const badFeasible = evaluateInversionSubmission(task, 'feasible', task.defaultParams, null);
    assert.equal(badFeasible.passed, false);

    // Submitting infeasible claim with WRONG law MUST fail
    const wrongLaw = id === 'INV-CH04' ? 'GRATING_LOBE_BOUND' : 'CHU_LIMIT';
    const badLaw = evaluateInversionSubmission(task, 'infeasible', task.defaultParams, wrongLaw);
    assert.equal(badLaw.passed, false);

    // Submitting infeasible claim with EXACT law MUST pass
    const rightLaw = evaluateInversionSubmission(
      task,
      'infeasible',
      task.defaultParams,
      expectedLawMap[id],
    );
    assert.equal(rightLaw.passed, true);
  }
});

test('T3.1 Teacher Verifier & 1% Parameter Tamper Detection', () => {
  // Find a natural feasible seed and a natural infeasible seed for INV-CH05
  let feasibleSeed = '';
  let infeasibleSeed = '';
  for (let i = 1; i <= 60; i++) {
    const s = `2026${String(i).padStart(4, '0')}`;
    const t = generateInversionTask(s, 'INV-CH05');
    if (t.isPhysicallyFeasible && !feasibleSeed) feasibleSeed = s;
    if (!t.isPhysicallyFeasible && !infeasibleSeed) infeasibleSeed = s;
    if (feasibleSeed && infeasibleSeed) break;
  }
  assert.ok(feasibleSeed && infeasibleSeed);

  // 1) Valid feasible token passes teacher verification
  const fTask = generateInversionTask(feasibleSeed, 'INV-CH05');
  const fSol = solveFeasibleReference(fTask) as Ch05Params;
  const fEv = evaluateInversionSubmission(fTask, 'feasible', fSol, null);
  assert.equal(fEv.passed, true);
  const vOk = verifyInversionToken(fEv.verificationToken);
  assert.equal(vOk.valid, true);
  assert.equal(vOk.fingerprintMatch, true);
  assert.equal(vOk.physicsPassed, true);

  // 2) Tampering spacing d by ~1% (e.g. +0.005) breaks fingerprint check!
  const tamperedD = (fSol.dLambda * 1.01 + 0.005).toFixed(3);
  const tamperedToken = fEv.verificationToken.replace(
    `d=${fSol.dLambda.toFixed(3)}`,
    `d=${tamperedD}`,
  );
  assert.notEqual(tamperedToken, fEv.verificationToken);
  const vTampered = verifyInversionToken(tamperedToken);
  assert.equal(vTampered.valid, false);
  assert.equal(vTampered.fingerprintMatch, false);

  // 3) Valid infeasible trap token passes teacher verification
  const iTask = generateInversionTask(infeasibleSeed, 'INV-CH05');
  const iEv = evaluateInversionSubmission(iTask, 'infeasible', iTask.defaultParams, 'GRATING_LOBE_BOUND');
  assert.equal(iEv.passed, true);
  const vInfOk = verifyInversionToken(iEv.verificationToken);
  assert.equal(vInfOk.valid, true);

  // 4) Also check CH04 / CH07 / CH10 natural feasible tokens pass teacher verifier
  for (const id of ['INV-CH04', 'INV-CH07', 'INV-CH10'] as const) {
    let found = false;
    for (let i = 1; i <= 30; i++) {
      const s = `S${i}`;
      const t = generateInversionTask(s, id);
      if (t.isPhysicallyFeasible) {
        const sol = solveFeasibleReference(t) as Ch04Params | Ch07Params | Ch10Params;
        const ev = evaluateInversionSubmission(t, 'feasible', sol, null);
        assert.equal(ev.passed, true, `${id} seed=${s} failed`);
        assert.equal(verifyInversionToken(ev.verificationToken).valid, true);
        found = true;
        break;
      }
    }
    assert.equal(found, true);
  }
});

test('T3.1 Safety: evaluateInversionSubmission never throws on cross-template stale params', () => {
  const ch05Task = generateInversionTask('20260101', 'INV-CH05');
  for (const id of ALL_IDS) {
    const targetTask = generateInversionTask('20260101', id);
    const ev = evaluateInversionSubmission(targetTask, 'feasible', ch05Task.defaultParams, null);
    assert.equal(ev.templateId, id);
    assert.equal(ev.constraints.length, 4);
    assert.match(ev.fingerprint, /^EM(4|5|7|10)-[0-9A-F]{4}-[0-9A-F]{4}$/);
  }
});
