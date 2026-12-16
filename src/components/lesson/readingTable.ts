import { readStudy, studies } from './discovery/registry.ts';
import { dipoleReading } from '../../kernel/dipolePlate.ts';
import { apertureAngle, firstPair, pairReading } from './aperture.ts';
import { arrayChain, lookFromPhase } from './arrayExperiment.ts';
import { fractionLabel, probeReading } from './distance.ts';
import { gratingReading, signedAngle, spacingLabel } from './grating.ts';
import { sidePhasors } from './phasorSum.ts';
import { accelerationProjection, mirrorPhasors } from './radiation.ts';
import type { Reading } from './record.ts';
import { firstScan, sampleLabel, sampleScan } from './sampling.ts';

type Row = [label: string, value: string];
type ReadingData = { inputs: Row[]; readings: Row[]; key: string };

function percent(x: number) { return (100 * x).toFixed(1) + '%'; }

// Only the physical inputs belong in the "changed conditions" line.
// Playback, display scales and showing a curve never change the model.
function measures(id: string, { position: x, observation: obs }: Reading): ReadingData {
  const study = readStudy(id,x,obs);
  if (study) return study;
  switch (id) {
    case '1.2': {
      const { normal, total } = dipoleReading(x);
      return {
        inputs: [['两臂张角', x + '°']],
        readings: [['法向强度', percent(normal)], ['总辐射功率', percent(total)]],
        key: '固定馈点电流，以振子拉直时的各自读数为 100%。',
      };
    }
    case '1.3': {
      const { u, v } = accelerationProjection(x);
      return {
        inputs: [['观测角', x + '°']],
        readings: [['沿视线分量', percent(Math.abs(v))], ['横向分量', percent(u)], ['辐射强度', percent(u * u)]],
        key: '加速度分量与加速度峰值相比。辐射强度以侧向最大值为 100%。',
      };
    }
    case '1.4': {
      const boundary = obs?.kind === 'reflection' ? (obs.removed ? 'open' : obs.plate) : 'metal';
      const plate = { metal: '金属板', open: '无板', inPhase: '同相反射面' }[boundary];
      const field = (magnetic: boolean) => Math.hypot(...mirrorPhasors(x, magnetic, boundary)[2]).toFixed(3);
      return {
        inputs: [['反射边界', plate], ['探针距离', x + ' λ']],
        readings: [['电场幅度比', field(false)], ['磁场幅度比', field(true)]],
        key: '距离从原板面量起。电场和磁场的稳态幅度分别以入射波为 1。',
      };
    }
    case '1.5': {
      const { terms, amplitude } = probeReading(x);
      return {
        inputs: [['探针距离', x + ' λ']],
        readings: [...terms.map((t): Row => [t.name, fractionLabel(t.fraction)]), ['合成场幅', percent(amplitude)]],
        key: '各行均以该量在 0.10 λ 处的幅度为 100%。合成场已计入相位。',
      };
    }
    case '2.2': {
      const { kr, amplitude, phase, versusCrossing } = sidePhasors(x);
      return {
        inputs: [['探针距离', Number(x.toFixed(5)) + ' λ']],
        readings: [['kr', kr.toFixed(3)], ['合成长度', amplitude.toFixed(3)], ['落后角度', Math.abs(phase).toFixed(1) + '°'], ['实际场幅', percent(versusCrossing)]],
        key: '合成长度和相位取当地辐射项为参照。实际场幅以三项等长处为 100%。',
      };
    }
    case '5.3': {
      const n = obs?.kind === 'array' ? obs.count : 8;
      const { length, normalized } = arrayChain(x, n);
      return {
        inputs: [['接入阵元数', n + ' 副'], ['相邻相位差', x + '°']],
        readings: [['观察角', lookFromPhase(x).toFixed(2) + '°'], ['相对单副', length.toFixed(3) + ' 倍'], ['归一化场幅', normalized.toFixed(3)]],
        key: '间距固定为 λ/2。末行用合成场幅除以当前接入的阵元数。',
      };
    }
    case '5.6': {
      const d = obs?.kind === 'grating' ? obs.spacing : .5;
      const { copies, limit, left } = gratingReading(x, d);
      return {
        inputs: [['指向角', signedAngle(x)], ['阵元间距', spacingLabel(d)]],
        readings: [['左侧峰位 u', left.toFixed(4)], ['触边间距', spacingLabel(limit)],
          ['其他等高峰', copies.map(p => signedAngle(p.angle)).join('、') || '无']],
        key: '12 元等幅理想线阵，可见区含 −90° 与 +90°。',
      };
    }
    case '6.2': {
      const state = obs?.kind === 'aperture' ? obs : firstPair;
      const { all, pairAmplitude } = pairReading(x, state);
      return {
        inputs: [['两端路差', x + ' λ'], ['口径照明', state.cosine ? '余弦' : '均匀'], ['左侧标记', percent(state.pair)]],
        readings: [['观察角', signedAngle(apertureAngle(x))], ['两处合成', pairAmplitude.toFixed(3)], ['全口径场幅', all.toFixed(3)]],
        key: '标记位置从左缘量起。两处合成以中心一条为 1，全口径以该照明正前方为 1。',
      };
    }
    case '8.4': {
      const { time, extra } = obs?.kind === 'sampling' ? obs : firstScan;
      const { count, added, sameCycle, sameNow, repeat } = sampleScan(x, time, extra);
      return {
        inputs: [['来向', '±' + x + '°'], ['补测位置', extra === null ? '未补测' : extra + ' λ' + (repeat ? '（复测）' : '')],
          ['定格时刻', time.toFixed(3) + ' T']],
        readings: [['补测 A', added ? sampleLabel(added.a, 4) : '—'], ['补测 B', added ? sampleLabel(added.b, 4) : '—'],
          ['此刻相同', sameNow + ' / ' + count], ['整周期相同', sameCycle + ' / ' + count]],
        key: '前五点间距为 λ。A、B 为瞬时电场与峰值之比，重合的位置只计一次。',
      };
    }
    default: throw new Error('无此节对照图解 ' + id);
  }
}

export function compareReadings(id: string, ref: Reading, current: Reading) {
  const before = measures(id, ref);
  const after = measures(id, current);
  const rows = (a: Row[], b: Row[]) => a.map(([label, value], i) => ({
    label, before: value, after: b[i][1], changed: value !== b[i][1],
  }));
  const conditions = rows(before.inputs, after.inputs);
  const axes = studies.get(id)?.axes;
  const changed = conditions.filter((row,i) => row.changed && !axes?.[i]?.displayOnly).map(row => row.label);
  const views = conditions.filter((row,i) => row.changed && axes?.[i]?.displayOnly).map(row => row.label);
  const result = rows(before.readings, after.readings);
  return { conditions, result, changed, views, key: before.key };
}
