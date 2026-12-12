import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeUnifiedKgLayout,
  parseSectionOrder,
  sectionToAnchorId,
  validateUnifiedKg,
} from './knowledgeGraphLayout.ts';
import { ALL_CHAPTER_REVIEW_BUNDLES } from '../data/unifiedBookReviewData.ts';

test('all 12 chapters have valid knowledge graphs with zero empty or unmatched lanes', () => {
  for (let ch = 1; ch <= 12; ch++) {
    const bundle = ALL_CHAPTER_REVIEW_BUNDLES[ch];
    assert.ok(bundle, `Chapter ${ch} review bundle must exist`);

    const res = validateUnifiedKg(bundle.lanes, bundle.nodes, bundle.edges);
    assert.deepEqual(res.duplicateIds, [], `Ch${ch} duplicateIds`);
    assert.deepEqual(res.danglingEdges, [], `Ch${ch} danglingEdges`);
    assert.deepEqual(res.overlappingPairs, [], `Ch${ch} overlappingPairs`);
    assert.deepEqual(res.unmatchedLanes, [], `Ch${ch} unmatchedLanes`);
    assert.deepEqual(res.emptyLanes, [], `Ch${ch} emptyLanes`);
    assert.equal(res.valid, true, `Ch${ch} knowledge graph must be valid`);
  }
});

test('Chapter 2 knowledge graph populates all three lanes (potential, zones, power) and sorts 2.W after 2.3/2.4', () => {
  const ch2 = ALL_CHAPTER_REVIEW_BUNDLES[2];
  assert.deepEqual(
    ch2.lanes.map((l) => l.id),
    ['potential', 'zones', 'power']
  );

  const layout = computeUnifiedKgLayout(ch2.lanes, ch2.nodes, ch2.edges);
  const byLane = new Map<string, typeof layout.nodes>();
  for (const pn of layout.nodes) {
    if (pn.band !== 'lane') continue;
    const arr = byLane.get(pn.node.lane) ?? [];
    arr.push(pn);
    byLane.set(pn.node.lane, arr);
  }

  assert.ok((byLane.get('potential')?.length ?? 0) >= 5, 'Lane 1 (potential) should have nodes');
  assert.ok((byLane.get('zones')?.length ?? 0) >= 5, 'Lane 2 (zones) should have nodes');
  assert.ok((byLane.get('power')?.length ?? 0) >= 4, 'Lane 3 (power) should have nodes');

  // Verify 2.W workshop nodes sit below 2.3 / 2.4 nodes in the zones lane
  const zonesNodes = byLane.get('zones') ?? [];
  const numberedMaxY = Math.max(
    ...zonesNodes.filter((n) => n.node.section !== '2.W').map((n) => n.y)
  );
  const workshopMinY = Math.min(
    ...zonesNodes.filter((n) => n.node.section === '2.W').map((n) => n.y)
  );
  assert.ok(
    workshopMinY >= numberedMaxY,
    `Expected 2.W workshop nodes (y=${workshopMinY}) to sort below numbered sections (max y=${numberedMaxY})`
  );
});

test('parseSectionOrder and sectionToAnchorId handle numbered, workshop, review, and anchor formats', () => {
  assert.ok(parseSectionOrder('2.1') < parseSectionOrder('2.5'));
  assert.ok(parseSectionOrder('2.5') < parseSectionOrder('2.W'));
  assert.ok(parseSectionOrder('2.W') < parseSectionOrder('2.R'));
  assert.equal(parseSectionOrder('s3-1'), parseSectionOrder('3.1'));
  assert.equal(parseSectionOrder('s9-w'), parseSectionOrder('9.W'));

  assert.equal(sectionToAnchorId('2.1'), 's2-1');
  assert.equal(sectionToAnchorId('2.W'), 's2-w');
  assert.equal(sectionToAnchorId('9.W'), 's9-w');
  assert.equal(sectionToAnchorId('2.R'), 's2-r');
});

test('no chapter knowledge graph exposes raw anchor IDs (like s3-1 or s9-w) as display section labels', () => {
  for (let ch = 1; ch <= 12; ch++) {
    const bundle = ALL_CHAPTER_REVIEW_BUNDLES[ch];
    for (const node of bundle.nodes) {
      if (!node.section) continue;
      assert.equal(
        /^s\d+-/i.test(node.section),
        false,
        `Ch${ch} node "${node.id}" has raw anchor string "${node.section}" in display section`
      );
    }
  }
});

test('Chapter 7 knowledge graph keeps c.metasurface in Lane 3 (tradeoff) for balanced 2-column grids across all 3 lanes', () => {
  const ch7 = ALL_CHAPTER_REVIEW_BUNDLES[7];
  const layout = computeUnifiedKgLayout(ch7.lanes, ch7.nodes, ch7.edges);
  const counts: Record<string, number> = {};
  for (const pn of layout.nodes) {
    if (pn.band !== 'lane') continue;
    counts[pn.node.lane] = (counts[pn.node.lane] ?? 0) + 1;
  }
  assert.equal(counts.radiate, 8);
  assert.equal(counts.tune, 6);
  assert.equal(counts.tradeoff, 6);
  assert.equal(layout.nodeMap['c.slot']?.band, 'lane');
  assert.equal(layout.nodeMap['c.slot']?.node.lane, 'radiate');
  assert.equal(layout.nodeMap['c.metasurface']?.band, 'lane');
  assert.equal(layout.nodeMap['c.metasurface']?.node.lane, 'tradeoff');
});
