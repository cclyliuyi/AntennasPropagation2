import { sectionForActivity } from './ch01Outline.ts';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import katex from 'katex';
import { inquiries } from './inquiries.ts';
import { BOOK_CHAPTERS, searchBookIndex } from './bookCatalog.ts';
import { openingTitles } from './openingTitles.ts';
import { direction, notebook, writeEntry, readEntry } from '../components/lesson/record.ts';

test('Every inquiry is mounted once in reading order, including the embedded array chapter', () => {
  const review = BOOK_CHAPTERS.map((c) => c.sections.at(-1)!.num);
  const all = BOOK_CHAPTERS.flatMap((c) => c.sections.map((s) => s.num));
  assert.equal(all.length, 116);
  for (const c of BOOK_CHAPTERS) assert.equal(c.sectionCount, c.sections.length);
  const topics = all.filter((id) => !id.endsWith('.0') && !review.includes(id));
  assert.equal(topics.length, 92);
  assert.deepEqual([...inquiries.keys()], topics);
  for (const c of BOOK_CHAPTERS) {
    const src = readFileSync(
      c.id === 5 ? 'public/ch05/index.html' : 'src/chapters/Chapter' + c.numStr + '.tsx',
      'utf8',
    );
    const placements = Array.from(
      src.matchAll(/(?:<InquiryLesson id|data-inquiry)="([^"]+)"/g),
      (m) => m[1],
    );
    assert.deepEqual(
      placements,
      c.id === 1
        ? ['1.4', '1.5', '1.3', '1.2', '1.1', '1.7', '1.6', '1.8'] // Stable IDs keep the original lab notes.
        : c.id === 2 ? ['2.1', '2.2', '2.5', '2.4', '2.3', '2.6']
        : c.id === 3 ? ['3.1', '3.2', '3.4', '3.3', '3.5', '3.6', '3.7']
        : topics.filter((id) => id.startsWith(c.id + '.')),
    );
    if (c.id === 3) {
      for (const activity of placements) {
        const owner = src.split('<InquiryLesson id="' + activity + '"')[0].split('<section id="s3-').at(-1)!.split('"')[0];
        assert.equal('3.' + (owner === 'w' ? '7' : owner), sectionForActivity(activity));
      }
    }
    if (c.id === 2) {
      for (const activity of placements) {
        const owner = src.split('<InquiryLesson id="' + activity + '"')[0].split('<section id="s2-').at(-1)!.split('"')[0];
        assert.equal('2.' + owner, sectionForActivity(activity));
      }
    }
    if (c.id === 1) {
      for (const activity of placements) {
        const owner = src.split('<InquiryLesson id="' + activity + '"')[0].split('<section className="sec" id="sec-').at(-1)!.split('"')[0];
        assert.equal(owner, sectionForActivity(activity));
      }
    }
    const chapter = c.id === 5 ? readFileSync('src/chapters/Chapter05.tsx', 'utf8') : src;
    const custom = [...chapter.matchAll(/<InquiryLesson id="([\d.]+)"\s+opening=/g)].map(m => m[1]);
    assert.deepEqual(custom, placements.filter(id => Object.hasOwn(openingTitles, id)));
    const reviewSource = c.id === 12
      ? readFileSync('src/components/ch12/Ch12FullBookReview.tsx', 'utf8') : src;
    const reviews = [...reviewSource.matchAll(/(?:<ChapterExperiment id|data-review)="([\d.]+)"/g)];
    assert.deepEqual(reviews.map(m => m[1]), [c.sections.at(-1)!.num]);
    assert.doesNotMatch(src, /legacyView=|data-sb="S0"/);
  }
});

test('All formulas compile and all slider positions and comparison points are valid', () => {
  for (const q of inquiries.values()) {
    katex.renderToString(q.tex, { throwOnError: true, displayMode: true });
    for (const t of [q.max, q.reference, q.trial]) {
      assert.ok(t >= q.min && t <= q.max, q.id);
      const i = (t - q.min) / q.step;
      assert.ok(Math.abs(i - Math.round(i)) < 1e-6, q.id);
    }
    assert.notEqual(q.reference, q.trial);
    assert.ok(q.question && q.argument && q.intuition && q.reflection);
    for (let i = 0; i <= Math.round((q.max - q.min) / q.step); i++) {
      const x = Number((q.min + i * q.step).toFixed(8));
      assert.ok(Number.isFinite(q.evaluate(x)), q.id + ' at ' + x);
    }
  }
});

test('Independent numerical examples from the twelve chapters', () => {
  const samples: [string, number, number][] = [
    ['1.2', 90, 50],
    ['2.1', 3, 10.00692286],
    ['3.3', 90, 25],
    ['4.1', 90, 1],
    ['5.6', 30, 2 / 3],
    ['6.1', 90, 1],
    ['7.1', 75, 473.0857636],
    ['8.3', 2, 16],
    ['9.1', 30, 100.06922856],
    ['10.4', 99.99, 52.56],
    ['11.7', 100, 200 * Math.sqrt(3)],
    ['12.1', 2, 30 * Math.log10(2)],
  ];
  for (const [id, x, expected] of samples)
    assert.ok(Math.abs(inquiries.get(id)!.evaluate(x) - expected) < 1e-6, id);
});
test('Notebook retains responses and distinguishes independent readings from model output without storage', () => {
  writeEntry('1.2', {
    position: 90,
    prediction: -1,
    measurement: { x: 90, value: 51 },
    note: '只测了一个方向。',
  });
  writeEntry('5.6', { position: 30, note: '比较端点。' });
  assert.equal(readEntry('1.2').position, 90);
  const doc = notebook();
  assert.match(doc, /## 1\.6　馈线和天线，差别在哪里/);
  assert.match(doc, /与模型之差为 1/);
  assert.match(doc, /只测了一个方向。/);
  assert.match(doc, /比较端点。/);
  assert.doesNotMatch(doc, /## 2\.1/);
});

test('Symmetric field samples are not ordered by floating point roundoff', () => {
  for (const id of ['1.3', '4.1', '5.9', '7.3', '9.3'])
    assert.equal(direction(inquiries.get(id)!), 0, id);
});

test('Inquiry questions resolve to the correct section in the book index', () => {
  for (const q of inquiries.values()) {
    const hits = searchBookIndex(q.question);
    assert.ok(hits.some(h => h.section === sectionForActivity(q.id) && h.id === 'inquiry-' + q.id), q.id);
  }
});
