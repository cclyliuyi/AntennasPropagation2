import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  loadChapterProgress,
  saveChapterProgress,
  type StorageLike,
} from './chapterProgress.ts';
import {
  BOOK_CHAPTERS,
  getDefaultReaderState,
  readChapterActivity,
  searchBookIndex,
} from '../data/bookCatalog.ts';
import { computeChapterMastery } from './learningDiagnostics.ts';
import { buildInquiryAiPrompt } from './aiContextPack.ts';
import { inquiries } from '../data/inquiries.ts';
import {
  LESSON_HARDWARE_OVERRIDES,
  SANDBOX_HARDWARE,
} from '../data/hardwareRealismCatalog.ts';
import { notebook, writeEntry } from '../components/lesson/record.ts';

function createMemoryStorage(): StorageLike & { store: Map<string, string> } {
  const store = new Map<string, string>();
  return {
    store,
    getItem(key: string) {
      return store.get(key) ?? null;
    },
    setItem(key: string, value: string) {
      store.set(key, value);
    },
  };
}

function installGlobalLocalStorage(mem: ReturnType<typeof createMemoryStorage>) {
  const ls = {
    getItem: (k: string) => mem.getItem(k),
    setItem: (k: string, v: string) => mem.setItem(k, v),
    removeItem: (k: string) => {
      mem.store.delete(k);
    },
    clear: () => {
      mem.store.clear();
    },
    key: (i: number) => Array.from(mem.store.keys())[i] ?? null,
    get length() {
      return mem.store.size;
    },
  };
  Object.defineProperty(globalThis, 'localStorage', {
    value: ls,
    configurable: true,
    writable: true,
  });
}

describe('Audit Upgrade Suite (M1–M4)', () => {
  it('#1: chapterProgress round-trips completedChecks & gates across Chapters 1–12', () => {
    const mem = createMemoryStorage();
    for (const ch of BOOK_CHAPTERS) {
      saveChapterProgress(
        ch.id,
        {
          completedChecks: [`MC-${ch.id}.1`, `MC-${ch.id}.2`],
          passedGates: ['G1'],
          passedDerivs: ['D1'],
        },
        mem,
      );
      const loaded = loadChapterProgress(ch.id, mem);
      assert.deepEqual(loaded.completedChecks, [`MC-${ch.id}.1`, `MC-${ch.id}.2`]);
      assert.deepEqual(loaded.passedGates, ['G1']);
      assert.deepEqual(loaded.passedDerivs, ['D1']);
    }
  });

  it('#2 & #3: readChapterActivity recognizes completedChecks AND ap.inquiry.v1.* records', () => {
    const mem = createMemoryStorage();
    // Chapter 1 uses completedChecks array
    mem.setItem(
      'em_ch01_progress_v1',
      JSON.stringify({ completedChecks: ['MC-1', 'MC-2'], passedGates: ['G1'] }),
    );
    // Inquiry record for §1.2
    mem.setItem('ap.inquiry.v1.1.2', JSON.stringify({ prediction: 1, position: 107 }));

    const reader = getDefaultReaderState();
    reader.visitedChapters = [1];

    const stats = readChapterActivity(1, reader, mem);
    assert.equal(stats.mcDoneCount, 2);
    assert.equal(stats.gatesDoneCount, 1);
    assert.ok(stats.inquiriesDoneCount >= 1);
    assert.ok(stats.inquiriesTotalCount >= 6);
  });

  it('#21: passive visit-only mastery stays strictly below 10% and grows with checks/inquiries', () => {
    const passive = computeChapterMastery(3, {
      visited: true,
      completed: false,
      mcDoneCount: 0,
      gatesDoneCount: 0,
      inquiriesDoneCount: 0,
      inquiriesTotalCount: 6,
      masteredCards: 0,
      totalCards: 4,
      transferDone: false,
    });
    assert.ok(
      passive.score < 0.05,
      `Expected visit-only mastery < 0.05, got ${passive.score}`,
    );

    const active = computeChapterMastery(3, {
      visited: true,
      completed: false,
      mcDoneCount: 3,
      gatesDoneCount: 1,
      inquiriesDoneCount: 2,
      inquiriesTotalCount: 6,
      masteredCards: 0,
      totalCards: 4,
      transferDone: false,
    });
    assert.ok(active.score > passive.score + 0.1);
  });

  it('#32: full-text + synonym search answers natural-language query "为什么半波振子是 73 Ω"', () => {
    const hits = searchBookIndex('为什么半波振子是 73 Ω');
    assert.ok(hits.length > 0, 'Expected hits for natural-language dipole resistance query');
    const topChapters = hits.slice(0, 6).map((h) => h.chapter);
    assert.ok(
      topChapters.includes(1) || topChapters.includes(4),
      `Expected Chapter 1 or 4 in top 6 hits, got ${JSON.stringify(topChapters)}`,
    );
  });

  it('#33: buildInquiryAiPrompt produces structured Markdown with section, LaTeX, slider value, and prediction', () => {
    const q = inquiries.get('1.2')!;
    const prompt = buildInquiryAiPrompt({
      inquiry: q,
      entry: { prediction: 1, position: 107, note: '张角变大辐射电阻上升' },
      x: 107,
      sectionTitle: '平行双线如何变成天线',
    });
    assert.match(prompt, /§1\.2/);
    assert.match(prompt, /107/);
    assert.match(prompt, /张角变大辐射电阻上升/);
    assert.match(prompt, /\$/);
  });

  it('#7: hardware catalog has zero branded Mate70 teardown or Keysight VNA image references', () => {
    const allSpecimens = [
      ...Object.values(SANDBOX_HARDWARE),
      ...Object.values(LESSON_HARDWARE_OVERRIDES),
    ];
    for (const s of allSpecimens) {
      assert.ok(
        !s.image.includes('mate70_frame_ifa_teardown'),
        `Branded teardown image still referenced: ${s.image}`,
      );
      assert.ok(
        !s.image.includes('hw_vna_solt_smith_kit'),
        `Branded VNA kit image still referenced: ${s.image}`,
      );
    }
  });

  it('#5: notebook() exports personal inquiry notes and reflection prompts cleanly', () => {
    const mem = createMemoryStorage();
    installGlobalLocalStorage(mem);
    writeEntry('3.3', {
      prediction: -1,
      position: 45,
      note: '线极化旋转 45 度功率下降 3 dB',
    });
    const md = notebook();
    assert.match(md, /## 3\.3/);
    assert.match(md, /线极化旋转 45 度功率下降 3 dB/);
  });
});
