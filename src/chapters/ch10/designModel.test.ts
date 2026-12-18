import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import {
  adoptLink,
  decodeBook,
  defaults,
  downlink,
  gasLoss,
  groundBudget,
  longestReception,
  passInputs,
  updateLink,
} from './designModel';
import {
  availabilityFromMargin,
  marginAtExceedance,
  simulateLinkTimeline,
  specificRain,
  specificGas,
  slantRainAttenuation,
} from '../../kernel/propAtmo';

function close(a: number, b: number, epsilon = 1e-6) {
  assert.ok(Math.abs(a - b) < epsilon, a + ' ≠ ' + b);
}

test('10.2–10.7 each route holds draft, saved and previous versions separately', () => {
  const first = adoptLink(decodeBook(), 'W2');
  const second = adoptLink(updateLink(first, 'W2', { fGhz: 22.2, rhoGm3: 12 }), 'W2');
  const book = updateLink(second, 'W2', { dishM: 1.4, latDeg: -27, r001: 75 });
  const loaded = decodeBook(JSON.stringify(book));
  assert.deepEqual(loaded, book);
  assert.equal(loaded.draft.W2.r001, 75);
  assert.equal(loaded.saved.W2?.rhoGm3, 12);
  assert.equal(loaded.previous.W2?.fGhz, 20);
  assert.deepEqual(loaded.draft.W1, defaults.W1);
  assert.deepEqual(loaded.draft.W3, defaults.W3);
  const leo = updateLink(loaded, 'W1', { rhoGm3: 17 });
  assert.equal(leo.active, 'W1');
  assert.equal(leo.draft.W1.gasMode, 'p676');
  const ground = updateLink(leo, 'W3', { pathKm: 5 });
  assert.equal(ground.active, 'W3');
  assert.equal(ground.sat, 'W1');
  assert.equal(updateLink(loaded, 'W2', { tClearK: NaN }), loaded);
  assert.equal(updateLink(loaded, 'W1', { r001: 100000 }), loaded);
  loaded.draft.W1.tClearK = -50;
  const repaired = decodeBook(JSON.stringify(loaded));
  assert.deepEqual(repaired.draft.W1, defaults.W1);
  assert.deepEqual(repaired.saved.W2, second.saved.W2);
  assert.deepEqual(decodeBook('bad'), decodeBook());
});

test('10.2–10.3 分开检查晴空气体、均匀强雨和等效雨程', () => {
  const gas = (f: number, rho: number) => specificGas(f, 1013.25, 288.15, rho).total;
  close(gas(60, 7.5), 14.66, .005);
  close(.02 * gas(60, 7.5), .29, .005);
  close(5 * gas(60, 7.5), 73.29, .005);
  assert.ok(gas(60, 0) > 14 && gas(22.235, 0) < .1 * gas(22.235, 7.5));
  const rain = slantRainAttenuation({...defaults.W1, elDeg: 40, pList: [.01]});
  close(rain.Ls, 7.56, .005);
  close(rain.LE, 4.33, .005);
  close(rain.naiveDb, 16.56, .005);
  close(rain.A001, 9.49, .005);
  const vertical = slantRainAttenuation({...defaults.W1, elDeg: 40, pol: 'V', pList: [.01]});
  close(vertical.A001, 9.17, .005);
});

test('10.4 a 3 dB rain loss closes a clear-sky 2.89 dB margin, doubling dish adds 6.02 dB', () => {
  const d = defaults.W2;
  close(downlink(d).marginDb, 2.8942, 1e-4);
  const rain = downlink(d, 'fixed');
  close(rain.marginDb, -3.4162, 1e-4);
  close(rain.gtDegDb, 3.31045, 1e-5);
  assert.ok(downlink({ ...d, dishM: 1.3 }, 'fixed').marginDb < 0);
  close(downlink({ ...d, dishM: 1.35 }, 'fixed').marginDb, .11, .005);
  close(downlink({ ...d, dishM: 1.35, bwMhz: 480 }, 'fixed').marginDb, -2.90, .005);
  close(downlink({ ...d, dishM: 1.8 }, 'fixed').marginDb - rain.marginDb, 20 * Math.log10(2));
  close(downlink(d, 'p618').rainDb, marginAtExceedance(d, 0.01).apDb);
  assert.ok(gasLoss({ ...d, rhoGm3: 15 }) > gasLoss(d));
});

test('10.5 equal-elevation times mirror distance but reverse Doppler, exactly integrate threshold duration', () => {
  const d = { ...defaults.W1, rainMode: 'fixed' as const };
  const run = (minElDeg: number, power = d.eirpDbw) =>
    simulateLinkTimeline(
      {
        hKm: d.hKm,
        maxElDeg: d.maxElDeg,
        minElDeg,
        dtS: 0.5,
      },
      passInputs({ ...d, eirpDbw: power }),
    );
  const event = run(25);
  const rising = event.frames.find((p) => p.inService)!;
  const setting = event.frames.filter((p) => p.inService).at(-1)!;
  close(rising.rangeKm, setting.rangeKm);
  close(rising.elDeg, 25);
  close(rising.dopplerKhz, -setting.dopplerKhz);
  assert.ok(rising.dopplerKhz > 0);
  close(rising.marginDb, downlink(d).marginDb);
  close(event.serviceSummary.negativeMarginS, 22.93, 0.01);
  close(run(25, 0).serviceSummary.negativeMarginS, event.pass.visibleDurationS);
  assert.ok(run(27.5).serviceSummary.negativeMarginS > 0);
  assert.equal(run(27.6).serviceSummary.negativeMarginS, 0);
  close(run(27.6).pass.visibleDurationS, 246.26, 0.01);
});

test('10.5 同一晴空过顶算例提高工作仰角会缩短时间，四分钟业务需要较低门限角', () => {
  const d = defaults.W1;
  for (const [minElDeg, window, margin] of [[25, 269, 5.24], [35, 193, 8.90]]) {
    const {frames, serviceSummary} = simulateLinkTimeline(
      { hKm: d.hKm, maxElDeg: d.maxElDeg, minElDeg, dtS: .5 }, passInputs(d));
    close(serviceSummary.visibleDurationS, window, .5);
    close(longestReception(frames), window, .5);
    close(serviceSummary.minMarginDb, margin, .005);
  }
});

test('10.5 两次过零之间有中断，最长连续时段不能把两段相加', () => {
  const frames = [1, 1, -1, 3, 3, 3].map((marginDb, i) => ({ tS: i * 10, inService: i < 5, marginDb }));
  close(longestReception(frames), 17.5);
  close(longestReception([]), 0);
});

test('10.7 20 GHz 设备上限仍不能满足 99.99% 的降雨余量要求', () => {
  const d = defaults.W2;
  assert.equal(d.targetAvailPct, 99.99);
  const target = marginAtExceedance(d, 100 - d.targetAvailPct).totalMarginDb;
  const margin = (dishM: number) => downlink({...d, dishM}, 'none').marginDb;
  close(target, 31.06, .005);
  close(margin(1.35), 6.42, .005);
  close(margin(6), 19.37, .005);
  close(target - margin(6), 11.69, .005);
});

test('10.5 pass and static budget use identical S2 atmosphere, S3 rain and S6 temperatures', () => {
  const d = {
    ...defaults.W1,
    gasMode: 'p676' as const,
    rainMode: 'p618' as const,
    fGhz: 18,
    hsKm: 2.3,
    rhoGm3: 12,
    r001: 70,
    latDeg: -19,
    h0Km: 4.2,
    pol: 'H' as const,
    targetAvailPct: 99.99,
    tClearK: 145,
    tMediumK: 255,
  };
  const f = simulateLinkTimeline({ hKm: d.hKm, maxElDeg: 90, minElDeg: d.elDeg }, passInputs(d)).frames.find(
    (s) => s.inService,
  )!;
  const fixed = downlink(d);
  close(f.gasDb, fixed.gasDb);
  close(f.rainDb, fixed.rainDb);
  close(f.marginDb, fixed.marginDb);
});

test('10.6 G3 needs more than 6.7 dB and 6.8 dB suffices', () => {
  const ku = { ...defaults.W1, elDeg: 40 };
  close(marginAtExceedance(ku, 0.1).totalMarginDb, 6.71016, 0.00001);
  const strict = marginAtExceedance(ku, .01).totalMarginDb;
  close(strict - 7.5, 6.81, .005);
  close(strict - marginAtExceedance(ku, .1).totalMarginDb, 7.60, .005);
  assert.ok(availabilityFromMargin(ku, 6.7).availabilityPct < 99.9);
  assert.ok(availabilityFromMargin(ku, 6.8).availabilityPct > 99.9);
});

test('10.7 W3 uses horizontal specific attenuation and ignores satellite geometry', () => {
  const d = defaults.W3;
  const g = groundBudget(d);
  close(g.rainDb, specificRain(80, 50, 'H', 0) * 3);
  close(g.rainDb, 56.79, 0.01);
  close(g.fsplDb, groundBudget({ ...d, fGhz: 6, pathKm: 40 }).fsplDb);
  close(g.maximumHopKm * g.gamma, d.proposedMarginDb);
  close(g.rainDb, groundBudget({ ...d, elDeg: 12, h0Km: 1 }).rainDb);
  close(groundBudget({ ...d, pathKm: 6 }).rainDb, 2 * g.rainDb);
});
