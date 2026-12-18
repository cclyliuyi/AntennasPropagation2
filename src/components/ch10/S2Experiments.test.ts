import test from 'node:test';
import assert from 'node:assert/strict';
import { specificGas, slantGasLayered, slantRainAttenuation } from '../../kernel/propAtmo/index.ts';
import { equalDistanceGas, groundWindowTrial, spectrumBudget } from './S2Experiments.ts';
import { adoptLink, decodeBook, gasLoss, lowOrbitTrial, updateLink } from '../../chapters/ch10/designModel.ts';
import { slantGasEquivalent } from '../../kernel/propAtmo/gas.ts';
import { ch10 } from '../lesson/discovery/ch10.tsx';

test('10.2 G2 由 W2 转 W3，写入 5 km 水平损耗，卫星试调值和地面已保留值不变', () => {
  const start = adoptLink(decodeBook(), 'W3');
  const book = updateLink(start, groundWindowTrial.id, groundWindowTrial.params);
  assert.equal(start.active, 'W2');
  assert.equal(book.active, 'W3');
  assert.deepEqual(book.saved.W3, start.saved.W3);
  assert.deepEqual(book.draft.W2, start.draft.W2);
  const link = book.draft.W3;
  const cursor = {
    spec: specificGas(link.fGhz, 1013.25, 288.15, link.rhoGm3),
    eqSlant: slantGasEquivalent(link.fGhz, 40, 1013.25, 288.15, link.rhoGm3),
    gammaC: 0.2,
  };
  const ground = spectrumBudget(book.active, 'horizontal', link, cursor, false);
  assert.ok(ground.canWrite);
  assert.match(ground.detail, /W3.*60 GHz.*水平 5 km/);
  assert.equal(ground.gasDb, 5 * cursor.spec.total);
  assert.equal(ground.cloudDb, 1);
  assert.equal(ground.gasDb, gasLoss(link));
  assert.notEqual(ground.gasDb, cursor.eqSlant.totalDb);
  assert.ok(!spectrumBudget('W3', 'slant', link, cursor, false).canWrite);
  assert.ok(!spectrumBudget('W2', 'horizontal', link, cursor, false).canWrite);
  assert.ok(!spectrumBudget('W3', 'horizontal', link, cursor, true).canWrite);
  const sat = spectrumBudget('W2', 'specific', { ...link, elDeg: 40 }, cursor, false);
  assert.ok(sat.canWrite);
  assert.equal(sat.gasDb, cursor.eqSlant.totalDb);
  assert.match(sat.detail, /W2.*斜路径 40°/);
});

test('10.7 载波补回后，用温差而非雨天总温度计算噪声', () => {
  const noise = ch10.find(s => s.id === '10.7')!;
  assert.equal(noise.axes[0].start, 0);
  assert.equal(noise.axes[1]?.start, 3);
  assert.match(noise.lead, /附加系统温度”120 K/);
  assert.deepEqual(noise.readings(120, 3, 0).map(x => x[1]), ['240 K', '3.01 dB', '6.01 dB', '−3.01 dB']);
  assert.deepEqual(noise.readings(240, 3, 0).slice(0, 2).map(x => x[1]), ['360 K', '4.77 dB']);
  assert.match(noise.notice(120, 6.01, 0)[0], /回到晴空值/);
});

test('10.7 C3 只有约 27.6° 这一档恰能达标，不能把 7.965 dB 当作 8 dB', () => {
  const low = lowOrbitTrial(27.5), first = lowOrbitTrial(27.6), higher = lowOrbitTrial(27.7);
  assert.ok(low.marginDb < 0 && !low.minimumStep);
  assert.equal(low.cnDb.toFixed(3), '7.965');
  assert.ok(first.marginDb >= 0 && first.minimumStep);
  assert.ok(higher.marginDb > 0 && !higher.minimumStep && higher.durS < first.durS);
});

test('S2 两条路径长度相同，等高路径按当地比衰减累加，上升路径逐层积分', () => {
  const path = equalDistanceGas(22.235, 0, 7.5, 40);
  assert.equal(path.samples.at(-1)?.s, 20);
  assert.ok(Math.abs(path.horizontal - specificGas(22.235).total * 20) < 1e-10);
  assert.ok(path.inclined < path.horizontal);
  assert.ok(path.endAltitude > 12.8 && path.endAltitude < 13);
  for (let i = 1; i < path.samples.length; i++) {
    assert.ok(path.samples[i].inclined >= path.samples[i - 1].inclined);
  }
});

test('S2 竖直方向积分到 40 km 与原有 80 层核验一致', () => {
  for (const h of [0, 3, 20]) {
    const a = equalDistanceGas(60, h, 7.5, 90, 40 - h);
    assert.equal(a.endAltitude, 40);
    assert.ok(Math.abs(a.inclined - slantGasLayered(60, 90, 7.5, h).totalDb) < 1e-8);
  }
});

test('S3 有效路径可长于几何雨程，站点高于雨顶时两者都为零', () => {
  const station = { fGhz: 20, elDeg: 40, pol: 'C' as const, h0Km: 4.5, hsKm: 0, latDeg: 31, r001: 50 };
  const ordinary = slantRainAttenuation(station);
  const steep = slantRainAttenuation({ ...station, elDeg: 80 });
  const clear = slantRainAttenuation({ ...station, hsKm: 5 });
  assert.ok(ordinary.LE < ordinary.Ls && ordinary.naiveDb > ordinary.A001);
  assert.ok(steep.LE > steep.Ls && steep.naiveDb < steep.A001);
  assert.equal(clear.LE, 0);
  assert.equal(clear.Ls, 0);
  assert.equal(clear.A001, 0);
});
