import { ch01ScaleFromLogFreq, formatMetricLength, ch05ArrayMetrics, ch07MicrostripMetrics, ch08XlMimoMetrics, ch10AtmoMetrics, ch11IonoMetrics, type HeroStageId } from '../../utils/heroStagePhysics.ts';

export type AnnotationAccent = 'pine' | 'copper' | 'ink';

export interface Hero3DAnnotation {
  id: string;
  label: string;
  sub?: string;
  pos: [number, number, number];
  accent?: AnnotationAccent;
}

/**
 * Pure 3D scene callout registry for all 12 textbook chapters (+ cover).
 * Coordinates live in Three.js world space (+Y up) and track dynamic scene
 * geometry so every physical antenna component, wave zone, and radiation lobe
 * is unmistakably labeled without cluttering the viewport.
 */
export function getHeroStageAnnotations(
  stageId: HeroStageId,
  param: number,
  mode: number,
): Hero3DAnnotation[] {
  switch (stageId) {
    case 'ch01': {
      const m = ch01ScaleFromLogFreq(param);
      const names = { vlf: '甚低频发射塔', tower: '广播铁塔', whip: '车载鞭状天线',
        handset: '手持电台', pcb: '手机内置天线', mmwave: '毫米波阵列' };
      return [
        { id: 'ant', label: names[m.archetype], sub: '频段示例 · ' + m.band.split(' · ')[0], pos: [-1.67, 1.007, 0], accent: 'copper' },
        { id: 'ref', label: m.refName.split(' (')[0], sub: (m.refMeters === .025 ? '直径 ' : '参照高度 ') + formatMetricLength(m.refMeters), pos: [1.302, .49, 0], accent: 'ink' },
        { id: 'caliper', label: '四分之一波长', sub: 'λ₀ / 4 = ' + formatMetricLength(m.quarterLambda), pos: [2.734, -.522, 0], accent: 'copper' },
      ];
    }

    case 'ch02':
      return [
        { id: 'dipole', label: '电偶极子', sub: '铜振臂与中心馈点', pos: [-.96, .95, 0], accent: 'copper' },
        { id: 'kr1', label: '参考球面 kr = 1', sub: '半径 λ / 2π', pos: [-.066, 1.672, 0], accent: 'copper' },
        { id: 'probe', label: '移动探针', sub: '导轨采用非线性刻度', pos: [-.96 + 1.49 * Math.sqrt(param), .48, 0], accent: 'pine' },
        { id: 'meter', label: '功率比示值', sub: '比较 |Q| 与 P', pos: [-2.83, -.94, .8], accent: 'ink' },
      ];

    case 'ch03':
      return [
        { id: 'horn', label: '双极化喇叭', sub: '两个正交馈电分量', pos: [-1.73, 1.05, .595], accent: 'ink' },
        { id: 'pattern', label: '辐射方向图', sub: ['宽波束', '定向波束', '窄波束'][mode], pos: [-.31, .92, 0], accent: 'pine' },
        { id: 'locus', label: '电场端点轨迹', sub: param === 0 ? '直线 · 等相位' : param === 90 ? '圆 · 相差 90°' : '椭圆 · 相差 ' + param.toFixed(0) + '°', pos: [2.37, 1.12, 0], accent: 'copper' },
        { id: 'dial', label: '观测截面', sub: '垂直于传播方向', pos: [2.4, -.24, .98], accent: 'ink' },
      ];

    case 'ch04': {
      if (mode >= 3) return [
        { id: 'whip', label: '竖直金属杆', sub: '外露 ' + Math.round(param * 1000) / 10 + ' cm', pos: [0, .05 + param, 0], accent: 'copper' },
        { id: 'roof', label: '金属车顶', sub: '馈线的另一端接在哪里？', pos: [-1, .04, .46], accent: 'ink' },
        { id: 'incoming', label: '固定电台', sub: '竖直极化来波', pos: [2.22, .48, 0], accent: 'pine' },
      ];
      if (mode === 1) return [
        { id: 'ref', label: '反射器', sub: '位于馈电单元后方', pos: [-1.98, 1.17, .13], accent: 'ink' },
        { id: 'driven', label: '有源振子', sub: '同轴馈电', pos: [-1.32, .56, .13], accent: 'copper' },
        { id: 'dir', label: '三根引向器', sub: '改变单元间距 d', pos: [.82, -.21, .13], accent: 'ink' },
        { id: 'lobe', label: '端射主瓣', sub: '指向引向器一侧', pos: [2.81, .63, 0], accent: 'pine' },
      ];
      if (mode === 2) return [
        { id: 'gnd', label: '金属反射板', sub: '馈电端', pos: [-1.7, 1.08, .29], accent: 'ink' },
        { id: 'coil', label: '螺旋铜导线', sub: '周长约为一个波长', pos: [-.96, .33, -.28], accent: 'copper' },
        { id: 'lobe', label: '轴向主瓣', sub: '观察匝数对波束的影响', pos: [2.81, .63, 0], accent: 'pine' },
      ];
      return [
        { id: 'balun', label: '中心馈点', sub: '连接同轴馈线', pos: [-.27, .39, .09], accent: 'ink' },
        { id: 'arm', label: '对称振子臂', sub: '总长 ' + param.toFixed(2) + ' λ', pos: [0, 1.45, 0], accent: 'ink' },
        { id: 'current', label: '驻波电流分布', sub: '两端电流为零', pos: [.61, .04, .08], accent: 'copper' },
        { id: 'lobe', label: '辐射方向图', sub: '观察轴向零点', pos: [2.4, .38, 1.05], accent: 'pine' },
      ];
    }

    case 'ch05': {
      const angle = param * Math.PI / 180;
      const { dLambda, hasGrating, betaDeg } = ch05ArrayMetrics(param, mode);
      const list: Hero3DAnnotation[] = [
        { id: 'array', label: '8 × 8 贴片阵列', sub: '沿行方向移相', pos: [-1.304, -.455, 1.309], accent: 'ink' },
        { id: 'main', label: '主瓣 ' + param.toFixed(0) + '°', sub: '相对于阵面法线', pos: [3.39 * Math.sin(angle), -.425 + 3.39 * Math.cos(angle), 0], accent: 'pine' },
        { id: 'wave', label: '等相位波前', sub: '相邻列相差 ' + betaDeg.toFixed(0) + '°', pos: [1.67 * Math.sin(angle), -.425 + 1.67 * Math.cos(angle), 0], accent: 'pine' },
      ];
      if (hasGrating) {
        const sin = Math.sin(angle) - (param >= 0 ? 1 : -1) / dLambda;
        const a = Math.asin(Math.max(-1, Math.min(1, sin)));
        list.push({ id: 'grating', label: '栅瓣 ' + Math.round(a * 180 / Math.PI) + '°', sub: '另一个同相叠加方向',
          pos: [3.09 * Math.sin(a), -.425 + 3.09 * Math.cos(a), 0], accent: 'copper' });
      }
      return list;
    }

    case 'ch06':
      return [
        { id: 'dish', label: '抛物面反射板', sub: '口径 ' + param.toFixed(1) + ' λ', pos: [-1.14, -.936, .126], accent: 'ink' },
        { id: 'focus', label: '焦点处的馈源', sub: '喇叭朝向反射板', pos: [-.144, .532, .376], accent: 'copper' },
        { id: 'wave', label: '等相位波前', sub: '各条折线路程相等', pos: [.787, 1.98, .58], accent: 'pine' },
        { id: 'airy', label: '口径主瓣', sub: '横向放大示意', pos: [2.63, 1, .88], accent: 'pine' },
      ];

    case 'ch07': {
      const m = ch07MicrostripMetrics(param, mode);
      return [
        { id: 'patch', label: '辐射贴片', sub: '长度 ' + m.patchLengthMm.toFixed(1) + ' mm', pos: [-.49, .239, .3], accent: 'copper' },
        { id: 'sub', label: ['FR-4 介质板', 'RT5880 介质板', '氧化铝陶瓷基板'][mode], sub: '相对介电常数 ' + m.epsR, pos: [-1.684, -.51, .378], accent: 'pine' },
        { id: 'gnd', label: '金属接地板', sub: '位于介质下方', pos: [-.93, -1.238, 1.775], accent: 'ink' },
        { id: 'port', label: 'SMA 接头', sub: '连接嵌入式微带馈线', pos: [2.594, .227, 0], accent: 'copper' },
      ];
    }

    case 'ch08': {
      const array: Hero3DAnnotation = { id: 'array', label: '大孔径阵面', sub: '8 × 8 阵元示意', pos: [-1.964, 1.201, 1.245], accent: 'ink' };
      const m = ch08XlMimoMetrics(param, mode);
      if (mode === 0) {
        return [array,
          { id: 'focus', label: '接收探头', sub: '焦点距离 ' + m.distM.toFixed(1) + ' m', pos: [-1.933 + m.displayDistance, .287, 0], accent: 'copper' },
          { id: 'rayleigh', label: '瑞利距离', sub: '参考位置 ' + m.rayleighM.toFixed(1) + ' m', pos: [1.484, 1.49, 0], accent: 'pine' },
        ];
      }
      return [array,
        { id: 'beams', label: '多用户波束', sub: '分别指向三个终端', pos: [.85, .688, -.86], accent: 'pine' },
        { id: 'user1', label: '中间终端', sub: '距离 ' + m.distM.toFixed(1) + ' m', pos: [-1.938 + m.displayDistance, .287, .049], accent: 'ink' },
      ];
    }

    case 'ch09':
      return [
        { id: 'tx', label: '发射端', sub: '微波中继站', pos: [-3.46, .726, 0], accent: 'ink' },
        { id: 'rx', label: '接收端', sub: '链路全长 10 km', pos: [3.46, .726, 0], accent: 'ink' },
        { id: 'zone', label: '第一菲涅耳区', sub: '虚线为 0.6 r₁', pos: [-1.012, 1.873, 0], accent: 'pine' },
        { id: 'ridge', label: param >= 0 ? '山脊净空' : '山脊遮挡', sub: 'h = ' + param.toFixed(2) + ' r₁', pos: [0, .726 - 1.195 * param, 0], accent: 'copper' },
      ];

    case 'ch10': {
      const m = ch10AtmoMetrics(param, mode);
      const tags: Hero3DAnnotation[] = [
        { id: 'sat', label: '通信卫星', sub: m.fGhz + ' GHz · 距离压缩示意', pos: [2.713, 2.685, -.47], accent: 'ink' },
        { id: 'path', label: '星地斜路径', sub: '雨衰 ' + m.rainAttenDb.toFixed(1) + ' dB', pos: [-1.193, -.036, .079], accent: 'copper' },
        { id: 'gw', label: '地面接收站', sub: '抛物面指向卫星', pos: [-2.618, -1.55, .66], accent: 'ink' },
      ];
      if (param > 0) tags.push({ id: 'rain', label: '对流层降雨区', sub: '雨强 ' + param.toFixed(0) + ' mm/h', pos: [-1.36, 1.278, .411], accent: 'pine' });
      return tags;
    }

    case 'ch11': {
      const m = ch11IonoMetrics(param, mode);
      const items: Hero3DAnnotation[] = [
        { id: 'tx', label: '短波发射站', sub: m.freqMhz.toFixed(1) + ' MHz', pos: [-3.187, .013, 2.294], accent: 'copper' },
        { id: 'f2', label: 'F₂ 层 · 垂直临频 ' + m.fcMhz + ' MHz', sub: m.hmKm + ' km · 高度放大示意', pos: [3.32, 1.48, 2.294], accent: 'pine' },
        { id: 'skip', label: m.skipKm ? '首个返回点' : m.ratio < 1 ? '垂直回波' : '临界状态', sub: m.skipKm ? '跃距约 ' + Math.round(m.skipKm) + ' km' : '跃距为零', pos: [.33, -.099, 2.294], accent: 'copper' },
      ];
      if (m.ratio > 1) items.push({ id:'escape', label:'垂直波穿透', sub:'仰角大于 ' + m.maxRefractElevDeg.toFixed(1) + '°', pos:[-2.2, 2.57, 2.294], accent:'ink' });
      return items;
    }

    case 'ch12': {
      const active = mode === 1;
      return [
        { id: 'bs', label: '屋顶基站', sub: '3.5 GHz 发射端', pos: [-3.328, 1.34, .783], accent: 'ink' },
        { id: 'city', label: '遮挡建筑', sub: '直达路径受阻', pos: [.043, .602, 2.329], accent: 'copper' },
        { id: 'ris', label: active ? 'RIS 反射面已开启' : 'RIS 反射面已关闭',
          sub: active ? '青色路径指向车载端' : '对照普通多径传播', pos: [1.967, 1.142, -1.238], accent: active ? 'pine' : 'ink' },
        { id: 'rx', label: '车载接收天线', sub: '车速 ' + param.toFixed(0) + ' km/h', pos: [3.03, -1.368, 1.47], accent: 'copper' },
      ];
    }

    case 'cover':
    default:
      return [
        { id: 'ant', label: '对称阵元与相控辐射体', pos: [0.0, 1.65, 0.15], accent: 'copper' },
        { id: 'pattern', label: '三维电磁辐射方向图', pos: [1.45, 1.15, 0.35], accent: 'pine' },
      ];
  }
}
