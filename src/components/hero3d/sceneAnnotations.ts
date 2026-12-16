import { ch03PolarizationMetrics, ch04Geometry, ch05ArrayMetrics, ch07MicrostripMetrics, ch11IonoMetrics, probeX, type HeroStageId } from '../../utils/heroStagePhysics.ts';

export type AnnotationAccent = 'pine' | 'copper' | 'ink';

export interface Hero3DAnnotation {
  id: string;
  label: string;
  sub?: string;
  pos: [number, number, number];
  accent?: AnnotationAccent;
  /** Fractional viewport coordinates for labels attached to animated objects. */
  dock?: [number, number];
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
      const list: Hero3DAnnotation[] = [
        { id: 'source', dock: [.17,.14], label: mode ? '导线中的电子' : '振荡的电子', pos: [-2.8,.45,.08] },
        { id: 'field', dock: [.51,.1], label: '传播中的电场', pos: [.36,.1,0] },
        { id: 'probe', dock: [.86,.13], label: '观测点', sub: '距源 $6\\,\\mathrm{m}$', pos: [3.5,1.47,0], accent: 'copper' },
      ];
      if (mode) list.push({ id: 'current', dock: [.13,.87], label: '电流方向', pos: [-3.6,-.25,0], accent: 'copper' });
      return list;
    }
    case 'ch02':
      return [
        { id: 'source', dock: [0.13,0.31], label: '电流元', sub: '长度放大', pos: [-3.29, .76, 0], accent: 'copper' },
        { id: 'probe', dock: [.25+.51*(param/16),.1], label: '移动探针', sub: '$kr=' + param.toFixed(2) + '$', pos: [probeX(param), 1.56, 0], accent: 'ink' },
        { id: 'e', dock: [0.83,0.19], label: '电场 $E_\\theta$', pos: [1.55, .87, 0] },
        { id: 'h', dock: [0.47,0.9], label: '磁场 $H_\\varphi$', pos: [.86, 0, 1.04], accent: 'copper' },
      ];
    case 'ch03':
      return [
        { id: 'horn', label: '喇叭天线', pos: [-2.25,.42,.2], accent: 'copper' },
        { id: 'pattern', label: '主瓣', pos: [-1.38,.58,.2] },
        { id: 'ortho', dock: [.54,.14], label: '正交电场分量', pos: [.68,.88,.03], accent: 'ink' },
        { id: 'screen', label: '电场端点轨迹', sub: ch03PolarizationMetrics(param,mode).polLabel, pos: [3.1,1.05,0], accent: 'copper' },
      ];
    case 'ch04': {
      const { dLam, turns } = ch04Geometry(param);
      if (mode === 1) return [
        { id: 'ref', label: '反射器', pos: [-1.95,0,1.05], accent: 'ink' },
        { id: 'driven', label: '有源振子', pos: [-1.15,0,.78], accent: 'copper' },
        { id: 'dir', label: '引向器', pos: [-1.15 + 8*dLam,0,.78] },
        { id: 'lobe', label: '端射主瓣', pos: [1.72,.8,.28] },
      ];
      if (mode === 2) return [
        { id: 'gnd', label: '金属反射板', pos: [-2.05,.68,0], accent: 'ink' },
        { id: 'coil', label: '铜管螺旋', sub: '$N=' + turns + '$', pos: [-1.94+.47*turns/2,.3,0], accent: 'copper' },
        { id: 'beam', label: '轴向主瓣', pos: [2.15,.35,0] },
      ];
      return [
        { id: 'feed', label: '中心馈点', pos: [0,0,.16], accent: 'copper' },
        { id: 'arm', label: '振子臂', pos: [0,.49+1.18*param,.12], accent: 'ink' },
        { id: 'lobe', label: '辐射方向图', pos: [1.55,.62,.42] },
      ];
    }
    case 'ch05': {
      const scan = param * Math.PI/180;
      const { dLambda } = ch05ArrayMetrics(param, mode);
      const lobe = (u: number): Hero3DAnnotation['pos'] => [3.18*u,-.38+3.18*Math.sqrt(Math.max(0,1-u*u)),0];
      const list: Hero3DAnnotation[] = [
        { id: 'array', label: '$8\\times8$ 阵面', pos: [-1.35,-.46,1.28], accent: 'copper' },
        { id: 'main', label: '扫描主瓣', sub: '$\\theta_0=' + param + '^\\circ$', pos: lobe(Math.sin(scan)) },
        { id: 'wave', label: '阵元激励', sub: '颜色随相位变化', pos: [.8,-.42,.83], accent: 'ink' },
      ];
      for (const order of [-1,1,-2,2]) {
        const u = Math.sin(scan) + order / dLambda;
        if (Math.abs(u) > 1+1e-10) continue;
        list.push({ id: list.length === 3 ? 'grating' : 'grating2', label: '栅瓣', sub: '$m=' + order + '$', pos: lobe(u), accent: 'copper' });
      }
      return list;
    }
    case 'ch06':
      return [
        { id: 'dish', label: '抛物面反射器', pos: [-1.62,1.44,.3], accent: 'ink' },
        { id: 'feed', label: '焦点处的馈源', pos: [-.5,.15,0], accent: 'copper' },
        { id: 'rays', label: '反射后的平行射线', pos: [.34,-.478,.429] },
        { id: 'far', label: '远场方向图', sub: '极角放大 $2.5$ 倍', pos: [2.12,.25,0] },
      ];
    case 'ch07': {
      const { explode, epsR, patchLengthMm } = ch07MicrostripMetrics(param, mode);
      const y = .08+explode;
      return [
        { id: 'patch', label: '铜贴片', pos: [-.15,y+.04,.15], accent: 'copper' },
        { id: 'sma', label: 'SMA 端口', pos: [2.28,y,.05], accent: 'copper' },
        { id: 'sub', label: '介质基板', sub: '$\\varepsilon_{\\mathrm{r}}=' + epsR + '$', pos: [-1.45,.04,.95], accent: 'ink' },
        { id: 'slot', label: '边缘电场', pos: [patchLengthMm*.032,y+.2,.42] },
        { id: 'gnd', label: '接地板', pos: [.42,-y,1.48], accent: 'ink' },
      ];
    }
    case 'ch08': {
      const x = -1.1 + (param-.18)/1.62 * 4.2;
      const array: Hero3DAnnotation = { id: 'array', label: '大型阵面', sub: '$8\\times 8$ 个子阵', pos: [-2.45,1.48,.35], accent: 'copper' };
      return mode === 1 ? [array,
        { id: 'beams', label: '多用户波束', pos: [(x-2.45)/2,.75,-.55] },
        { id: 'ue', label: '接收终端', pos: [x,1.35,-1.05], accent: 'ink' },
      ] : [array,
        { id: 'rayleigh', label: '瑞利距离', pos: [1.026,-1.96,.28], accent: 'ink' },
        { id: 'focus', label: '接收探头', pos: [x,.2,0] },
      ];
    }
    case 'ch09':
      return [
        { id: 'tx', label: '发射塔', pos: [-3.45,.72,.1], accent: 'copper' },
        { id: 'f1', label: '第一菲涅耳区', pos: [-1.45,1.48,.35] },
        { id: 'clear', label: '净空参考', sub: '$0.6r_1$', pos: [0,1.18,.42], accent: 'copper' },
        { id: 'knife', label: '山脊', pos: [0,.54-param*1.08,.12], accent: 'ink' },
        { id: 'rx', label: '接收塔', pos: [3.45,.72,.1] },
      ];
    case 'ch10':
      return [
        { id: 'sat', label: '通信卫星', pos: [2.48,2.28,-.1], accent: 'copper' },
        { id: 'rain', label: param > 0 ? '降雨区' : '无雨', pos: [-.52,.88,.25] },
        { id: 'path', label: '星地斜路径', pos: [-1.18,-.52,.12], accent: 'copper' },
        { id: 'gw', label: '地面站', pos: [-2.45,-1.22,.18], accent: 'ink' },
      ];
    case 'ch11': {
      const m = ch11IonoMetrics(param,mode);
      const list: Hero3DAnnotation[] = [
        { id: 'tx', label: '短波发射台', pos: [-2.86,-1.44,0], accent: 'copper' },
        { id: 'f2', label: '等效反射层', pos: [.15,-1.44+.0072*m.hmKm,.18] },
      ];
      if (m.ratio > 1) {
        list.push({ id: 'escape', label: '高仰角穿透', pos: [-2.4,1.8,0], accent: 'copper' });
        list.push({ id: 'skip', label: '最近落点', pos: [-2.86+.00272*m.skipKm,-1.44,0], accent: 'ink' });
      } else {
        list.push({ id: 'vertical', label: '垂直返回', pos: [-2.86,-.3,0] });
      }
      return list;
    }
    case 'ch12':
      return [
        { id: 'bs', label: '屋顶基站', pos: [-3.328, 1.34, .783], accent: 'copper' },
        { id: 'city', label: '楼宇遮挡', pos: [.043, .602, 2.329], accent: 'ink' },
        { id: 'ris', label: mode ? '智能反射面已开启' : '智能反射面已关闭', pos: [1.968, 1.142, -1.238], accent: mode ? 'pine' : 'ink' },
        { id: 'rx', dock: [.87, .79], label: '车载接收端', pos: [3.03, -1.375, 1.47] },
      ];
    case 'cover':
      return [
        { id: 'ant', label: '阵元', pos: [0,1.65,.15], accent: 'copper' },
        { id: 'pattern', label: '辐射方向图', pos: [1.45,1.15,.35] },
      ];
  }
}
