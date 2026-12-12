// Standard PCB / RF substrate library for Chapter 7 (§9.2)
// Every entry carries typical nominal values and source disclaimer.

export interface SubstrateSpec {
  id: string;
  name: string;
  shortName: string;
  epsR: number;
  epsRTolerance?: number;
  tand: number;
  defaultHMm: number;
  commonHMm: number[];
  sigma: number; // S/m (copper default 5.8e7)
  note: string;
  source: string;
  disclaimer: string;
}

export const SUBSTRATE_DISCLAIMER = '典型标称值，以厂商数据手册为准';
export const COPPER_SIGMA = 5.8e7; // S/m

export const SUBSTRATES: SubstrateSpec[] = [
  {
    id: 'air',
    name: '空气 / 泡沫悬置',
    shortName: '空气/泡沫',
    epsR: 1.05,
    tand: 0.0001,
    defaultHMm: 3.0,
    commonHMm: [1.5, 3.0, 5.0],
    sigma: COPPER_SIGMA,
    note: '悬置贴片；极低损耗、宽带，但体积大且需机械支撑',
    source: '工程教材典型标称值',
    disclaimer: SUBSTRATE_DISCLAIMER,
  },
  {
    id: 'ptfe22',
    name: 'PTFE 玻纤类（低介电）',
    shortName: 'PTFE εr=2.2',
    epsR: 2.2,
    epsRTolerance: 0.02,
    tand: 0.0009,
    defaultHMm: 1.575,
    commonHMm: [0.254, 0.787, 1.575],
    sigma: COPPER_SIGMA,
    note: '低损耗、高效率（约 92%），常用于测试基准与高性能射频板',
    source: '典型 PTFE 射频板标称参数',
    disclaimer: SUBSTRATE_DISCLAIMER,
  },
  {
    id: 'hc338',
    name: '碳氢陶瓷类（中低介电）',
    shortName: '碳氢 εr=3.38',
    epsR: 3.38,
    epsRTolerance: 0.05,
    tand: 0.0027,
    defaultHMm: 0.813,
    commonHMm: [0.508, 0.813, 1.524],
    sigma: COPPER_SIGMA,
    note: '性价比高、易加工，广泛用于 5.8 GHz / 微波商用前端',
    source: '典型碳氢陶瓷高频板标称参数',
    disclaimer: SUBSTRATE_DISCLAIMER,
  },
  {
    id: 'fr4',
    name: 'FR-4（默认标准板）',
    shortName: 'FR-4 εr=4.4',
    epsR: 4.4,
    epsRTolerance: 0.2,
    tand: 0.02,
    defaultHMm: 1.6,
    commonHMm: [0.8, 1.6, 3.2],
    sigma: COPPER_SIGMA,
    note: '便宜、损耗大（效率约 43%）、εr 离散度 ±0.2',
    source: '通用 FR-4 典型标称值',
    disclaimer: SUBSTRATE_DISCLAIMER,
  },
  {
    id: 'ceramic102',
    name: '高介电陶瓷填充板',
    shortName: '高介电 εr=10.2',
    epsR: 10.2,
    epsRTolerance: 0.25,
    tand: 0.0023,
    defaultHMm: 1.27,
    commonHMm: [0.635, 1.27],
    sigma: COPPER_SIGMA,
    note: '小型化贴片；但辐射 Q 显著升高、带宽大幅收窄',
    source: '典型高介电填充 PTFE 标称参数',
    disclaimer: SUBSTRATE_DISCLAIMER,
  },
  {
    id: 'ceramic20',
    name: '微波陶瓷（GNSS）',
    shortName: '陶瓷 εr=20',
    epsR: 20.0,
    epsRTolerance: 0.4,
    tand: 0.001,
    defaultHMm: 4.0,
    commonHMm: [2.0, 4.0],
    sigma: COPPER_SIGMA,
    note: 'GNSS L1 圆极化陶瓷贴片典型基片，体积小、轴比带宽窄',
    source: '典型微波介电陶瓷标称参数',
    disclaimer: SUBSTRATE_DISCLAIMER,
  },
  {
    id: 'aip30',
    name: '毫米波封装基板类（AiP）',
    shortName: '封装板 εr=3.0',
    epsR: 3.0,
    epsRTolerance: 0.05,
    tand: 0.0015,
    defaultHMm: 0.127,
    commonHMm: [0.127, 0.254, 0.5],
    sigma: COPPER_SIGMA,
    note: '28 / 39 / 60 GHz 毫米波封装天线（AiP）典型基板',
    source: '典型毫米波封装基板标称参数',
    disclaimer: SUBSTRATE_DISCLAIMER,
  },
];

export const DEFAULT_SUBSTRATE = SUBSTRATES.find((s) => s.id === 'fr4')!;

export function getSubstrateById(id: string): SubstrateSpec {
  return SUBSTRATES.find((s) => s.id === id) ?? DEFAULT_SUBSTRATE;
}
