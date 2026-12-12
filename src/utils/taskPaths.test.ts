import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CROSS_CHAPTER_TASK_PATHS,
  filterTaskPaths,
  getRecommendedPathsForDepth,
  getTaskPathMetrics,
  validateTaskPathAnchors,
} from '../data/taskPathsData.ts';

test('every task path step points to an existing chapter and section in BOOK_CHAPTERS', () => {
  const issues = validateTaskPathAnchors();
  assert.deepEqual(issues, [], `Invalid task path anchors: ${JSON.stringify(issues)}`);
  assert.equal(CROSS_CHAPTER_TASK_PATHS.length, 6);
});

test('filtering by audience and keyword works accurately', () => {
  const ug = filterTaskPaths('undergrad');
  const grad = filterTaskPaths('grad');
  assert.ok(ug.length >= 3);
  assert.ok(grad.length >= 3);
  assert.ok(ug.every((p) => p.audience !== 'grad'));
  assert.ok(grad.every((p) => p.audience !== 'undergrad'));

  const ka = filterTaskPaths('all', 'Ka 频段');
  assert.equal(ka.length, 1);
  assert.equal(ka[0].id, 'ka-satcom-link');

  const recGrad = getRecommendedPathsForDepth('grad');
  assert.ok(recGrad.some((p) => p.id === 'mmwave-phased-array'));
});

test('task path metrics compute minutes, unique chapters, and reader progress', () => {
  const kaPath = CROSS_CHAPTER_TASK_PATHS[0];
  const m = getTaskPathMetrics(kaPath, {
    visitedChapters: [3, 6, 10],
    completedChapters: [3],
  });
  assert.ok(m.totalMinutes > 40);
  assert.deepEqual(m.uniqueChapters, [3, 6, 10, 12]);
  assert.equal(m.visitedStepCount, 4); // ch3, ch6, ch10 (2 steps)
  assert.equal(m.completedStepCount, 1);
});
