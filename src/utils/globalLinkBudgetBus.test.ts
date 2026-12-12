import assert from 'node:assert/strict';
import test from 'node:test';
import {
  GLOBAL_LINK_BUDGET_KEY,
  clearLinkBudgetSlot,
  loadGlobalLinkBudget,
  publishLinkBudgetSlot,
  resetGlobalLinkBudget,
  summarizeGlobalLinkBudget,
  type StorageLike,
} from './globalLinkBudgetBus.ts';

function createMemoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => {
      map.set(k, v);
    },
    removeItem: (k) => {
      map.delete(k);
    },
  };
}

test('globalLinkBudgetBus initializes empty and survives corrupted JSON gracefully', () => {
  const store = createMemoryStorage();
  const initial = loadGlobalLinkBudget(store);
  assert.equal(initial.ground, null);
  assert.equal(initial.atmo, null);
  assert.equal(initial.iono, null);
  assert.equal(initial.fading, null);

  store.setItem(GLOBAL_LINK_BUDGET_KEY, '{not-valid-json');
  const recovered = loadGlobalLinkBudget(store);
  assert.equal(recovered.ground, null);
  assert.equal(summarizeGlobalLinkBudget(recovered).litCount, 0);
});

test('globalLinkBudgetBus propagates Ch09 ground -> Ch10 atmo -> Ch11 iono -> Ch12 fading slots', () => {
  const store = createMemoryStorage();

  publishLinkBudgetSlot(
    'ground',
    {
      deltaDb: -6.02,
      label: '刃形绕射 v = 0',
      source: 'ch09.S6',
      summary: '山脊触碰直视线',
      updatedAt: '2026-01-01T00:00:00Z',
    },
    store,
  );

  publishLinkBudgetSlot(
    'atmo',
    {
      totalLossDb: 6.7,
      gasDb: 0.12,
      cloudDb: 0.0,
      rainDb: 3.26,
      noiseDb: 3.32,
      filledCount: 3,
      label: '12 GHz 大雨 + 噪声温升',
      source: 'ch10.S6',
      updatedAt: '2026-01-01T00:01:00Z',
    },
    store,
  );

  publishLinkBudgetSlot(
    'iono',
    {
      lossDb: 4.5,
      part: 'absorption',
      label: '日间 D 层吸收',
      source: 'ch11.S4',
      freqMhz: 7.2,
      note: '正午低仰角',
      updatedAt: '2026-01-01T00:02:00Z',
    },
    store,
  );

  publishLinkBudgetSlot(
    'fading',
    {
      shadowLossDb: 8.2,
      smallLossDb: 11.4,
      totalLossDb: 19.6,
      label: '90% 覆盖阴影 + 2xMRC 多径',
      source: 'ch12.S8',
      updatedAt: '2026-01-01T00:03:00Z',
    },
    store,
  );

  const loaded = loadGlobalLinkBudget(store);
  assert.equal(loaded.ground?.deltaDb, -6.02);
  assert.equal(loaded.atmo?.totalLossDb, 6.7);
  assert.equal(loaded.iono?.lossDb, 4.5);
  assert.equal(loaded.fading?.totalLossDb, 19.6);

  const summary = summarizeGlobalLinkBudget(loaded);
  assert.equal(summary.litCount, 4);
  assert.ok(Math.abs(summary.totalExtraLossDb - (6.02 + 6.7 + 4.5 + 19.6)) < 1e-9);
});

test('globalLinkBudgetBus clears individual slots and resets cleanly', () => {
  const store = createMemoryStorage();
  publishLinkBudgetSlot(
    'ground',
    {
      deltaDb: 1.8, // constructive two-ray gain -> 0 extra loss
      label: '两径建设性干涉',
      source: 'ch09.S5',
      summary: '相长干涉峰值',
      updatedAt: '2026-01-01T00:00:00Z',
    },
    store,
  );
  publishLinkBudgetSlot(
    'iono',
    {
      lossDb: 3.0,
      part: 'faraday',
      label: '线极化法拉第失配',
      source: 'ch11.S5',
      freqMhz: 1575.42,
      note: '45° 旋转',
      updatedAt: '2026-01-01T00:00:00Z',
    },
    store,
  );

  assert.equal(summarizeGlobalLinkBudget(loadGlobalLinkBudget(store)).groundLossDb, 0);
  assert.equal(summarizeGlobalLinkBudget(loadGlobalLinkBudget(store)).litCount, 2);

  clearLinkBudgetSlot('iono', store);
  const afterClear = loadGlobalLinkBudget(store);
  assert.equal(afterClear.iono, null);
  assert.notEqual(afterClear.ground, null);

  resetGlobalLinkBudget(store);
  assert.equal(summarizeGlobalLinkBudget(loadGlobalLinkBudget(store)).litCount, 0);
});
