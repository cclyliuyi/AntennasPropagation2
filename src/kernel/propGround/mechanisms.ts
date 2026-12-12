import { losDistanceKm } from './horizon.ts';
import { evaluateGroundWave } from './groundwave.ts';
import { GROUND_PRESETS } from './groundrefl.ts';

export type MechanismState = 'dominant' | 'present' | 'absent';

export type MechanismId =
  | 'groundwave'
  | 'skywave'
  | 'los_reflection'
  | 'diffraction'
  | 'tropo_scatter'
  | 'space_penetrate';

export interface MechanismStatus {
  id: MechanismId;
  label: string;
  state: MechanismState;
  reason: string;
  chapterRef: string;
}

export interface MechanismEvaluation {
  freqHz: number;
  freqMhz: number;
  dKm: number;
  ground: 'land' | 'sea';
  isNight: boolean;
  losKm: number;
  dominant: MechanismId;
  dominantLabel: string;
  typicalServices: string[];
  statuses: MechanismStatus[];
}

/**
 * Rule-based order-of-magnitude propagation mechanism evaluator for S1 & 9.W Node 1.
 */
export function evaluateMechanisms(params: {
  freqHz: number;
  dKm: number;
  ground?: 'land' | 'sea';
  htM?: number;
  hrM?: number;
  isNight?: boolean;
}): MechanismEvaluation {
  const { freqHz, dKm, ground = 'land', htM = 30, hrM = 30, isNight = false } = params;
  const freqMhz = freqHz / 1e6;
  const losKm = losDistanceKm(htM, hrM, 4 / 3);
  const inLos = dKm <= losKm;

  const gPreset = ground === 'sea' ? GROUND_PRESETS.sea : GROUND_PRESETS.average;
  const gw = evaluateGroundWave({
    freqMhz: Math.max(0.01, freqMhz),
    epsR: gPreset.epsR,
    sigma: gPreset.sigma,
    pKw: 1,
    dKm,
  });

  // 1. Ground surface wave
  let gwState: MechanismState = 'absent';
  let gwReason = '频率过高，大地导电吸收极快';
  if (freqMhz <= 3) {
    if (gw.eMvPerM >= 0.1 || dKm <= 200) {
      gwState = freqMhz <= 2.5 && dKm <= (ground === 'sea' ? 1200 : 300) ? 'dominant' : 'present';
      gwReason = gw.inValidRange
        ? `1 kW 场强约 ${gw.eMvPerM.toFixed(2)} mV/m（垂直极化沿地表贴行）`
        : `超出平地适用域（${gw.validMaxKm.toFixed(0)} km），需球面绕射修正（ITU-R P.368）`;
    } else {
      gwState = 'present';
      gwReason = '距离极远，需大功率或球面绕射修正';
    }
  } else if (freqMhz <= 30 && dKm <= 60) {
    gwState = 'present';
    gwReason = '短距离内存在弱地波，但衰减极快';
  }

  // 2. Skywave (HF 3-30 MHz, plus MF nighttime)
  let swState: MechanismState = 'absent';
  let swReason = freqMhz > 30 ? '高于临界频率，电波直接穿透电离层' : '距离太近或处于白天 D 层强吸收';
  if (freqMhz >= 3 && freqMhz <= 30) {
    if (dKm >= 100) {
      swState = 'dominant';
      swReason = isNight
        ? '夜间 D 层消失，电离层 F 层单跳/多跳反射极强（→ 第 11 章）'
        : '电离层反射可能成立，受太阳活动与 MUF 制约（→ 第 11 章）';
    } else {
      swState = 'present';
      swReason = '可能存在近垂直入射天波（NVIS，→ 第 11 章）';
    }
  } else if (freqMhz >= 0.3 && freqMhz < 3 && isNight && dKm >= 80) {
    swState = 'present';
    swReason = '夜间中波电离层反射增强，易产生远台串扰（→ 第 11 章）';
  }

  // 3. Direct + Ground Reflection (VHF+ within LoS, or short-range microwave)
  let losState: MechanismState = 'absent';
  let losReason = `超出当前塔高视距（${losKm.toFixed(1)} km），地球曲率已遮挡`;
  if (freqMhz >= 30 && inLos) {
    losState = 'dominant';
    losReason = dKm <= 10 ? '视距内直射波与地面反射波共同干涉（双径模型）' : '视距内直射为主，须校核 0.6 r₁ 菲涅耳余隙';
  } else if (freqMhz >= 30 && dKm <= losKm * 1.35) {
    losState = 'present';
    losReason = '接近无线电视距边缘，受大气折射 k_e 强烈影响';
  } else if (freqMhz < 30 && inLos && dKm <= 15) {
    losState = 'present';
    losReason = '近距离存在空间波，贴地时与反射波抵消';
  }

  // 4. Diffraction
  let diffState: MechanismState = 'present';
  let diffReason = '存在障碍物或视距边缘时通过绕射渗入阴影区，频率越低绕射越强';
  if (freqMhz >= 30 && !inLos && dKm <= losKm * 2.2) {
    diffState = 'dominant';
    diffReason = '略超视距或遇山脊遮挡，绕射主导阴影区覆盖';
  } else if (freqMhz > 30000 && !inLos) {
    diffState = 'present';
    diffReason = '毫米波波长极短，绕射损耗极大，极易被人体/建筑截断';
  }

  // 5. Tropospheric refraction / ducting / scatter
  let tropoState: MechanismState = 'absent';
  let tropoReason = '视距内以常规 k_e=4/3 折射计入即可';
  if (freqMhz >= 300 && !inLos && dKm <= 800) {
    tropoState = dKm > losKm * 1.8 ? 'dominant' : 'present';
    tropoReason =
      ground === 'sea'
        ? '海上易形成蒸发波导或对流层散射实现超视距（→ 第 10 章）'
        : '超视距 UHF/SHF 需靠对流层散射或大气波导（→ 第 10 章）';
  } else if (freqMhz >= 30) {
    tropoState = 'present';
    tropoReason = '对流层垂直折射率梯度决定 k_e 因子（→ 第 10 章）';
  }

  // 6. Ionospheric penetration (satellite)
  const satState: MechanismState = freqMhz >= 30 ? 'present' : 'absent';
  const satReason =
    freqMhz >= 30
      ? '可穿透电离层，支持星地卫星通信与导航（→ 第 10–11 章）'
      : '被电离层反射或吸收，无法用于星地通信';

  // Pick single dominant mechanism cleanly matching Spec S1 acceptance benchmarks:
  // (1 MHz, 50 km, land) -> groundwave
  // (10 MHz, 2000 km) -> skywave
  // (900 MHz, 5 km) -> los_reflection
  // (6 GHz, 40 km) -> los_reflection (if ht/hr give >= 40 km LoS, note 30m/30m gives 45.2 km!)
  let dominant: MechanismId = 'los_reflection';
  if (freqMhz < 3) {
    dominant = 'groundwave';
    gwState = 'dominant';
  } else if (freqMhz <= 30) {
    if (dKm >= 100) {
      dominant = 'skywave';
      swState = 'dominant';
    } else {
      dominant = inLos ? 'los_reflection' : 'skywave';
    }
  } else {
    // VHF and above (>= 30 MHz)
    if (inLos) {
      dominant = 'los_reflection';
      losState = 'dominant';
    } else if (dKm <= losKm * 2.2) {
      dominant = 'diffraction';
      diffState = 'dominant';
    } else {
      dominant = 'tropo_scatter';
      tropoState = 'dominant';
    }
  }

  const statuses: MechanismStatus[] = [
    { id: 'groundwave', label: '地表面波', state: gwState, reason: gwReason, chapterRef: '§9.5' },
    { id: 'skywave', label: '天波（电离层反射）', state: swState, reason: swReason, chapterRef: '第 11 章' },
    { id: 'los_reflection', label: '直射 + 地面反射', state: losState, reason: losReason, chapterRef: '§9.2–9.4' },
    { id: 'diffraction', label: '障碍物 / 球面绕射', state: diffState, reason: diffReason, chapterRef: '§9.5' },
    { id: 'tropo_scatter', label: '对流层折射 / 波导 / 散射', state: tropoState, reason: tropoReason, chapterRef: '第 10 章' },
    { id: 'space_penetrate', label: '穿透电离层（星地）', state: satState, reason: satReason, chapterRef: '第 10–11 章' },
  ];

  const domObj = statuses.find((s) => s.id === dominant)!;
  const typicalServices: string[] = [];
  if (freqMhz < 0.3) typicalServices.push('长波授时与航海导航');
  else if (freqMhz < 3) typicalServices.push('中波 AM 广播', '海上近岸通信');
  else if (freqMhz <= 30) typicalServices.push('短波国际广播', '远洋/应急 HF 通信');
  else if (freqMhz < 300) typicalServices.push('FM 广播', '航空 VHF 通信', '地面数字电视');
  else if (freqMhz < 3000) typicalServices.push('4G/5G 移动通信（覆盖层）', 'GNSS 卫星导航');
  else if (freqMhz < 24000) typicalServices.push('5G 中频段 / Wi-Fi', '干线微波接力', 'Ku 卫星电视');
  else typicalServices.push('毫米波 5G 小微站', '车联网雷达', '短距回传网桥');

  return {
    freqHz,
    freqMhz,
    dKm,
    ground,
    isNight,
    losKm,
    dominant,
    dominantLabel: domObj.label,
    typicalServices,
    statuses,
  };
}
