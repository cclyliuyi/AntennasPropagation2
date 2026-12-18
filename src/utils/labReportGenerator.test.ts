import test from 'node:test';
import assert from 'node:assert/strict';
import {
  generateLabReportBundle,
  type CoreLabId,
  type LabReportInput,
} from './labReportGenerator';

const ALL_LAB_SAMPLES: LabReportInput[] = [
  {
    labId: 'ch04',
    chapterNum: 4,
    sectionLabel: '§4.W',
    labTitle: '线天线与 Chu 极限综合设计',
    scenarioName: '300 MHz 紧凑型物联网电小天线',
    objective: '在给定电尺寸与辐射效率下，评估 Chu–McLean 物理极限对相对带宽的刚性约束。',
    formulaTex: 'Q_{\\min} = \\frac{1}{(ka)^3} + \\frac{1}{ka}',
    parameters: [
      { name: '工作频率', symbolTex: 'f', value: '300', unit: 'MHz' },
      { name: '电尺寸', symbolTex: 'ka', value: '0.45', unit: 'rad' },
    ],
    metrics: [
      { name: 'Chu 最小 Q', symbolTex: 'Q_{\\mathrm{Chu}}', value: '13.19', unit: '—', status: 'info' },
    ],
    numericParams: { freqMhz: 300, ka: 0.45, etaRad: 0.85, vswrMax: 2.0 },
    conclusionNotes: ['增大电尺寸 ka 是拓宽电小天线带宽的唯一物理本征路径。'],
    dateStr: '2026-04-08',
  },
  {
    labId: 'ch05',
    chapterNum: 5,
    sectionLabel: '§5.11',
    labTitle: '均匀相控阵波束扫描与栅瓣抑制',
    scenarioName: '16 元 X 波段相控阵 30° 扫描',
    objective: '依据空间采样定理验证无栅瓣间距条件并评估扫描波束展宽。',
    formulaTex: '\\frac{d}{\\lambda} \\le \\frac{1}{1 + |\\sin\\theta_0|}',
    parameters: [
      { name: '阵元数', symbolTex: 'N', value: '16', unit: '元' },
      { name: '阵元间距', symbolTex: 'd/\\lambda', value: '0.50', unit: 'λ' },
    ],
    metrics: [
      { name: '无栅瓣间距上限', symbolTex: 'd_{\\max}/\\lambda', value: '0.667', unit: 'λ', status: 'pass' },
    ],
    numericParams: { nElements: 16, dLambda: 0.5, scanDeg: 30, freqGhz: 10 },
    conclusionNotes: ['宽角扫描必须将阵元间距控制在半波长附近以彻底杜绝可见空间栅瓣。'],
    dateStr: '2026-04-08',
  },
  {
    labId: 'ch07',
    chapterNum: 7,
    sectionLabel: '§7.W',
    labTitle: '矩形微带贴片天线综合设计',
    scenarioName: '2.45 GHz Wi-Fi 贴片模块',
    objective: '结合边缘延伸与凹槽馈电位置综合 50 Ω 匹配的平面微带贴片天线。',
    formulaTex: 'L = \\frac{c_0}{2f\\sqrt{\\varepsilon_{\\mathrm{eff}}}} - 2\\Delta L',
    parameters: [
      { name: '谐振频率', symbolTex: 'f_0', value: '2.45', unit: 'GHz' },
      { name: '基板介电常数', symbolTex: '\\varepsilon_r', value: '4.4', unit: '—' },
    ],
    metrics: [
      { name: '目标馈电阻抗', symbolTex: 'Z_0', value: '50', unit: 'Ω', status: 'pass' },
    ],
    numericParams: { freqGhz: 2.45, er: 4.4, hMm: 1.6, z0: 50 },
    conclusionNotes: ['凹槽内移馈电点可将约 300 Ω 的边缘高阻精准变换至 50 Ω。'],
    dateStr: '2026-04-08',
  },
  {
    labId: 'ch08',
    chapterNum: 8,
    sectionLabel: '§8.W',
    labTitle: 'MIMO 互耦、物理引导反演与暗室测量规划',
    scenarioName: '28 GHz 阵列暗室远场验证',
    objective: '核验大口径高频阵列远场距离并对比物理引导反演与黑箱拟合的外推稳定性。',
    formulaTex: 'R_{\\mathrm{ff}} = \\frac{2D^2}{\\lambda}',
    parameters: [
      { name: '工作频率', symbolTex: 'f', value: '28', unit: 'GHz' },
      { name: '阵列口径', symbolTex: 'D', value: '0.337', unit: 'm' },
    ],
    metrics: [
      { name: '夫琅禾费远场距离', symbolTex: 'R_{\\mathrm{ff}}', value: '21.25', unit: 'm', status: 'info' },
    ],
    numericParams: { freqGhz: 28, apertureM: 0.337, snrDb: 20, lambdaReg: 0.01 },
    conclusionNotes: ['物理先验（阵流形）可将窄角外推误差大幅压低并严格维持功率守恒。'],
    dateStr: '2026-04-08',
  },
  {
    labId: 'ch10',
    chapterNum: 10,
    sectionLabel: '§10.W',
    labTitle: 'Ka/Ku 波段卫星通信雨衰与可用度设计',
    scenarioName: '20 GHz 下行链路 99.9% 可用度设计',
    objective: '综合评估降雨衰减与雨致热辐射噪声温升对卫星下行 C/N 的双重劣化。',
    formulaTex: '\\Delta(C/N)_{\\mathrm{dB}} = A_{\\mathrm{rain}} + 10\\lg\\!\\left(1 + \\frac{T_m(1 - 10^{-A_{\\mathrm{rain}}/10})}{T_{\\mathrm{clear}}}\\right)',
    parameters: [
      { name: '下行载频', symbolTex: 'f', value: '20', unit: 'GHz' },
      { name: '地面站仰角', symbolTex: '\\theta_{\\mathrm{el}}', value: '40', unit: '°' },
    ],
    metrics: [
      { name: '年降雨率', symbolTex: 'R_{0.01}', value: '50', unit: 'mm/h', status: 'warn' },
    ],
    numericParams: { freqGhz: 20, elevDeg: 40, rainRateMmH: 50, tClearK: 120 },
    conclusionNotes: ['忽略雨致天线噪声温度上升会导致下行余量严重低估。'],
    dateStr: '2026-04-08',
  },
  {
    labId: 'ch12',
    chapterNum: 12,
    sectionLabel: '§12.W',
    labTitle: '端到端无线系统与 ISAC 通感链路总设计',
    scenarioName: '28 GHz 毫米波 400 MHz 端到端链路',
    objective: '贯通 Friis 自由空间传输、热噪声底与香农容量计算，评估 6G 通信感知权衡。',
    formulaTex: 'C = B\\log_2\\!\\left(1 + \\mathrm{SNR}\\right)',
    parameters: [
      { name: '载频', symbolTex: 'f', value: '28', unit: 'GHz' },
      { name: '带宽', symbolTex: 'B', value: '400', unit: 'MHz' },
    ],
    metrics: [
      { name: '通信距离', symbolTex: 'R_c', value: '120', unit: 'm', status: 'pass' },
    ],
    numericParams: { freqGhz: 28, bandwidthMhz: 400, txPowerDbm: 30, commRangeM: 120, txGainDbi: 24 },
    conclusionNotes: ['宽带与大阵列增益是毫米波同时获得高吞吐率与厘米级测距精度的关键。'],
    dateStr: '2026-04-08',
  },
];

function checkBalancedDelimiters(code: string): boolean {
  const stack: string[] = [];
  const pairs: Record<string, string> = { ')': '(', ']': '[', '}': '{' };
  let inSingle = false;
  let inDouble = false;
  for (let i = 0; i < code.length; i++) {
    const ch = code[i];
    if (ch === "'" && !inDouble) inSingle = !inSingle;
    else if (ch === '"' && !inSingle) inDouble = !inDouble;
    if (inSingle || inDouble) continue;
    if (ch === '(' || ch === '[' || ch === '{') stack.push(ch);
    else if (ch === ')' || ch === ']' || ch === '}') {
      if (stack.pop() !== pairs[ch]) return false;
    }
  }
  return stack.length === 0;
}

test('T2.3 all 6 core labs produce valid Markdown reports and CODATA NumPy scripts', () => {
  const seen = new Set<CoreLabId>();
  for (const sample of ALL_LAB_SAMPLES) {
    seen.add(sample.labId);
    const bundle = generateLabReportBundle({
      ...sample,
      studentName: '林致远',
      studentId: '20260108',
    });

    // Filename pattern EM-Lab-ChNN-YYYYMMDD.md
    assert.match(bundle.filename, /^EM-Lab-Ch\d{2}-\d{8}\.md$/);

    // No NaN or undefined leakage
    assert.equal(bundle.markdown.includes('undefined'), false);
    assert.equal(bundle.markdown.includes('NaN'), false);
    assert.equal(bundle.pythonCode.includes('undefined'), false);
    assert.equal(bundle.pythonCode.includes('NaN'), false);

    // Paired display math $$ delimiters
    const displayCount = (bundle.markdown.match(/\$\$/g) ?? []).length;
    assert.equal(displayCount % 2, 0);
    assert.ok(displayCount >= 2);

    // Markdown table headers present
    assert.ok(bundle.markdown.includes('| 参数名称 | 数学符号 |'));
    assert.ok(bundle.markdown.includes('| 评价指标 | 数学符号 |'));
    assert.ok(bundle.markdown.includes('林致远'));

    // CODATA constants & numpy import strictly enforced
    assert.ok(bundle.pythonCode.includes('import numpy as np'));
    assert.ok(bundle.pythonCode.includes('C0 = 299792458.0'));
    assert.ok(bundle.pythonCode.includes('ETA0 = 376.730313668'));
    assert.equal(checkBalancedDelimiters(bundle.pythonCode), true);
  }
  assert.equal(seen.size, 6);
});

test('T2.3 live parameter changes dynamically inject into generated Python script', () => {
  const b1 = generateLabReportBundle({
    ...ALL_LAB_SAMPLES[2],
    numericParams: { freqGhz: 5.8, er: 2.2, hMm: 0.787, z0: 50 },
  });
  assert.ok(b1.pythonCode.includes('f_GHz = 5.8'));
  assert.ok(b1.pythonCode.includes('eps_r = 2.2'));
  assert.ok(b1.pythonCode.includes('h_mm = 0.787'));
});

test('4.7 单模与双模报告脚本复用当前电尺寸，保留尺寸换算精度', () => {
  const source = ALL_LAB_SAMPLES[0];
  for (const dualMode of [0, 1]) {
    const report = generateLabReportBundle({
      ...source, numericParams: { ...source.numericParams, ka: .227365236, dualMode },
    });
    assert.ok(report.pythonCode.includes('Q_chu = ' + (dualMode ? '0.5' : '1.0') + ' / (ka ** 3) + 1.0 / ka'));
    assert.ok(report.matlabCode.includes('Q_chu = ' + (dualMode ? '0.5' : '1') + ' / (ka^3) + 1 / ka'));
    for (const script of [report.pythonCode, report.matlabCode]) {
      assert.ok(script.includes('ka = 0.227365236'));
      assert.ok(script.includes(dualMode ? '双模' : '单模'));
    }
  }
});
