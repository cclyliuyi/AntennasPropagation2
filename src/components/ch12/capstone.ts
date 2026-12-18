import { fieldAt, type Street } from '../../chapters/ch12/channel.ts';
import { type E2EConfig, E2E_PRESETS, type E2EResult, shannonCapacityBps } from '../../kernel/channel/e2e.ts';
import { checkModelValidRange, PATHLOSS_MODEL_META } from '../../kernel/channel/pathloss.ts';
import { shadowMarginDb } from '../../kernel/channel/shadow.ts';
import type { Ch12WaterfallSlots } from './Ch12WaterfallDrawer.tsx';

export const signed = (n: number) => (n > 0 ? '+' : '') + n.toFixed(2);

export function streetDesign(street: Street): E2EConfig {
  const edge = street.edgeCoveragePct ?? 90;
  const direct = street.rays.some((r) => r.direct && r.amp !== 0);
  const specular = street.rays.reduce((p, r) => p + (r.direct ? r.amp ** 2 : 0), 0);
  const diffuse = street.rays.reduce((p, r) => p + (r.direct ? 0 : r.amp ** 2), 0);
  return {
    ...E2E_PRESETS[direct ? 'w1_mmwave_los' : 'w1_mmwave_nlos'],
    id: 'street',
    name: '共享街道 · UMi ' + (direct ? '视距' : '非视距'),
    freqGhz: street.freqGhz,
    distM: street.distanceM,
    speedKmh: street.speedKmh,
    bandwidthHz: street.bandwidthMHz * 1e6,
    // A manual margin has no design percentile, so use an equivalent sigma at p=90%.
    edgeCoveragePct: edge,
    shadowSigmaDb: edge > 50 ? street.shadowDb / shadowMarginDb(1, edge / 100) : 0,
    targetRateMbps: 50,
    rxElementGainDbi: 0,
    rxElements: 1,
    ricianKDb: direct ? Math.min(20, 10 * Math.log10(specular / Math.max(diffuse, 1e-12))) : -Infinity,
  };
}

export function scenarioValidity(cfg: E2EConfig) {
  if (cfg.isSatellite || cfg.envMode !== 'empirical') return [];
  return checkModelValidRange(cfg.pathLossModel, { ...cfg, freqHz: cfg.freqGhz * 1e9 }).reasons;
}

// A minimum rate can be more restrictive than the receiver's own SNR threshold.
export function rateRequirement(cfg: E2EConfig) {
  const u = (Math.LN2 * cfg.targetRateMbps * 1e6) / cfg.bandwidthHz;
  const rateSnrDb = cfg.shannonGapDb + (10 / Math.LN10) * (u > 40 ? u : Math.log(Math.expm1(u)));
  return Math.max(cfg.targetSnrDb, rateSnrDb);
}

export function budgetVerdict({ config, snrEdgeDb, rateEdgeBps }: E2EResult) {
  const reception = snrEdgeDb >= config.targetSnrDb;
  const rate = rateEdgeBps >= config.targetRateMbps * 1e6;
  if (reception) return rate ? '接收门限与目标速率均达标' : '达到接收门限，未达到目标速率';
  return rate ? '速率上限够用，未达到接收门限' : '接收门限与目标速率均未达标';
}

// Equal transmit power per Hz, matched receive bins. Use the shadowed local mean,
// then the measured H once, never the small-scale design margin a second time.
export function probeStreet(street: Street, result: E2EResult) {
  const cfg = result.config;
  const delays = street.rays.map((r) => r.delayNs);
  const cycles = (Math.max(...delays) - Math.min(...delays)) * cfg.bandwidthHz * 1e-9;
  const bins = Math.max(128, Math.min(4096, Math.ceil(cycles * 16)));
  const lo = -cfg.bandwidthHz * 0.5e-6;
  const step = (-2 * lo) / bins;
  const localSnrDb = result.snrMedianDb - result.shadowMarginDb;
  let rateBps = 0;
  const powers = Array.from({ length: bins }, (_, i) => {
    const { power } = fieldAt(street, street.xM, lo + step * (i + 0.5));
    rateBps += shannonCapacityBps(cfg.bandwidthHz / bins, localSnrDb + 10 * Math.log10(power), cfg.shannonGapDb);
    return power;
  });
  const probeDb = 10 * Math.log10(fieldAt(street).power);
  return { rateBps, powers, probeDb, localSnrDb, undersampled: bins < 8 * cycles };
}

export function planLabel(c: E2EConfig) {
  const route = c.isSatellite ? '星地' : c.envMode === 'knife_edge' ? '单刀刃绕射'
    : c.envMode === 'tworay' ? '双径' : PATHLOSS_MODEL_META[c.pathLossModel].shortLabel;
  const distance = c.isSatellite ? '轨高 ' + c.orbitAltKm + ' km，仰角 ' + c.elevDeg + '°' : c.distM + ' m';
  return [
    (c.id === 'street' ? '街道 ' : '') + route, c.freqGhz + ' GHz', distance, c.bandwidthHz / 1e6 + ' MHz',
    '发射 ' + c.txPowerDbm + ' dBm', c.txElements + ' 发 / ' + c.rxElements + ' 收',
    '目标 ' + c.targetRateMbps + ' Mbit/s',
  ].join(' · ');
}

export function linkSlots(result: E2EResult, origin: 'S8' | '默认算例' = 'S8'): Ch12WaterfallSlots {
  const c = result.config;
  const loss = (slot: 'ground' | 'atmo') =>
    -result.stages.filter((s) => s.waterfallSlot === slot).reduce((sum, s) => sum + s.deltaDb, 0);
  return {
    snapshot: {
      origin,
      plan: planLabel(c),
      requiredDb: rateRequirement(c),
      inRange: scenarioValidity(c).length === 0,
    },
    txEirpDbm: result.eirpDbm,
    fsplDb: result.fsplDb,
    rxGainDb: result.rxAntGainDbi - c.rxFeederLossDb,
    noiseDbm: result.noiseDbm,
    groundSlot: {
      lossDb: loss('ground'),
      label: c.isSatellite
        ? '建筑穿透'
        : c.envMode === 'knife_edge'
          ? '绕射及遮挡'
          : PATHLOSS_MODEL_META[c.pathLossModel].shortLabel + ' 超额及遮挡',
      source: origin + ' · 地面与遮挡',
      lit: true,
    },
    atmoSlot: {
      lossDb: loss('atmo'),
      label: c.includeFaraday ? '气体、雨衰与极化失配（含法拉第旋转）' : '气体、雨衰与极化失配',
      source: origin + ' · ' + c.freqGhz + ' GHz',
      lit: true,
    },
    fadingShadow: {
      lossDb: result.shadowMarginDb,
      label: '阴影余量（边缘覆盖 ' + c.edgeCoveragePct + '%）',
      source: 'S8 · 阴影模型',
      lit: result.shadowMarginDb > 0,
    },
    fadingSmall: {
      lossDb: result.smallFadeMarginDb,
      label: '多径余量（' + c.fadeOutagePct + '% 中断，L=' + c.diversityL + '）',
      source: 'S8 · 衰落模型',
      lit: c.includeSmallFadeMargin,
    },
  };
}

export function snapshotNote(s: Ch12WaterfallSlots) {
  const { origin, plan, requiredDb, inRange } = s.snapshot;
  const edits = [s.fadingShadow, s.fadingSmall]
    .map((m, i) => m.lit && m.from ? (i ? '多径' : '阴影') + '余量来自' + m.from : '')
    .filter(Boolean);
  const base = (origin === 'S8' ? 'S8 同步时的方案' : '默认算例') + '　' + plan + '。';
  const condition = inRange
    ? '接收与速率两项门限取较高值 ' + requiredDb.toFixed(2) + ' dB。'
    : '传播模型越界，不能据此验收。';
  return base + condition + (edits.length ? edits.join('，') + '，请核对是否适用于这条链路。' : '');
}

export function waterfallValues(s: Ch12WaterfallSlots) {
  const contribution = (item?: { lit: boolean; lossDb: number }) => (item?.lit ? item.lossDb : 0);
  const ground = contribution(s.groundSlot);
  const atmo = contribution(s.atmoSlot) + contribution(s.ionoSlot);
  const fading = contribution(s.fadingShadow) + contribution(s.fadingSmall);
  const prFinal = s.txEirpDbm - s.fsplDb - ground - atmo + s.rxGainDb - fading;
  return { ground, atmo, fading, prFinal, snrFinal: prFinal - s.noiseDbm };
}
