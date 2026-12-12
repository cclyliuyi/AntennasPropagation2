import type { HeroStageId } from '../../utils/heroStagePhysics.ts';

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
      const freqBand =
        param < 120 ? 'FM 广播塔 (λ ≈ 3 m)' : param < 3200 ? '车载鞭状天线' : '毫米波贴片阵列';
      const refLabel =
        param < 120 ? '等高参考建筑' : param < 3200 ? '标准参考人物' : '参照硬币 (Ø25 mm)';
      return [
        { id: 'ant', label: freqBand, sub: '实物辐射体', pos: [-1.58, 2.38, 0.08], accent: 'copper' },
        { id: 'caliper', label: 'λ₀/4 谐振尺标', sub: '电尺寸基准', pos: [0.0, 0.42, 0.35], accent: 'pine' },
        { id: 'ref', label: refLabel, sub: '等比例参照', pos: [1.55, 1.85, 0.1], accent: 'ink' },
        { id: 'wave', label: '向外传播电磁波前', pos: [-0.85, 1.48, 0.95], accent: 'pine' },
      ];
    }

    case 'ch02': {
      const rZone = 1.42 + (param - 0.15) * 0.25;
      return [
        { id: 'dipole', label: '赫兹电基本振子', sub: 'I₀Δl 馈电间隙', pos: [0.0, 0.28, 0.16], accent: 'copper' },
        { id: 'kr1', label: '临界辐射球面 kr = 1', sub: '近/远场分界', pos: [rZone * 0.72, 0.65, rZone * 0.52], accent: 'copper' },
        { id: 'near', label: '感应近场储能环', sub: '1/r³ 准静态场', pos: [-1.12, 0.85, 0.12], accent: 'ink' },
        { id: 'far', label: '脱体远场 Eθ / Hφ 波', sub: '1/r 辐射传播', pos: [2.25, 1.38, 0.25], accent: 'pine' },
      ];
    }

    case 'ch03': {
      const polTag =
        Math.abs(param) < 10
          ? '线极化 (Δφ ≈ 0°)'
          : Math.abs(param - 90) < 10
            ? '右旋圆极化 (RHCP)'
            : Math.abs(param + 90) < 10
              ? '左旋圆极化 (LHCP)'
              : '椭圆极化';
      return [
        { id: 'horn', label: '波导角锥喇叭馈源', sub: '发射参考口面', pos: [-2.18, 0.44, 0.12], accent: 'copper' },
        { id: 'pattern', label: '3D 辐射方向图主瓣', sub: '含 E/H 主平面切线', pos: [-1.18, 1.48, 0.32], accent: 'pine' },
        { id: 'ortho', label: '正交分量 Ey / Ez', sub: '行波相位差 Δφ', pos: [0.35, 0.96, 0.36], accent: 'ink' },
        { id: 'screen', label: '极化椭圆观测面', sub: polTag, pos: [3.72, 0.88, 0.08], accent: 'copper' },
      ];
    }

    case 'ch04': {
      if (mode === 1) {
        return [
          { id: 'ref', label: '无源反射器', sub: '略长于 λ/2', pos: [-1.22, 1.12, 0.08], accent: 'ink' },
          { id: 'driven', label: '折合振子有源馈元', sub: '平衡-不平衡巴伦', pos: [-0.46, 0.92, 0.12], accent: 'copper' },
          { id: 'dir', label: '引向器阵列', sub: '略短于 λ/2', pos: [0.82, 0.85, 0.08], accent: 'pine' },
          { id: 'lobe', label: '端射高增益主瓣', sub: '前后比 F/B 增强', pos: [1.72, 1.35, 0.28], accent: 'pine' },
        ];
      }
      if (mode === 2) {
        return [
          { id: 'gnd', label: '圆形金属反射杯', sub: '同轴 N 型馈电', pos: [-1.62, 0.68, 0.16], accent: 'ink' },
          { id: 'coil', label: '轴向模铜管螺旋', sub: 'C ≈ λ 产生圆极化', pos: [-0.12, 0.55, 0.10], accent: 'copper' },
          { id: 'beam', label: '圆极化轴向主瓣', sub: '随匝数 N 变窄', pos: [1.85, 0.64, 0.18], accent: 'pine' },
        ];
      }
      const lLambda = Math.max(0.25, Math.min(2.0, param));
      const armH = 0.55 + lLambda * 0.65;
      return [
        { id: 'balun', label: '同轴套筒巴伦与馈点', sub: '50 Ω 馈电间隙', pos: [0.0, 0.02, 0.16], accent: 'copper' },
        { id: 'arm', label: '对称金属振子臂', sub: `驻波电流 L = ${lLambda.toFixed(2)}λ`, pos: [0.0, Math.min(1.65, armH * 0.88), 0.12], accent: 'ink' },
        { id: 'lobe', label: '3D 旋转对称方向图', sub: lLambda > 1.25 ? '出现分裂副瓣' : '含 E/H 主面切线', pos: [1.55, 0.92, 0.42], accent: 'pine' },
      ];
    }

    case 'ch05': {
      const scanRad = (param * Math.PI) / 180;
      const dLambda = mode === 0 ? 0.5 : mode === 1 ? 0.85 : 1.0;
      const hasGrating = dLambda * (1 + Math.abs(Math.sin(scanRad))) >= 1.0 - 1e-4;
      const baseY = -1.04;
      const beamX = 2.65 * Math.sin(scanRad);
      const beamY = baseY + 2.65 * Math.cos(scanRad);
      const list: Hero3DAnnotation[] = [
        { id: 'array', label: '8×8 有源相控阵面', sub: '微带单元 + T/R 散热背板', pos: [-1.75, -1.12, 1.35], accent: 'copper' },
        { id: 'main', label: `电子扫描主瓣 (${param.toFixed(0)}°)`, sub: '含 E/H 主平面切线', pos: [beamX, beamY, 0.15], accent: 'pine' },
        { id: 'wave', label: '等相平面波前', sub: '递进移相 Δφ', pos: [1.35 * Math.sin(scanRad) + 0.45, baseY + 1.45 * Math.cos(scanRad), 0.55], accent: 'ink' },
      ];
      if (hasGrating) {
        const gSin = Math.sin(scanRad) - (scanRad >= 0 ? 1 / dLambda : -1 / dLambda);
        const clampedG = Math.max(-0.96, Math.min(0.96, gSin));
        const gAng = Math.asin(clampedG);
        list.push({
          id: 'grating',
          label: '寄生栅瓣告警',
          sub: 'd/λ 超限引起空间混叠',
          pos: [2.35 * Math.sin(gAng), baseY + 2.35 * Math.cos(gAng), 0.15],
          accent: 'copper',
        });
      }
      return list;
    }

    case 'ch06': {
      return [
        { id: 'dish', label: '旋转抛物面主反射器', sub: '口面等相反射面', pos: [-1.18, 1.48, 0.35], accent: 'ink' },
        { id: 'feed', label: '波纹馈源喇叭', sub: '位于抛物面焦点 F', pos: [0.03, 0.34, 0.16], accent: 'copper' },
        { id: 'rays', label: '等程几何光学波束', sub: '球面波 → 平面波', pos: [-0.58, -0.45, 0.32], accent: 'copper' },
        { id: 'airy', label: 'Airy 主瓣与第一副瓣', sub: '2J₁(u)/u 远场衍射', pos: [1.92, 0.16, 0.12], accent: 'pine' },
      ];
    }

    case 'ch07': {
      const exp = Math.max(0, Math.min(1, param));
      const yGround = -0.32 - exp * 0.86;
      const yPatch = 0.28 + exp * 0.92;
      const erLabel = mode === 0 ? 'FR-4 (εr = 4.4)' : mode === 1 ? 'Rogers (εr = 2.2)' : '陶瓷 (εr = 9.8)';
      return [
        { id: 'patch', label: '嵌入式馈电铜贴片', sub: '谐振长度 L ≈ λg/2', pos: [-0.15, yPatch + 0.14, 0.15], accent: 'copper' },
        { id: 'sma', label: 'SMA 50 Ω 边馈端口', sub: 'PTFE 绝缘 + 同轴内芯', pos: [1.98, yPatch - 0.02, 0.05], accent: 'copper' },
        { id: 'sub', label: '微波介质基板', sub: erLabel, pos: [-1.45, 0.04, 0.95], accent: 'ink' },
        { id: 'slot', label: '辐射双缝与边缘电场', sub: '同相叠加宽边辐射', pos: [1.02, yPatch + 0.55, 0.42], accent: 'pine' },
        { id: 'gnd', label: '金属接地板', sub: '镜像边界与屏蔽', pos: [0.42, yGround + 0.02, 1.48], accent: 'ink' },
      ];
    }

    case 'ch08': {
      if (mode === 1) {
        return [
          { id: 'elaa', label: '8×8 XL-MIMO 阵面', sub: '多波束数字预编码', pos: [-2.45, 1.48, 0.35], accent: 'copper' },
          { id: 'beams', label: '空间正交多用户波束', sub: '空分复用 SDMA', pos: [0.25, 1.02, -0.35], accent: 'pine' },
          { id: 'ue', label: '多用户移动终端 (UE)', sub: '独立波束并行接收', pos: [2.85, 1.32, -1.15], accent: 'ink' },
        ];
      }
      const focusX = -1.1 + ((param - 0.18) / (1.8 - 0.18)) * 4.2;
      const rayleighX = -1.1 + ((1.0 - 0.18) / (1.8 - 0.18)) * 4.2;
      return [
        { id: 'elaa', label: '超大孔径阵列 (ELAA)', sub: '8×8 单元 + 散热背板', pos: [-2.45, 1.48, 0.35], accent: 'copper' },
        { id: 'rayleigh', label: '瑞利边界 (r = 2D²/λ)', sub: '近/远场球面波分界', pos: [rayleighX, 1.62, 0.15], accent: 'copper' },
        { id: 'focus', label: param < 1 ? '近场球面波束聚焦点' : '远场平面波接收区', sub: `r = ${param.toFixed(2)} R_R`, pos: [focusX, 0.42, 0.15], accent: 'pine' },
      ];
    }

    case 'ch09': {
      const losY = 0.54;
      const tipY = losY - param * 1.08;
      return [
        { id: 'tx', label: '发射微波中继塔', sub: '抛物面鼓形天线', pos: [-3.45, 0.72, 0.1], accent: 'copper' },
        { id: 'f1', label: '第一菲涅耳椭球 (r₁)', sub: '主能量传播通道', pos: [-1.45, 1.48, 0.35], accent: 'pine' },
        { id: 'clear', label: '0.6 r₁ 净空基准环', sub: '自由空间传播门槛', pos: [0.0, 1.18, 0.42], accent: 'copper' },
        { id: 'knife', label: '山脊刃形绕射点', sub: '遮挡引起绕射损耗', pos: [0.0, Math.max(-1.45, tipY), 0.12], accent: 'ink' },
        { id: 'rx', label: '接收微波中继塔', pos: [3.45, 0.72, 0.1], accent: 'pine' },
      ];
    }

    case 'ch10': {
      return [
        { id: 'sat', label: '通信卫星转发器', sub: 'Ka/Ku 波段多波束喇叭', pos: [2.48, 2.28, -0.1], accent: 'copper' },
        { id: 'rain', label: '对流层强降雨云团', sub: `雨强 R = ${param.toFixed(0)} mm/h`, pos: [-0.52, 0.88, 0.25], accent: 'pine' },
        { id: 'path', label: '星地斜路径雨衰区', sub: '雨滴散射与吸收', pos: [-1.18, -0.52, 0.12], accent: 'copper' },
        { id: 'gw', label: '地面抛物面信关站', sub: '方位-俯仰伺服底座', pos: [-2.45, -1.22, 0.18], accent: 'ink' },
      ];
    }

    case 'ch11': {
      return [
        { id: 'tx', label: 'HF 短波发射阵', sub: `工作频率 f = ${param.toFixed(1)} MHz`, pos: [-2.48, -1.48, 0.1], accent: 'copper' },
        { id: 'f2', label: 'F2 层电离层等离子体', sub: '折射率 n(f) 弯曲射线', pos: [0.15, 0.56, 0.18], accent: 'pine' },
        { id: 'escape', label: '高仰角穿透逃逸波', sub: 'f > MUF 射入外太空', pos: [-0.85, 1.48, 0.1], accent: 'copper' },
        { id: 'skip', label: '跃距静默盲区边界', sub: '首条折射波落地点', pos: [1.35, -1.42, 0.14], accent: 'ink' },
      ];
    }

    case 'ch12': {
      const risOn = mode === 1;
      return [
        { id: 'bs', label: '5G 宏基站三扇区 AAU', sub: '多扇区铁塔阵列', pos: [-2.62, 0.42, 0.35], accent: 'copper' },
        { id: 'city', label: '楼宇遮挡阴影区', sub: '视距直达径受阻', pos: [-0.22, 0.68, 0.22], accent: 'ink' },
        {
          id: 'ris',
          label: risOn ? 'RIS 智能超表面 (开启)' : '建筑立面 / RIS 阵面',
          sub: risOn ? '相位重构定向补盲' : '切换至 RIS 开启补盲',
          pos: [1.52, -0.18, -1.0],
          accent: risOn ? 'pine' : 'ink',
        },
        { id: 'rx', label: '盲区 5G 移动终端', sub: risOn ? '获得重构反射增益' : '仅接收微弱多径', pos: [2.35, -0.95, 0.96], accent: 'pine' },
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
