import assert from 'node:assert/strict';
import test from 'node:test';
import { fieldAt, scatterRays, streetPreset, wavelengthM } from '../../chapters/ch12/channel.ts';
import { runShuffleFading } from '../../kernel/channel/fading.ts';
import {
  batchStats,
  compareKey,
  distribute,
  drawBatch,
  magnitude2,
  parts,
  readyToWrite,
  scatterBudgetWarning,
  scanStreet,
  streetChain,
  withK,
  withoutDirect,
} from './ScatterModel.tsx';

function near(a: number, b: number, epsilon = 1e-8) {
  assert.ok(Math.abs(a - b) < epsilon, a + ' differs from ' + b);
}

test('12.2 同一位置停住再添一路。相向两波在 λ/4 抵消，三路在 λ/3 抵消', () => {
  const a = streetPreset('one'),
    b = streetPreset('two'),
    c = streetPreset('three');
  const lambda = wavelengthM(b);
  const absolute = (s: typeof a, u: number) => fieldAt(s, u * lambda).power * magnitude2(s.rays);
  near(absolute(a, 0.25), 1);
  near(absolute(b, 0), 4);
  assert.equal(absolute(b, 0.25), 0);
  near(absolute(b, 0.5), 4);
  near(absolute(c, 0), 9);
  near(absolute(c, 0.25), 1);
  assert.equal(absolute(c, 1 / 3), 0);
  const trace = scanStreet(b);
  near(trace.spacing!, 0.5);
  assert.equal(trace.dips[0].db, -Infinity);
  assert.equal(scanStreet(a).spacing, null);
});

test('12.2 编辑方位、时延、场幅后，轨迹点、相量末端和全章功率使用同一个参考', () => {
  const s = streetPreset('los');
  s.rays[5] = { ...s.rays[5], amp: 0.46, angleDeg: 25.8, phaseDeg: 270, delayNs: 582 };
  s.xM = wavelengthM(s) * 1.25;
  s.offsetMHz = 1.8;
  const field = fieldAt(s);
  const last = streetChain(s).at(-1)!;
  near(last.x, field.re);
  near(last.y, field.im);
  near(scanStreet(s).dots[60].db, 10 * Math.log10(field.power));
  near(parts(distribute(s.rays, 'random', s.seed)).kDb, parts(s.rays).kDb);
});

test('12.2 保留实验原有随机序列和统计口径，支持逐次重放和自定散射幅度', () => {
  for (const ampMode of ['equal', 'random', 'exponential'] as const) {
    for (const kDb of [-Infinity, 6, 10]) {
      const seed = 3,
        nPaths = 16,
        nSamples = 2000,
        thresholdDb = -10;
      const before = runShuffleFading({ seed, nPaths, nSamples, thresholdDb, ampMode, kDb });
      const rays = withK(distribute(scatterRays(nPaths, seed), ampMode, seed), kDb);
      const batch = drawBatch(rays, seed, nSamples);
      const after = batchStats(batch, nSamples);
      near(before.ksEnvelope, after.ks);
      near(before.meanEnvOverRms, after.meanRms);
      near(before.medianPowerDb, after.median);
      near(before.sampleProbBelow, after.cdf(thresholdDb));
      for (const i of [0, 128, 599]) {
        const last = batch.at(i).at(-1)!;
        near(last.x, before.cloudRe[i]);
        near(last.y, before.cloudIm[i]);
      }
    }
  }
});

test('12.2 八路散射由第一个端点累加，单步和取满样本仍为同一批', () => {
  const batch = drawBatch(scatterRays(8, 12), 12, 2000);
  const first = batchStats(batch, 1);
  const second = batchStats(batch, 2);
  assert.equal(first.cloud.length, 1);
  assert.ok(Number.isFinite(first.ks));
  assert.deepEqual(second.cloud.slice(0, 1), first.cloud);
  assert.deepEqual(batchStats(batch, 2000).cloud.slice(0, 2), second.cloud);
  const restored = drawBatch(withK(scatterRays(8,12), 6), 12, 2000);
  assert.deepEqual([batch,restored].map(b => Math.round(batchStats(b,2000).cdf(-10)*2000)), [181,32]);
});

test('12.2 不换样本遮挡或恢复直射，点云和保留的无直射对照逐点配对', () => {
  const paths = scatterRays(8, 12);
  paths[5].amp = 0.13;
  const plain = drawBatch(paths, 12, 80);
  const los = drawBatch(withK(paths, 10), 12, 80);
  los.cloud.forEach((p, i) => {
    const original = withoutDirect(p, los.kDb);
    near(original.x, plain.cloud[i].x);
    near(original.y, plain.cloud[i].y);
  });
  const single = drawBatch(scatterRays(1, 12), 12, 100);
  assert.equal(batchStats(single, 100).cdf(0), 0);
});

test('12.2 单路与单条散射径主导时只能作理论对照，不能写入全书预算', () => {
  const single = scatterRays(1, 12);
  assert.ok(drawBatch(single, 12, 2000).cloud.every(p => p.db === 0));
  assert.ok(scatterBudgetWarning(single));
  assert.ok(scatterBudgetWarning(withK(scatterRays(7, 12), 10)));
  const rays = scatterRays(8, 12);
  assert.equal(scatterBudgetWarning(rays), '');
  assert.equal(scatterBudgetWarning(withK(rays, 10)), '');
  rays[0].amp = 10;
  assert.match(scatterBudgetWarning(rays), /一半/);
});

test('12.2 G2 要求同一散射环境的无直射记录和强直射，单改门限或换种子无效', () => {
  const s = streetPreset('scatter');
  s.rays = scatterRays(8, s.seed);
  const key = compareKey(s);
  assert.equal(readyToWrite({ ...s, thresholdDb: -20 }, key), false);
  assert.equal(readyToWrite({ ...s, rays: withK(s.rays, 5) }, key), false);
  const strong = { ...s, rays: withK(s.rays, 6) };
  assert.equal(readyToWrite(strong, ''), false);
  assert.equal(readyToWrite({ ...strong, seed: s.seed + 1 }, key), false);
  assert.equal(readyToWrite(strong, key), true);
  assert.equal(readyToWrite({ ...strong, rays: strong.rays.slice(0, 7) }, key), false);
});

test('12.2 复平面先合成散射，最后只添一次直达，按总平均功率归一', () => {
  const scatter = scatterRays(8, 12);
  const before = drawBatch(scatter, 12, 1).at(0).at(-1)!;
  const batch = drawBatch(withK(scatter, 0), 12, 1);
  const steps = batch.at(0);
  assert.equal(steps.length, 9);
  assert.equal(steps.filter(s => s.ray.direct).length, 1);
  const last = steps.at(-1)!;
  assert.ok(last.ray.direct);
  near(last.x0, before.x / Math.sqrt(2));
  near(last.y0, before.y / Math.sqrt(2));
  near(last.x - last.x0, 1 / Math.sqrt(2));
  near(last.y, last.y0);
  near(last.x, batch.cloud[0].x);
});
