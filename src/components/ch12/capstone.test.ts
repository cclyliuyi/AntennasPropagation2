import assert from 'node:assert/strict';
import test from 'node:test';
import { fieldAt, streetPreset, wavelengthM } from '../../chapters/ch12/channel.ts';
import { E2E_PRESETS, runE2ELink } from '../../kernel/channel/e2e.ts';
import { evaluateRisLink } from '../../kernel/channel/ris.ts';
import {
  budgetVerdict,
  linkSlots,
  planLabel,
  snapshotNote,
  probeStreet,
  rateRequirement,
  scenarioValidity,
  streetDesign,
  waterfallValues,
} from './capstone.ts';
import { focusPanel, panelField } from './risPhases.ts';

function close(actual: number, expected: number, tolerance = 1e-8) {
  assert.ok(Math.abs(actual - expected) < tolerance, String(actual) + ' vs ' + expected);
}

test('S7 holds the phase setting while the phone moves, then restores constructive addition', () => {
  const aim = focusPanel(0, 0);
  const panel = (deg: number, cmd: number[]) => panelField(deg, 0, cmd, 'ris', 0);
  assert.equal(panelField(0, 0, aim, 'metal', 0).power, 0);
  close(panelField(30, 0, aim, 'metal', 0).power, 1);
  close(panelField(30, 0, aim, 'wall', 0).power, 0.25);
  close(panel(0, aim).power, 1);
  assert.equal(panel(30, aim).power, 0);
  close(panel(30, focusPanel(30, 0)).power, 1);
  close(
    panel(
      0,
      aim.map((phase, i) => (i === 1 ? phase + 180 : phase)),
    ).power,
    0.5625,
  );
  close(
    panel(
      0,
      aim.map((phase) => phase + 90),
    ).power,
    1,
  );
});

test('S7 compares blockage on the direct route without changing the ideal panel path', () => {
  const panel = { freqGhz: 28, d1M: 20, d2M: 50, nElements: 1024, implLossDb: 0, quantBits: 0 } as const;
  const open = evaluateRisLink({ ...panel, directBlockDb: 0 });
  const blocked = evaluateRisLink({ ...panel, directBlockDb: 25 });
  assert.equal(open.inNearField, false);
  close(open.cascadedGainDb, blocked.cascadedGainDb);
  close(open.diffDb, -14.34, 0.005);
  close(blocked.diffDb, 10.66, 0.005);
});

test('S7 distinguishes a finite row of quantized cells from a statistical loss', () => {
  const cmd = focusPanel(0, 0);
  close(panelField(0, 0, cmd, 'ris', 2).power, 1);
  const angle = 17,
    tilt = 5;
  const next = focusPanel(angle, tilt);
  const q1 = panelField(angle, tilt, next, 'ris', 1);
  const q2 = panelField(angle, tilt, next, 'ris', 2);
  assert.ok(q1.cells.every((c) => c.set % 180 === 0));
  assert.ok(q2.cells.every((c) => c.set % 90 === 0));
  assert.ok(q1.power < q2.power && q2.power < 1);
});

test('S8 transfers all canonical budgets to the waterfall, including negative excess and wall loss', () => {
  for (const cfg of [
    ...Object.values(E2E_PRESETS),
    { ...E2E_PRESETS.w3_leo_d2c, indoorPenLossDb: 20 },
    { ...E2E_PRESETS.w1_mmwave_los, distM: 10 },
  ]) {
    const result = runE2ELink(cfg);
    const slots = linkSlots(result);
    close(waterfallValues(slots).prFinal, result.prEdgeDbm);
    close(waterfallValues(slots).snrFinal, result.snrEdgeDb);
    assert.equal(result.feasible, result.snrEdgeDb >= rateRequirement(cfg));
    assert.equal(scenarioValidity(cfg).length, 0);
  }
});

test('S8 leaves old unselected path and ionosphere records out of a street budget', () => {
  const slots = linkSlots(runE2ELink(E2E_PRESETS.w1_mmwave_nlos));
  const old = { ...slots.groundSlot, lossDb: 999, lit: false };
  const view = waterfallValues({
    ...slots,
    groundSlot: old,
    atmoSlot: old,
    ionoSlot: old,
    fadingShadow: old,
    fadingSmall: old,
  });
  close(view.prFinal, slots.txEirpDbm - slots.fsplDb + slots.rxGainDb);
  assert.ok(scenarioValidity({ ...E2E_PRESETS.w1_mmwave_los, pathLossModel: 'hata_urban' }).length > 0);
});

test('12.7 到 12.8 区分工坊改动、单独写入余量和重新同步整套方案', () => {
  const cfg = streetDesign(streetPreset('scatter'));
  const baseline = linkSlots(runE2ELink(E2E_PRESETS.w1_mmwave_los), '默认算例');
  assert.match(snapshotNote(baseline), /默认算例.*28 GHz.*目标 1000 Mbit/);
  const result = runE2ELink(cfg);
  const slots = linkSlots(result);
  assert.match(snapshotNote(slots), /S8 同步时.*街道.*3\.5 GHz.*200 m.*64 发 \/ 1 收.*目标 50 Mbit/);
  assert.equal(slots.snapshot.requiredDb, rateRequirement(cfg));
  const edited = { ...cfg, txElements: 256 };
  assert.notEqual(planLabel(cfg), planLabel(edited));
  assert.equal(slots.snapshot.plan, planLabel(cfg));
  const shadow = { ...slots.fadingShadow, lossDb: 18.61, lit: true, from: 'S1' as const };
  const small = { ...slots.fadingSmall, lossDb: 20, lit: true, from: 'S2' as const };
  const partial = { ...slots, fadingShadow: shadow, fadingSmall: small };
  assert.match(snapshotNote(partial), /阴影余量来自S1.*多径余量来自S2/);
  assert.equal(partial.snapshot.plan, planLabel(cfg));
  close(waterfallValues(partial).snrFinal, result.snrMedianDb - 38.61);
  const updated = linkSlots(runE2ELink(edited));
  assert.doesNotMatch(snapshotNote(updated), /余量来自/);
  assert.match(snapshotNote(updated), /256 发/);
  close(waterfallValues(updated).snrFinal, runE2ELink(edited).snrEdgeDb);
  assert.match(snapshotNote(linkSlots(runE2ELink({ ...cfg, distM: 6100 }))), /越界/);
  assert.match(planLabel(E2E_PRESETS.w3_leo_d2c), /轨高 550 km，仰角/);
});

test('S8 W1 requires both SNR and rate; just increasing transmit elements misses the target', () => {
  const base = E2E_PRESETS.w1_mmwave_nlos;
  const larger = { ...base, txElements: 256 };
  const result = runE2ELink(larger);
  close(rateRequirement(base), 6.68093, 0.00001);
  close(rateRequirement({ ...base, bandwidthHz: 200e6 }), 14.91, 0.005);
  const narrow = runE2ELink({ ...base, bandwidthHz: 200e6 });
  close(narrow.snrEdgeDb, 1.57, .005);
  close(narrow.rateEdgeBps / 1e6, 257, .5);
  assert.equal(budgetVerdict(narrow), '达到接收门限，未达到目标速率');
  assert.deepEqual(
    [base, larger, { ...larger, rxElements: 8 }, { ...base, distM: 100 }].map(
      (scenario) => Math.round(runE2ELink(scenario).rateEdgeBps / 1e6),
    ),
    [312, 782, 1102, 1287],
  );
  assert.ok(result.snrEdgeDb > 0 && !result.feasible);
  assert.equal(budgetVerdict(result), '达到接收门限，未达到目标速率');
  assert.equal(budgetVerdict(runE2ELink(base)), '接收门限与目标速率均未达标');
  assert.equal(budgetVerdict(runE2ELink({ ...larger, rxElements: 8 })), '接收门限与目标速率均达标');
  assert.equal(budgetVerdict(runE2ELink({ ...base, targetRateMbps: 100 })), '速率上限够用，未达到接收门限');
  assert.ok(runE2ELink({ ...larger, rxElements: 8 }).feasible);
  assert.ok(runE2ELink({ ...base, distM: 100 }).feasible);
});

test('S8 uses the original rays and incurs no second small-scale margin on the measured field', () => {
  const s = streetPreset('one');
  const c = streetDesign(s);
  const flat = runE2ELink(c);
  close(flat.shadowMarginDb, s.shadowDb);
  close(probeStreet(s, flat).rateBps, flat.rateEdgeBps, 0.0001);
  const fade = runE2ELink({ ...c, includeSmallFadeMargin: true });
  close(probeStreet(s, fade).rateBps, flat.rateEdgeBps, 0.0001);
  assert.ok(fade.rateEdgeBps < flat.rateEdgeBps);
  const opposed = streetPreset('two');
  opposed.xM = wavelengthM(opposed) / 4;
  const nullProbe = probeStreet(opposed, flat);
  assert.equal(nullProbe.rateBps, 0);
  assert.equal(nullProbe.probeDb, -Infinity);
  const echo = streetPreset('echo');
  echo.offsetMHz = 0.5;
  const probe = probeStreet(echo, flat);
  assert.equal(probe.probeDb, 10 * Math.log10(fieldAt(echo).power));
  assert.ok(probe.rateBps > 0 && probe.rateBps < flat.rateEdgeBps);
});

test('S8 preserves the S1 coverage percentile as well as its actual margin', () => {
  const s = streetPreset('scatter');
  const cfg = streetDesign({ ...s, edgeCoveragePct: 99, shadowDb: 18.61 });
  assert.equal(cfg.edgeCoveragePct, 99);
  assert.ok(Math.abs(cfg.shadowSigmaDb - 8) < 0.01);
  assert.ok(Math.abs(runE2ELink(cfg).shadowMarginDb - 18.61) < 1e-6);
  assert.equal(streetDesign({ ...s, edgeCoveragePct: 50, shadowDb: 0 }).shadowSigmaDb, 0);
});
