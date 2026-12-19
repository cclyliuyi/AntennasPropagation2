import React, { useId, useMemo } from 'react';
import type { AntennaSpecimen } from '../data/catalog';
import { cutPlane, sample3DRadiationMesh, samplePolarPattern } from '../utils/physics';

interface PatternSchematicSvgProps {
  specimen: AntennaSpecimen;
  mode?: 'overlay' | 'standalone';
}

function buildPolarPath(
  samples: Array<{ angleDeg: number; normGain: number }>,
  cx: number,
  cy: number,
  radius: number,
  rotateDeg: number
): string {
  if (samples.length === 0) return '';
  const cmds: string[] = [];
  for (let i = 0; i < samples.length; i++) {
    const rad = ((samples[i].angleDeg + rotateDeg) * Math.PI) / 180;
    const r = samples[i].normGain * radius;
    const x = cx + r * Math.cos(rad);
    const y = cy - r * Math.sin(rad);
    cmds.push(`${i === 0 ? 'M' : 'L'}${x.toFixed(2)},${y.toFixed(2)}`);
  }
  cmds.push('Z');
  return cmds.join(' ');
}

function polarizationLabel({ schematic: s, polarization }: AntennaSpecimen) {
  switch (s.kind) {
    case 'sharkfin_multiband': return 'V + RHCP';
    case 'smartphone_mimo':
    case 'wifi7_ceiling_mimo':
    case 'tcm_multiport_mimo': return '极化分集';
    case 'smartwatch_bezel_lds': return '混合极化';
    case 'ingestible_capsule': return '随姿态变化';
    case 'ris_metasurface': return '反射赋形';
    case 'rydberg_atom_antenna': return '光学定义极化';
    case 'triaxial_emc_probe': return '三轴合成 (RSS)';
    case 'ameba_mechanical_antenna': return '旋转磁偶极';
    case 'stfp_coding_metasurface': return '时-空-频-极化';
    case 'bec_matterwave_antenna': return '量子态偏振';
    case 'lh2_molecular_antenna': return '环状激子偏振';
    case 'photonic_time_crystal': return '时变参数放大';
    case 'dynamic_metasurface_aperture': return '编码散斑场';
    case 'levitated_nanoparticle_antenna': return '三轴矢量光力';
    case 'sqif_superconducting_antenna': return '量子磁通传感';
    case 'diamond_nv_microwave_antenna': return '四轴自旋矢量';
    case 'yig_magnonic_spinwave_antenna': return '非互易自旋波';
    case 'nonreciprocal_spatiotemporal_antenna': return '非互易收发分离';
    case 'diffractive_ai_metasurface_antenna': return '全光速波前计算';
    case 'pinching_waveguide_antenna': return '介质导波夹持';
    case 'silicon_photonics_opa': return '片上 TE 激光相控';
    case 'tfln_electro_optic_antenna': return '全光泡克耳斯直调';
    case 'silicon_kerker_nanoantenna': return '全介质电磁偶极';
    case 'hbn_hyperbolic_polariton_antenna': return '双曲声子极化激元';
    case 'laser_filament_plasma_antenna': return '飞秒空气等离子体';
    case 'mxene_spray_nanofilm_antenna': return '二维纳米喷涂膜';
    case 'cu2o_rydberg_exciton_antenna': return '固态里德堡激子';
    case 'carbon_nanotube_radio_antenna': return '单分子机电共振';
    case 'superconducting_transmon_3d_cavity': return '超导人工原子偶极';
    case 'nonhermitian_pt_ep_sensor': return '非厄米 PT 奇异点';
    case 'haarp_ionospheric_elf_antenna': return '电离层虚拟 ELF';
    case 'admx_axion_haloscope_cavity': return '暗物质轴子微腔';
    case 'living_tree_hemac_antenna': return '活体树干垂直单极';
    case 'transformation_optics_cloak_antenna': return '变换光学隐身单极';
    case 'hertz_1888_spark_gap_reflector': return '历史首台抛物线极化';
    case 'voyager_stem_tubular_dipole': return '双模正交 V 形偶极';
    case 'askap_paf_chequerboard_feed': return '双线极化 36 波束';
    case 'solant_solar_cell_antenna': return '光伏共口径线极化';
    case 'epidermal_tattoo_antenna': return '柔性表皮纹身耦合';
    case 'ligo_gravitational_wave_antenna': return '四极张量 (h₊/h×)';
    case 'universal_everything_antenna': return '格林函数本源';
  }
  if (s.polarizationType === 'circular') {
    if (polarization.includes('双圆')) return '双圆极化';
    return polarization.includes('右旋') && !polarization.includes('左旋') ? 'RHCP' : '圆极化';
  }
  if (polarization.includes('或圆极化') || polarization.includes(' / 圆极化') || polarization.includes('线/圆')) return '线 / 圆极化';
  if (s.polarizationType === 'dual_linear') return '双极化';
  if (s.polarizationType === 'reconfigurable') return '可重构';
  return '线极化';
}

function cutLabels({ schematic: { kind, polarizationType } }: AntennaSpecimen): [string, string] {
  switch (kind) {
    case 'magnetic_loop': return ['E 面 · 环面内', 'H 面 · 含环轴'];
    case 'ferrite_rod_loopstick': return ['E 面 · 垂棒轴', 'H 面 · 含棒轴'];
    case 'rydberg_atom_antenna': return ['含偏振轴面', '正交横切面'];
    case 'piezoelectric_me_antenna': return ['E 面 · 含梁轴', 'H 面 · 垂梁轴'];
    case 'cloverleaf_cp': return ['垂直面 · 含轴', '水平面 · 圆极化'];
    case 'plasma_column_antenna': return ['E 面 · 含气柱', 'H 面 · 水平全向'];
    case 'adcock_df_array': return ['水平测向面 · 8字', '垂直仰角面'];
    case 'graphene_thz_plasmonic': return ['E 面 · 含领结轴', 'H 面 · 垂领结轴'];
    case 'babinet_halfwave_slot': return ['E 面 · 垂缝全向', 'H 面 · 含缝8字'];
    case 'goubau_leaky_cable': return ['沿缆纵切面', '绕缆径向面'];
    case 'time_modulated_array': return ['基波方位 · 窄', '俯仰切面 · 宽'];
    case 'transparent_glass_antenna': return ['垂直玻璃面 · 双向', '正交切面'];
    case 'elf_towed_buoy_wire': return ['海面航向 · 8字', '垂直纵剖面'];
    case 'bioresorbable_transient_antenna': return ['体外法向面', '正交纵切面'];
    case 'airborne_blade_antenna': return ['E 面 · 机身纵切', 'H 面 · 水平全向'];
    case 'collinear_coaxial_omni': return ['E 面 · 压扁俯仰', 'H 面 · 360° 全向'];
    case 'short_backfire_antenna': return ['E 面 · 谐振主瓣', 'H 面 · 圆对称瓣'];
    case 'wullenweber_cdaa_array': return ['方位面 · 电扫窄瓣', '低仰角天波面'];
    case 'hyperbolic_dielectric_lens': return ['E 面 · 折射笔形束', 'H 面 · 圆对称束'];
    case 'oewg_nearfield_probe': return ['E 面 · 宽校准瓣', 'H 面 · 窄边切面'];
    case 'microwave_rectenna': return ['E 面 · 接收主瓣', 'H 面 · 对称接收'];
    case 'sierpinski_fractal': return ['E 面 · 多频纵切', 'H 面 · 360° 全向'];
    case 'crlh_leaky_wave': return ['沿线扫描面 · 过零', '横向扇面 · 宽'];
    case 'triaxial_emc_probe': return ['切面 1 · 各向同性', '切面 2 · 各向同性'];
    case 'ameba_mechanical_antenna': return ['含转轴面 · 圆极化峰', '赤道切面 · 线极化'];
    case 'stfp_coding_metasurface': return ['空域波束 · 双极化', '正交切面'];
    case 'cma_wideband_metasurface': return ['E 面 · 特征模融合', 'H 面 · 对称边射'];
    case 'optical_nano_yagi': return ['E 面 · 等离激元端射', 'H 面 · 引向聚束'];
    case 'hts_superconducting_antenna': return ['E 面 · 蓝宝石窗边射', 'H 面 · 低温高效瓣'];
    case 'seawater_column_antenna': return ['E 面 · 含水柱纵切', 'H 面 · 360° 全向'];
    case 'bec_matterwave_antenna': return ['含磁场轴 · 量子态', '赤道面 · σ± 共振'];
    case 'dna_origami_nanoantenna': return ['E 面 · 沿金球轴', 'H 面 · 垂轴全向'];
    case 'lh2_molecular_antenna': return ['含环轴 · 垂直采光', '环面内 · 激子环'];
    case 'origami_reconfigurable_antenna': return ['轴向端射 · 折叠调频', '正交圆极化切面'];
    case 'topological_valley_antenna': return ['E 面 · 抗缺陷端射', 'H 面 · 谷边界辐射'];
    case 'photonic_time_crystal': return ['正向放大漏波', '横向切面'];
    case 'dynamic_metasurface_aperture': return ['沿波导 · 随机散斑', '横向扇面'];
    case 'levitated_nanoparticle_antenna': return ['含光轴 · 三轴矢量', '水平面 · x/y 共振'];
    case 'sqif_superconducting_antenna': return ['E 面 · 芯片平面全向', 'H 面 · 法向磁通零点'];
    case 'diamond_nv_microwave_antenna': return ['E 面 · 四轴矢量穹顶', 'H 面 · Ω 环磁耦合'];
    case 'yig_magnonic_spinwave_antenna': return ['沿 k 面 · 非互易表面波', '沿偏置场 H 横向面'];
    case 'nonreciprocal_spatiotemporal_antenna': return ['沿线面 · 非互易 TX', '横向扇面 · 宽'];
    case 'diffractive_ai_metasurface_antenna': return ['推理主焦束', '正交衍射面'];
    case 'pinching_waveguide_antenna': return ['沿导波棒 · 夹持漏波', '横向覆罩面'];
    case 'silicon_photonics_opa': return ['扫描面 · 无栅瓣', '垂直发散面'];
    case 'tfln_electro_optic_antenna': return ['E 面 · 硅透镜瓣', 'H 面 · 宽带接收'];
    case 'silicon_kerker_nanoantenna': return ['一阶 Kerker 前向', '正交散射面'];
    case 'hbn_hyperbolic_polariton_antenna': return ['双曲锥壳 · 42°', '正交阵列面'];
    case 'laser_filament_plasma_antenna': return ['E 面 · 等离子丝', 'H 面 · 360° 全向'];
    case 'mxene_spray_nanofilm_antenna': return ['E 面 · 喷涂振子', 'H 面 · 360° 全向'];
    case 'cu2o_rydberg_exciton_antenna': return ['E 面 · 激子穹顶', 'H 面 · 带线耦合'];
    case 'carbon_nanotube_radio_antenna': return ['E 面 · 悬臂纳米管', 'H 面 · 360° 全向'];
    case 'superconducting_transmon_3d_cavity': return ['E 面 · 蓝宝石偶极', 'H 面 · 三维微腔'];
    case 'nonhermitian_pt_ep_sensor': return ['E 面 · 螺旋环面', 'H 面 · 同轴磁耦'];
    case 'haarp_ionospheric_elf_antenna': return ['天顶高频加热束', '正交交叉振子面'];
    case 'admx_axion_haloscope_cavity': return ['E 面 · TM₀₁₀ 模', 'H 面 · 圆柱对称'];
    case 'living_tree_hemac_antenna': return ['E 面 · 树干纵切', 'H 面 · 360° 全向'];
    case 'transformation_optics_cloak_antenna': return ['E 面 · 隐身单极', 'H 面 · 360° 全向'];
    case 'hertz_1888_spark_gap_reflector': return ['E 面 · 竖直宽瓣', 'H 面 · 抛物聚束'];
    case 'voyager_stem_tubular_dipole': return ['E 面 · V 臂连线', 'H 面 · 垂面全向'];
    case 'askap_paf_chequerboard_feed': return ['数字波束 · 中心', '正交双极化面'];
    case 'solant_solar_cell_antenna': return ['E 面 · 光伏法向', 'H 面 · 对称边射'];
    case 'epidermal_tattoo_antenna': return ['体外空气法向面', '正交纵切面'];
    case 'ligo_gravitational_wave_antenna': return ['天顶-臂轴面 · 花生', '水平臂面 · 45°盲点'];
    case 'universal_everything_antenna': return ['格林核 · 4π 球面', '正交切面 · 任意场'];
    case 'batwing_turnstile': return ['水平面', '垂直面'];
    case 'slotted_waveguide':
    case 'siw_slotted_array': return ['E 面 · 横向宽', 'H 面 · 沿阵轴窄'];
    case 'sectoral_horn': return ['E 面 · 宽', 'H 面 · 窄'];
    case 'cosecant_reflector': return ['俯仰面 · 赋形', '方位面 · 窄'];
    case 'radar_77g': return ['俯仰面 · 窄', '方位面 · 宽'];
    case 'sar_deployable': return ['沿航迹', '跨航迹'];
    case 'othr_rx_array':
    case 'awacs_slotted_beam': return ['方位面', '俯仰面'];
    case 'mmwave_aip_module':
    case 'butler_matrix':
    case 'rotman_lens': return ['沿阵轴切面', '横向切面'];
    case 'hfswr':
    case 'wifi7_ceiling_mimo':
    case 'sharkfin_multiband': return ['垂直面', '水平面'];
    case 'ingestible_capsule':
    case 'smartphone_mimo':
    case 'smartwatch_bezel_lds':
    case 'tcm_multiport_mimo': return ['切面 1', '切面 2'];
  }
  if (cutPlane(kind, 'H') === 'uv') return ['E 面 · 含轴', 'H 面 · 垂轴'];
  if (polarizationType === 'linear_h' || polarizationType === 'linear_v') return ['E 面', 'H 面'];
  return ['切面 1', '正交切面 2'];
}

// A reader coil couples to flux. A far-field polar diagram would imply the wrong measurement.
function CoilFlux({ overlay }: { overlay: boolean }) {
  return <svg viewBox="0 0 400 300" className="h-full w-full" role="img" aria-label="NFC 线圈近场磁耦合示意">
    <rect width="400" height="34" fill="white" opacity=".94"/>
    <text x="14" y="22" fill="#0e5a6d" fontSize="12" fontWeight="600">近场磁耦合 · 13.56 MHz</text>
    <g transform={overlay ? 'translate(205 133)' : 'translate(200 168)'}>
      {!overlay && <>
        <rect x="-110" y="6" width="220" height="13" rx="2" fill="#475569"/>
        {[-1,1].flatMap(side => Array.from({length:6}, (_,i) =>
          <circle key={side * (i + 1)} cx={side * (50 + i * 9)} cy="0" r="3.8" fill="#b45309"/>))}
        <path d="M-94 -53 H94" stroke="#c08437" strokeWidth="6" strokeLinecap="round"/>
        <text x="103" y="-50" fontSize="11" fill="#92400e">另一线圈</text>
        <text x="0" y="38" textAnchor="middle" fontSize="11" fill="#475569">铁氧体背衬</text>
      </>}
      {[-1, 1].map(side => <g key={side} transform={`scale(${side} 1)`}>
        {[0, 1, 2].map(i => <path key={i} d={`M ${8+i*14} 0
          C ${8+i*14} ${-118+i*21} ${154-i*15} ${-112+i*21} ${143-i*13} 0
          C ${139-i*14} ${38-i*9} ${8+i*14} ${40-i*10} ${8+i*14} 0 Z`}
          fill="none" stroke="#036b82" strokeWidth="1.8" strokeOpacity=".85"/>)}
        <path d="M9 -17 l-4 7 8 0Z" fill="#036b82"/>
      </g>)}
    </g>
    <rect y="256" width="400" height="44" fill="white" opacity=".95"/>
    <text x="200" y="274" textAnchor="middle" fill="#0e5a6d" fontSize="11">磁通穿过线圈并闭合，箭头表示某一时刻的方向</text>
    <text x="200" y="291" textAnchor="middle" fill="#475569" fontSize="10">耦合程度取决于两线圈的间距、偏移与夹角</text>
  </svg>;
}

export function PatternSchematicSvg(props: PatternSchematicSvgProps) {
  return props.specimen.schematic.kind === 'nfc_ferrite_coil'
    ? <CoilFlux overlay={props.mode !== 'standalone'} />
    : <RadiationPattern {...props} />;
}

function RadiationPattern({ specimen, mode = 'overlay' }: PatternSchematicSvgProps) {
  const isOverlay = mode === 'overlay';
  const cx = isOverlay ? specimen.schematic.phaseCenter.x : 200;
  const cy = isOverlay ? specimen.schematic.phaseCenter.y : 154;
  const radius = isOverlay ? specimen.schematic.patternRadius : 88;
  const rotateDeg = isOverlay ? specimen.schematic.boresightAngleDeg : 0;
  const tiltDeg = isOverlay ? (specimen.schematic.boresightTiltDeg ?? 20) : 22;
  const rollDeg = isOverlay ? (specimen.schematic.rollDeg ?? 0) : 0;

  const gradId = useId();
  const kind = specimen.schematic.kind;

  // True 3D translucent volumetric surface mesh for overlay mode
  const mesh3D = useMemo(() => {
    if (!isOverlay) return null;
    return sample3DRadiationMesh(specimen.schematic.kind, {
      cx,
      cy,
      radius,
      boresightAngleDeg: rotateDeg,
      boresightTiltDeg: tiltDeg,
      rollDeg,
      secondaryScanDeg: specimen.schematic.secondaryScanDeg,
      isOverlay: true,
    });
  }, [
    isOverlay,
    specimen.schematic.kind,
    specimen.schematic.secondaryScanDeg,
    cx,
    cy,
    radius,
    rotateDeg,
    tiltDeg,
    rollDeg,
  ]);

  // Crisp 2D polar cuts for standalone side-by-side modal reference chart
  const polar2D = useMemo(() => {
    if (isOverlay) return null;
    const eSamples = samplePolarPattern(specimen.schematic.kind, 'E', 360, 0);
    const hSamples = samplePolarPattern(specimen.schematic.kind, 'H', 360, 0);
    const ePath = buildPolarPath(eSamples, cx, cy, radius, 0);
    const hPath = buildPolarPath(hSamples, cx, cy, radius, 0);
    let scanPath: string | null = null;
    if (specimen.schematic.secondaryScanDeg !== undefined) {
      const scanSamples = samplePolarPattern(
        specimen.schematic.kind,
        'E',
        360,
        specimen.schematic.secondaryScanDeg
      );
      scanPath = buildPolarPath(scanSamples, cx, cy, radius, 0);
    }
    return { ePath, hPath, scanPath };
  }, [isOverlay, specimen.schematic.kind, specimen.schematic.secondaryScanDeg, cx, cy, radius]);

  const [primaryLegend, secondaryLegend] = cutLabels(specimen);
  const showFanAxes = ['slotted_waveguide', 'siw_slotted_array', 'sectoral_horn', 'sar_deployable',
    'radar_77g', 'othr_rx_array', 'awacs_slotted_beam', 'mmwave_aip_module', 'rotman_lens',
    'butler_matrix', 'cosecant_reflector'].includes(kind);
  const scan = specimen.schematic.secondaryScanDeg;

  return (
    <svg
      viewBox="0 0 400 300"
      className={`h-full w-full select-none ${isOverlay ? 'bg-transparent' : 'bg-white'}`}
      role="img"
      aria-label={`${specimen.nameZh}${isOverlay ? '三维方向图示意' : '二维方向图切面'}，${primaryLegend}和${secondaryLegend}`}
    >
      <defs>
        <radialGradient id={gradId} cx={cx} cy={cy} r={radius} gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#0284C7" stopOpacity="0.34" />
          <stop offset="65%" stopColor="#0E5A6D" stopOpacity="0.20" />
          <stop offset="100%" stopColor="#0E5A6D" stopOpacity="0.10" />
        </radialGradient>
      </defs>

      {!isOverlay && <rect x="0" y="0" width="400" height="300" fill="#FFFFFF" />}

      {/* Radii are relative field amplitudes, not measured gain in dB */}
      <g opacity={isOverlay ? 0.42 : 0.9}>
        {!isOverlay && [1.0, Math.SQRT1_2].map((ratio, idx) => (
          <circle
            key={ratio}
            cx={cx}
            cy={cy}
            r={radius * ratio}
            fill="none"
            stroke={idx === 0 ? '#94A3B8' : '#CBD5E1'}
            strokeWidth={idx === 0 ? '0.8' : '0.65'}
            strokeDasharray={idx === 1 ? '3 3' : undefined}
          />
        ))}
        {!isOverlay &&
          [0, 45, 90, 135].map((deg) => {
            const rad = (deg * Math.PI) / 180;
            const dx = radius * Math.cos(rad);
            const dy = radius * Math.sin(rad);
            return (
              <line
                key={deg}
                x1={cx - dx}
                y1={cy + dy}
                x2={cx + dx}
                y2={cy - dy}
                stroke={deg === 0 || deg === 90 ? '#94A3B8' : '#E2E8F0'}
                strokeWidth={deg === 0 || deg === 90 ? '0.8' : '0.6'}
                strokeDasharray={deg === 0 || deg === 90 ? undefined : '2 3'}
              />
            );
          })}
      </g>

      {!isOverlay && <g fill="#475569" fontSize="10" textAnchor="middle">
        <text x={cx + radius + 15} y={cy + 3}>0°</text>
        <text x={cx} y={cy - radius - 6}>90°</text>
        <text x={cx - radius - 20} y={cy + 3}>180°</text>
        <text x={cx} y={cy + radius + 12}>270°</text>
        <text x="14" y="56" textAnchor="start">相对场幅</text>
        <text x="14" y="72" textAnchor="start">外圈 1</text>
        <text x="14" y="88" textAnchor="start">内圈 0.707</text>
      </g>}

      {/* Optional incident wave ray for RIS */}
      {specimen.schematic.incidentAngleDeg !== undefined && (() => {
        const incident = specimen.schematic.incidentAngleDeg * Math.PI / 180;
        const rad = rotateDeg * Math.PI / 180 +
          Math.atan2(Math.sin(incident), Math.cos(incident) * Math.cos(tiltDeg * Math.PI / 180));
        const rayLen = Math.min(radius + 10, 108);
        const xStart = Math.max(24, Math.min(378, cx + rayLen * Math.cos(rad)));
        const yStart = Math.max(46, Math.min(246, cy - rayLen * Math.sin(rad)));
        const xEnd = cx + 14 * Math.cos(rad);
        const yEnd = cy - 14 * Math.sin(rad);
        const dx = xEnd - xStart;
        const dy = yEnd - yStart;
        const dist = Math.hypot(dx, dy) || 1;
        const ux = dx / dist;
        const uy = dy / dist;
        const ax1 = xEnd - ux * 7 + uy * 3.5;
        const ay1 = yEnd - uy * 7 - ux * 3.5;
        const ax2 = xEnd - ux * 7 - uy * 3.5;
        const ay2 = yEnd - uy * 7 + ux * 3.5;
        const labelX = Math.max(16, Math.min(340, xStart - 16));
        const labelY = Math.max(50, Math.min(246, yStart + 14));
        return (
          <g>
            <line
              x1={xStart}
              y1={yStart}
              x2={xEnd}
              y2={yEnd}
              stroke="#334155"
              strokeWidth="1.6"
              strokeDasharray="4 3"
            />
            <polyline
              points={`${ax1.toFixed(1)},${ay1.toFixed(1)} ${xEnd.toFixed(1)},${yEnd.toFixed(1)} ${ax2.toFixed(1)},${ay2.toFixed(1)}`}
              fill="none"
              stroke="#334155"
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
            <text
              x={labelX}
              y={labelY}
              fontSize="9"
              fill="#1E293B"
              stroke="#FFFFFF"
              strokeWidth="3"
              paintOrder="stroke"
              fontWeight="700"
              fontFamily="ui-monospace, monospace"
            >
              入射波
            </text>
          </g>
        );
      })()}

      {/* Projected surface in the specimen frame */}
      {isOverlay && mesh3D && (
        <g>
          {/* Subtle 3D local boresight & orthogonal plane guide axes */}
          <line
            x1={cx}
            y1={cy}
            x2={mesh3D.boresightTip.x}
            y2={mesh3D.boresightTip.y}
            stroke="#0E5A6D"
            strokeWidth="1.0"
            strokeDasharray="3.5 2.5"
            opacity="0.72"
          />
          {showFanAxes && (
            <>
              <line
                x1={cx - (mesh3D.uAxisTip.x - cx)}
                y1={cy - (mesh3D.uAxisTip.y - cy)}
                x2={mesh3D.uAxisTip.x}
                y2={mesh3D.uAxisTip.y}
                stroke="#0E5A6D"
                strokeWidth="0.8"
                strokeDasharray="2 2.5"
                opacity="0.55"
              />
              <line
                x1={cx - (mesh3D.vAxisTip.x - cx)}
                y1={cy - (mesh3D.vAxisTip.y - cy)}
                x2={mesh3D.vAxisTip.x}
                y2={mesh3D.vAxisTip.y}
                stroke="#B45309"
                strokeWidth="0.85"
                strokeDasharray="2.5 2.5"
                opacity="0.65"
              />
            </>
          )}

          {/* Painter-sorted 3D translucent volumetric surface quads (hardware remains clearly visible underneath!) */}
          <g>
            {mesh3D.quads.map((q, idx) => (
              <polygon
                key={idx}
                points={q.points}
                fill={q.fill}
                fillOpacity={q.fillOpacity}
                stroke={q.stroke}
                strokeWidth="0.32"
                strokeOpacity={q.strokeOpacity}
                strokeLinejoin="round"
              />
            ))}
          </g>

          {/* 3D latitude & longitude structural ribs for crisp stereoscopic depth cues */}
          <g fill="none" stroke="#0E5A6D" strokeLinecap="round" strokeLinejoin="round">
            {mesh3D.latCurves.map((c, idx) => (
              <path
                key={`lat-${idx}`}
                d={c.d}
                strokeWidth="0.65"
                strokeOpacity={c.avgZ >= 0 ? '0.34' : '0.16'}
              />
            ))}
            {mesh3D.lonCurves.map((c, idx) => (
              <path
                key={`lon-${idx}`}
                d={c.d}
                strokeWidth="0.6"
                strokeOpacity={c.avgZ >= 0 ? '0.28' : '0.13'}
              />
            ))}
          </g>

          {/* Optional secondary steered/multi-feed 3D wireframe beam */}
          {mesh3D.secondaryWireCurves.length > 0 && (
            <g fill="none" stroke="#0284C7" strokeDasharray="3 2.5" strokeLinejoin="round">
              {mesh3D.secondaryWireCurves.map((d, idx) => (
                <path
                  key={`scan-${idx}`}
                  d={d}
                  strokeWidth={idx === mesh3D.secondaryWireCurves.length - 1 ? '1.35' : '0.65'}
                  strokeOpacity={idx === mesh3D.secondaryWireCurves.length - 1 ? '0.82' : '0.36'}
                />
              ))}
            </g>
          )}

          {/* Highlighted E-plane primary 3D cut (solid cobalt with subtle white halo) */}
          <path
            d={mesh3D.eCutPath}
            fill="none"
            stroke="#FFFFFF"
            strokeWidth="2.8"
            strokeOpacity="0.55"
            strokeLinejoin="round"
          />
          <path
            d={mesh3D.eCutPath}
            fill="none"
            stroke="#0E5A6D"
            strokeWidth="1.75"
            strokeLinejoin="round"
          />
          {/* Highlighted H-plane orthogonal 3D cut (dashed amber) */}
          <path
            d={mesh3D.hCutPath}
            fill="none"
            stroke="#B45309"
            strokeWidth="1.55"
            strokeDasharray="4 2.8"
            strokeLinejoin="round"
            opacity="0.9"
          />

        </g>
      )}

      {/* MODE B: Crisp 2D polar principal cuts for standalone modal reference plate */}
      {!isOverlay && polar2D && (
        <g>
          {polar2D.scanPath && (
            <path
              d={polar2D.scanPath}
              fill="#0284C7"
              fillOpacity="0.10"
              stroke="#0284C7"
              strokeWidth="1.4"
              strokeDasharray="3.5 2.5"
              strokeLinejoin="round"
            />
          )}
          <path
            d={polar2D.ePath}
            fill={`url(#${gradId})`}
            stroke="#0E5A6D"
            strokeWidth="2.0"
            strokeLinejoin="round"
          />
          <path
            d={polar2D.hPath}
            fill="#D97706"
            fillOpacity="0.08"
            stroke="#B45309"
            strokeWidth="1.5"
            strokeDasharray="4.5 4"
            strokeLinejoin="round"
          />
        </g>
      )}

      {isOverlay && Math.abs(tiltDeg) >= 75 && (
        <text x="14" y="247" fill="#334155" stroke="white" paintOrder="stroke" strokeWidth="3" fontSize="10">
          {kind === 'fullwave_quad_loop' ? '主瓣朝向屏内、屏外' :
            kind === 'magnetic_loop' ? '环轴垂直屏幕' : '阵面法线朝向观者'}
        </text>
      )}

      {isOverlay && tiltDeg === 0 && cutPlane(kind, 'H') === 'uv' && (
        <text x="14" y="247" fill="#334155" stroke="white" paintOrder="stroke" strokeWidth="3" fontSize="10">
          H 面圆环侧视
        </text>
      )}

      {/* Drawing origin */}
      <g>
        <circle cx={cx} cy={cy} r="7.2" fill="none" stroke="#DC2626" strokeWidth="1.1" strokeOpacity="0.65" />
        <line x1={cx - 9.5} y1={cy} x2={cx + 9.5} y2={cy} stroke="#DC2626" strokeWidth="1.1" strokeOpacity="0.85" />
        <line x1={cx} y1={cy - 9.5} x2={cx} y2={cy + 9.5} stroke="#DC2626" strokeWidth="1.1" strokeOpacity="0.85" />
        <circle cx={cx} cy={cy} r="3.2" fill="#DC2626" stroke="#FFFFFF" strokeWidth="1.4" />
      </g>

      {/* Top translucent frosted HUD bar */}
      <rect
        x="0"
        y="0"
        width="400"
        height="34"
        fill="#FFFFFF"
        fillOpacity={isOverlay ? '0.86' : '1'}
      />
      <line x1="0" y1="34" x2="400" y2="34" stroke="#E2E8F0" strokeWidth="0.75" />
      <text
        x="14"
        y="14"
        fontSize="8.5"
        fontWeight="600"
        letterSpacing="0.06em"
        fill="#64748B"
        fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
      >
        {isOverlay ? `3D PATTERN · #${specimen.id}` : `2D PRINCIPAL CUTS · #${specimen.id}`}
      </text>
      <text x="14" y="27.5" fontSize="9.8" fontWeight="600" fill="#0F172A">
        {specimen.schematic.feedTopology}
      </text>
      <text x="386" y="14" fontSize="10" fontWeight="600" textAnchor="end" fill="#0E5A6D">
        {polarizationLabel(specimen)}
      </text>

      {/* Bottom translucent frosted legend bar */}
      <rect
        x="0"
        y="258"
        width="400"
        height="42"
        fill="#FFFFFF"
        fillOpacity={isOverlay ? '0.88' : '1'}
      />
      <line x1="0" y1="258" x2="400" y2="258" stroke="#E2E8F0" strokeWidth="0.75" />

      <g transform="translate(14, 272)">
        <line x1="0" y1="0" x2="13" y2="0" stroke="#0E5A6D" strokeWidth="2.0" />
        <text x="18" y="3.2" fontSize="9" fill="#0F172A" fontWeight="500">
          {primaryLegend}
        </text>

        <line
          x1="104"
          y1="0"
          x2="117"
          y2="0"
          stroke="#B45309"
          strokeWidth="1.6"
          strokeDasharray="3.5 2.5"
        />
        <text x="122" y="3.2" fontSize="9" fill="#475569">
          {secondaryLegend}
        </text>

        <circle cx="216" cy="0" r="2.8" fill="#DC2626" />
        <text x="223" y="3.2" fontSize="9" fill="#991B1B" fontWeight="500">
          参考点
        </text>
        {scan !== undefined && <>
          <line x1="274" y1="0" x2="291" y2="0" stroke="#0284c7" strokeWidth="1.6" strokeDasharray="3 2"/>
          <text x="295" y="3.2" fontSize="9" fill="#0369a1">
            {kind === 'dynamic_metasurface_aperture'
              ? '掩模切换态'
              : kind === 'universal_everything_antenna'
                ? '任意赋形态'
                : kind === 'nonreciprocal_spatiotemporal_antenna'
                  ? `非互易 RX ${scan}°`
                  : kind === 'diffractive_ai_metasurface_antenna'
                    ? `多类聚焦 ${scan}°`
                    : kind === 'pinching_waveguide_antenna'
                      ? `移夹覆盖 ${scan}°`
                      : kind === 'silicon_photonics_opa'
                        ? `无栅瓣扫描 ${Math.abs(scan)}°`
                        : kind === 'silicon_kerker_nanoantenna'
                          ? '二阶 Kerker 后向'
                          : kind === 'haarp_ionospheric_elf_antenna'
                            ? `电离层电扫 ${scan}°`
                            : kind === 'askap_paf_chequerboard_feed'
                              ? '同步离轴波束'
                              : `${kind === 'butler_matrix' || kind === 'rotman_lens'
                            ? '另一端口'
                            : kind === 'time_modulated_array' || kind === 'stfp_coding_metasurface'
                              ? '谐波束'
                              : kind === 'photonic_time_crystal'
                                ? '时间反转'
                                : '偏转'} ${scan}°`}
          </text>
        </>}
      </g>

      <text x="14" y="290" fontSize="9.2" fill="#0E5A6D" fontWeight="500">
        {specimen.schematic.beamNote}
      </text>
    </svg>
  );
}
