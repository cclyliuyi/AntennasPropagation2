import test from 'node:test';
import assert from 'node:assert/strict';
import {
  METHOD_COMPARISON_LABS,
  FAILURE_LAB_MANUAL,
} from './methodComparisonLab.ts';
import {
  CLASSIC_TEXTBOOK_MAPPING,
  GRADUATE_OFF_RAMPS,
  getMeasuredAnchorDatasets,
} from './graduateReferenceAtlas.ts';
import {
  DESIGN_CHALLENGES,
  buildChallengeReviewMarkdown,
} from './designChallengeGrader.ts';

test('all 4 method comparison labs produce finite classical vs high-order curves and breakdown flags', () => {
  assert.equal(METHOD_COMPARISON_LABS.length, 4);
  for (const lab of METHOD_COMPARISON_LABS) {
    const resDefault = lab.evaluate(lab.defaultValue);
    assert.ok(resDefault.points.length >= 15, `${lab.id} needs dense curve`);
    for (const pt of resDefault.points) {
      assert.ok(Number.isFinite(pt.x) && Number.isFinite(pt.yClassical) && Number.isFinite(pt.yHighOrder));
    }
    const resMin = lab.evaluate(lab.min);
    const resMax = lab.evaluate(lab.max);
    assert.ok(resMin.inBreakdownZone !== resMax.inBreakdownZone, `${lab.id} must cross breakdown boundary between min and max`);
  }
});

test('all 4 failure lab pitfalls distinguish safe vs exploded regimes cleanly', () => {
  assert.equal(FAILURE_LAB_MANUAL.length, 4);
  for (const lab of FAILURE_LAB_MANUAL) {
    const safe = lab.runSimulation(lab.safeValue);
    const trap = lab.runSimulation(lab.trapValue);
    assert.equal(safe.exploded, false, `${lab.id} safeValue should not explode`);
    assert.equal(trap.exploded, true, `${lab.id} trapValue must trigger failure pitfall`);
    assert.ok(trap.series.length >= 15);
  }
});

test('classic textbook mapping and graduate off-ramps cover all 12 chapters with valid DOI links and measured datasets', () => {
  assert.equal(CLASSIC_TEXTBOOK_MAPPING.length, 12);
  assert.equal(GRADUATE_OFF_RAMPS.length, 12);
  const chapters = new Set(CLASSIC_TEXTBOOK_MAPPING.map((r) => r.chapter));
  assert.equal(chapters.size, 12);

  for (const off of GRADUATE_OFF_RAMPS) {
    assert.ok(off.anchors.length >= 1, `ch${off.chapter} needs literature anchor`);
    for (const a of off.anchors) {
      assert.ok(a.doi.includes('/'), `invalid DOI on ch${off.chapter}: ${a.doi}`);
    }
  }

  const datasets = getMeasuredAnchorDatasets();
  assert.equal(datasets.length, 2);
  for (const ds of datasets) {
    assert.ok(ds.points.length >= 8);
    assert.ok(Number.isFinite(ds.rmse) && ds.rmse > 0);
  }
});

test('all 3 Capstone design challenges score >= 82 at reference params and lower at poor initial params', () => {
  assert.equal(DESIGN_CHALLENGES.length, 3);
  for (const ch of DESIGN_CHALLENGES) {
    const initParams: Record<string, number> = {};
    for (const ps of ch.params) initParams[ps.key] = ps.initialValue;
    const initScore = ch.grade(initParams);
    const goodScore = ch.grade(ch.referenceGoodParams);

    assert.ok(goodScore.totalScore >= 82, `${ch.id} reference good score was ${goodScore.totalScore}`);
    assert.ok(
      goodScore.totalScore > initScore.totalScore,
      `${ch.id} good (${goodScore.totalScore}) should beat initial (${initScore.totalScore})`,
    );
    assert.ok(
      goodScore.constraints.every((c) => c.passed),
      `${ch.id} reference good params must pass all hard constraints`,
    );

    const md = buildChallengeReviewMarkdown(ch, ch.referenceGoodParams, goodScore);
    assert.ok(md.includes('40') && md.includes('30') && md.includes(ch.title));
  }
});
