import assert from 'node:assert/strict';
import test from 'node:test';
import {
  MAX_NAV_HISTORY,
  canGoBack,
  canGoForward,
  createInitialNavHistory,
  detectCurrentBookAnchor,
  formatNavLabels,
  getCurrentNavEntry,
  getNextNavEntry,
  getOriginNavEntry,
  getPreviousNavEntry,
  jumpToNavHistoryIndex,
  pushNavHistory,
  stepBackNavHistory,
  stepForwardNavHistory,
  updateCurrentNavSnapshot,
} from './navHistory.ts';

test('formatNavLabels formats book anchors and chapter sections cleanly', () => {
  const bookMeth = formatNavLabels('book', 'methodology');
  assert.equal(bookMeth.label, '全书首页 · 八大可迁移方法论');
  assert.equal(bookMeth.shortLabel, '首页 · 方法论');

  const ch2Sec1 = formatNavLabels(2, '§2.1');
  assert.match(ch2Sec1.label, /^第 2 章 .* · §2\.1 /);
  assert.equal(ch2Sec1.shortLabel, '第 2 章 §2.1');

  const ch11Root = formatNavLabels(11);
  assert.match(ch11Root.label, /^第 11 章 · /);
  assert.match(ch11Root.shortLabel, /^第 11 章 /);
});

test('book navigation distinguishes the two frontispieces from the contents and the antenna atlas', () => {
  const ids = ['toc', 'field-atlas', 'preface', 'methodology', 'antenna-atlas'];
  let current = 0;
  const doc = {
    getElementById(id: string) {
      const index = ids.indexOf(id);
      return index === -1 ? null : { getBoundingClientRect: () => ({ top: (index - current) * 850 + 68 }) };
    },
  } as Document;
  for (; current < ids.length; current++) assert.equal(detectCurrentBookAnchor(doc), ids[current]);
  assert.equal(formatNavLabels('book', 'field-atlas').shortLabel, '首页 · 电磁图志');
  assert.equal(formatNavLabels('book', 'preface').shortLabel, '首页 · 写给读者');
});

test('multi-hop trail captures departure scroll & section, steps back, forward, and jumps to origin', () => {
  let hist = createInitialNavHistory('book', 'cover', 0, 1000);
  assert.equal(canGoBack(hist), false);
  assert.equal(canGoForward(hist), false);

  // User scrolls down to methodology (scrollY=1850) and jumps to Ch. 2 §2.1
  hist = pushNavHistory(
    hist,
    { view: 2, section: '2.1', scrollY: 0 },
    { scrollY: 1850, section: 'methodology' },
    2000,
  );
  assert.equal(hist.entries.length, 2);
  assert.equal(hist.index, 1);
  assert.equal(canGoBack(hist), true);
  assert.equal(canGoForward(hist), false);

  // Departure entry 0 must have updated section and exact scrollY!
  const origin = getOriginNavEntry(hist);
  assert.equal(origin?.view, 'book');
  assert.equal(origin?.section, 'methodology');
  assert.equal(origin?.scrollY, 1850);
  assert.equal(origin?.shortLabel, '首页 · 方法论');

  // From Ch. 2 (scrolled to 940px at §2.3), jump to Ch. 5 §5.4
  hist = pushNavHistory(
    hist,
    { view: 5, section: '5.4', scrollY: 0 },
    { scrollY: 940, section: '2.3' },
    3000,
  );
  assert.equal(hist.entries.length, 3);
  assert.equal(hist.index, 2);
  assert.equal(getPreviousNavEntry(hist)?.view, 2);
  assert.equal(getPreviousNavEntry(hist)?.scrollY, 940);
  assert.equal(getPreviousNavEntry(hist)?.section, '2.3');

  // Step back from Ch. 5 (at scrollY=420) -> lands on Ch. 2
  hist = stepBackNavHistory(hist, { scrollY: 420, section: '5.4' });
  assert.equal(hist.index, 1);
  assert.equal(getCurrentNavEntry(hist)?.view, 2);
  assert.equal(getCurrentNavEntry(hist)?.scrollY, 940);
  assert.equal(canGoForward(hist), true);
  assert.equal(getNextNavEntry(hist)?.view, 5);
  assert.equal(getNextNavEntry(hist)?.scrollY, 420);

  // Step forward back to Ch. 5
  hist = stepForwardNavHistory(hist, { scrollY: 950 });
  assert.equal(hist.index, 2);
  assert.equal(getCurrentNavEntry(hist)?.view, 5);
  assert.equal(getCurrentNavEntry(hist)?.scrollY, 420);

  // Jump straight back to origin (index 0: "回到最开始点开的那个地方")
  hist = jumpToNavHistoryIndex(hist, 0, { scrollY: 510 });
  assert.equal(hist.index, 0);
  assert.equal(getCurrentNavEntry(hist)?.view, 'book');
  assert.equal(getCurrentNavEntry(hist)?.section, 'methodology');
  assert.equal(getCurrentNavEntry(hist)?.scrollY, 1850);
  assert.equal(canGoBack(hist), false);
  assert.equal(canGoForward(hist), true);
});

test('branching after stepping back truncates forward tail and deduplicates same-spot clicks', () => {
  let hist = createInitialNavHistory('book', 'toc', 500, 1000);
  hist = pushNavHistory(hist, { view: 3 }, { scrollY: 500 }, 2000);
  hist = pushNavHistory(hist, { view: 6 }, { scrollY: 300 }, 3000);

  // Deduplicate exact same chapter/section with negligible scroll difference
  const deduped = pushNavHistory(hist, { view: 6, scrollY: 30 }, { scrollY: 20 }, 3500);
  assert.equal(deduped.entries.length, 3);

  // Step back to Ch. 3, then branch to Ch. 11 -> Ch. 6 should be truncated
  hist = stepBackNavHistory(hist, { scrollY: 600 });
  assert.equal(getCurrentNavEntry(hist)?.view, 3);
  hist = pushNavHistory(hist, { view: 11, section: '11.2' }, { scrollY: 310 }, 4000);
  assert.equal(hist.entries.length, 3);
  assert.deepEqual(
    hist.entries.map((e) => e.view),
    ['book', 3, 11],
  );
  assert.equal(canGoForward(hist), false);
});

test('history stack enforces MAX_NAV_HISTORY cap cleanly', () => {
  let hist = createInitialNavHistory('book', 'cover', 0, 1);
  for (let i = 0; i < MAX_NAV_HISTORY + 15; i++) {
    const ch = ((i % 12) + 1) as 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12;
    hist = pushNavHistory(hist, { view: ch }, { scrollY: i * 10 }, i + 2);
  }
  assert.equal(hist.entries.length, MAX_NAV_HISTORY);
  assert.equal(hist.index, MAX_NAV_HISTORY - 1);
});

test('updateCurrentNavSnapshot updates scrollY without changing stack length', () => {
  let hist = createInitialNavHistory('book', 'cover', 0, 100);
  hist = updateCurrentNavSnapshot(hist, { scrollY: 777, section: 'toc' });
  assert.equal(hist.entries.length, 1);
  assert.equal(hist.entries[0].scrollY, 777);
  assert.equal(hist.entries[0].section, 'toc');
});
