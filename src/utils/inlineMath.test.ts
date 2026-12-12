import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import katex from 'katex';
import { splitInlineMath, plainMathToTex } from './inlineMath.ts';
import { normalizeGbTex } from './gbMathNormalize.ts';

function mathSegmentsOf(text: string): string[] {
  return splitInlineMath(text)
    .filter((s) => s.type === 'math')
    .map((s) => s.value);
}

test('converts representative Ch01–Ch12 textbook prose formulas cleanly', () => {
  // Ch01
  const ch1 = mathSegmentsOf('✓ 已掌握：波长 λ = c/(f√εr) 与电尺寸 ℓ/λ 决定一切。');
  assert.equal(ch1.length, 2);
  assert.match(ch1[0], /\\lambda = c\/\(f\\sqrt\{\\varepsilon_\{r\}\}\)/);
  assert.match(ch1[1], /\\ell\/\\lambda/);

  // Ch02
  const ch2 = mathSegmentsOf('三项分解 → 静态/远场极限 → 波阻抗 → 0.62√(D³ₐ/λ) 与 2D²ₐ/λ');
  assert.equal(ch2.length, 2);
  assert.match(ch2[0], /0\.62\\sqrt\{D_\{a\}\^\{3\}\/\\lambda\}/);
  assert.match(ch2[1], /2D_\{a\}\^\{2\}\/\\lambda/);

  // Ch04
  const ch4 = mathSegmentsOf('半波振子输入阻抗 Z_in = 73 + j42.5 Ω，末端开路驻波，全长 λ/2。');
  assert.equal(ch4.length, 2);
  assert.match(ch4[0], /Z_\{in\} = 73 \+ j42\.5\\,\\Omega/);
  assert.match(ch4[1], /\\lambda\/2/);

  // Ch06
  const ch6 = mathSegmentsOf('导电屏用镜像短路了面电流 Js，只剩 Ms = -2 n × Ea，理论上限 4πA/λ²。');
  assert.equal(ch6.length, 3);
  assert.match(ch6[0], /J_\{s\}/);
  assert.match(ch6[1], /M_\{s\} = -2 n \\times E_\{a\}/);
  assert.match(ch6[2], /4\\pi A\/\\lambda\^\{2\}/);

  // Ch08
  const ch8 = mathSegmentsOf('在 S2 中保持无耗（R_loss = 0 Ω），拖动间距 d/λ，满足 ECC ≤ 0.1 且 η_tot ≥ 80%（约 0.20λ，对应 3.5 GHz 下 17.1 mm）。');
  assert.equal(ch8.length, 5);
  assert.match(ch8[0], /R_\{loss\} = 0\\,\\Omega/);
  assert.match(ch8[1], /d\/\\lambda/);
  assert.match(ch8[2], /\\mathrm\{ECC\} \\le 0\.1/);
  assert.match(ch8[3], /\\eta_\{tot\} \\ge 80\\%/);
  assert.match(ch8[4], /0\.20\\lambda/);

  // Ch09 & Ch10
  const ch10 = mathSegmentsOf('N = 77.6 P/T + 3.73×10⁵ e/T²；近水平射线曲率 1/ρ = −(dN/dh)×10⁻⁶；k_e = 1/(1 + a·dN/dh·10⁻⁶)。');
  assert.equal(ch10.length, 3);
  assert.match(ch10[1], /\\mathrm\{d\}N\/\\mathrm\{d\}h/);
  assert.match(ch10[2], /k_e = 1\/\(1 \+ a \\cdot \\mathrm\{d\}N\/\\mathrm\{d\}h \\cdot 10\^\{-6\}\)/);

  // Ch11
  const ch11 = mathSegmentsOf('电离产生率 q(z, χ) = q_m exp(1 − z − sec χ · e^{−z})，复合平衡 q = α N_e² 导出 N_e(z, χ) = N_m exp[½(1 − z − sec χ · e^{−z})]。');
  assert.equal(ch11.length, 3);
  assert.match(ch11[0], /\\exp\(/);
  assert.match(ch11[2], /\\tfrac\{1\}\{2\}/);

  // Ch12
  const ch12 = mathSegmentsOf('中值路径损耗：L̄(d) = L(d₀) + 10 n_L log₁₀(d/d₀)；阴影余量：M_阴 = σ_s Φ⁻¹(p)，X_σ ~ N(0, σ_s²)。');
  assert.equal(ch12.length, 3);
  assert.match(ch12[0], /\\bar\{L\}\(d\)/);
  assert.match(ch12[1], /M_\{\\text\{阴\}\}/);
  assert.match(ch12[2], /X_\{\\sigma\} \\sim N\(0, \\sigma_s\^\{2\}\)/);
});

test('does NOT mangle plain prose, IDs, standards, units, or file paths', () => {
  const safeStrings = [
    '同步到 S1：打开 FR-4 基板',
    '参考 3GPP TR 38.901 与 ITU-R P.676-13 标准',
    '5G 与 6G 基站采用 2×2 MIMO 与 OFDM 调制',
    '工作频率 2.45 GHz，标称阻抗 50 Ω，发射功率 30 dBm，效率 51%–70%',
    '电离层分为 D 层、E 层、F1 层与 F2 层，1887 年赫兹完成实验',
    '查看核心模块 src/kernel/propGround/index.ts 中的实现',
    '选项 A 与 B 的区别在于是否满足 Wi-Fi 与 GNSS 需求',
    '90% / 95% / 99% 分别对应 1.28 / 1.645 / 2.33',
    '光盘轨道间距 1.6 μm，532 nm 绿光',
  ];
  for (const s of safeStrings) {
    assert.deepEqual(
      mathSegmentsOf(s),
      [],
      `Expected zero math segments for plain string: "${s}", got: ${JSON.stringify(splitInlineMath(s))}`,
    );
  }
});

test('handles mixed English/ID and math chunks cleanly without losing surrounding text', () => {
  const segs = splitInlineMath('同步到 S1：打开 FR-4 (εr = 4.4)');
  const mathSegs = segs.filter((s) => s.type === 'math');
  assert.equal(mathSegs.length, 1);
  assert.equal(mathSegs[0].raw, 'εr = 4.4');
  assert.equal(mathSegs[0].value, '\\varepsilon_{r} = 4.4');
  const reconstructed = segs.map((s) => (s.type === 'math' ? s.raw : s.value)).join('');
  assert.equal(reconstructed, '同步到 S1：打开 FR-4 (εr = 4.4)');

  const segs2 = splitInlineMath('BPSK BER=10⁻³ 所需 SNR (AWGN / 瑞利 / MRC2 / MRC4)');
  assert.equal(segs2.filter((s) => s.type === 'math').length, 1);
  assert.match(segs2.find((s) => s.type === 'math')!.value, /\\mathrm\{BER\}=10\^\{-3\}/);

  const segs3 = splitInlineMath('等离子体频率 fp ≈ 8.98√Ne Hz，波阻抗 η0 = 376.7303 Ω，参考 P.838/P.618 标准。');
  assert.equal(segs3.filter((s) => s.type === 'math').length, 2);
  assert.match(segs3.filter((s) => s.type === 'math')[0].value, /f_\{p\} \\approx 8\.98\\sqrt\{N_\{e\}\}/);
  assert.match(segs3.filter((s) => s.type === 'math')[1].value, /\\eta_\{0\} = 376\.7303\\,\\Omega/);

  const segs4 = splitInlineMath('标准大气等效地球半径 kRe ≈ 8495 km（k = 4/3）');
  assert.equal(segs4.filter((s) => s.type === 'math').length, 2);
  assert.match(segs4.filter((s) => s.type === 'math')[0].value, /k R_\{e\} \\approx 8495/);
});

test('plainMathToTex escapes % and converts GB/T 3102.11 cleanly', () => {
  const tex = plainMathToTex('η_tot ≥ 80%');
  assert.ok(tex.includes('\\%'));
  const html = katex.renderToString(normalizeGbTex(tex), { throwOnError: true, strict: false });
  assert.ok(html.includes('katex'));
});

test('handles audit edge cases: integral/primes, ^(...), σₘᵢₙ, ṽ_p/c, L/λ, F/D, |F|²=..., and section-ref prefixes', () => {
  // Ch02 S1 integral header
  const s1 = mathSegmentsOf('滞后势相位钟阵列 · A(r) = (μ/4π) ∫ J e^(−jkR)/R dV′');
  assert.equal(s1.length, 1);
  assert.match(s1[0], /\\int.*e\^\{-jkR\}.*\\mathrm\{d\}V'/);

  // Ch03 |F|²=0.500
  const s3 = mathSegmentsOf('30° → -3.01 dBc (|F|²=0.500)');
  assert.equal(s3.length, 1);
  assert.match(s3[0], /\|F\|\^\{2\}=0\.500/);

  // Ch04 binary ratio L / λ
  const s4 = mathSegmentsOf('振子全长 L / λ（也可直接拖动左图导线端点）');
  assert.equal(s4.length, 1);
  assert.match(s4[0], /L\s*\/\s*\\lambda/);

  // Ch06 exp(-jkx′u₀) and F/D, F/Da
  const s6a = mathSegmentsOf('给口径相位加上线性倾斜 exp(-jkx′u₀)，远场方向图会怎样？');
  assert.equal(s6a.length, 1);
  assert.match(s6a[0], /\\exp\(-jkx'u_\{0\}\)/);
  const s6b = mathSegmentsOf('焦径比 F/D 与 F/Da 决定边缘张角。');
  assert.equal(s6b.length, 2);

  // Ch08 σ₁ / σₘᵢₙ and ṽ_p / c
  const s8a = mathSegmentsOf('条件数 σ₁ / σₘᵢₙ');
  assert.equal(s8a.length, 1);
  assert.match(s8a[0], /\\sigma_\{1\}\s*\/\s*\\sigma_\{\\min\s*\}/);
  const s8b = mathSegmentsOf('数值相速比 ṽ_p / c');
  assert.equal(s8b.length, 1);
  assert.match(s8b[0], /\\tilde\{v\}_p\s*\/\s*c/);

  // Ch10 leading section number stays separated from formula
  const s10Segs = splitInlineMath('↩ 9.2 k_e = 4/3 的出处');
  assert.equal(s10Segs[0].type, 'text');
  assert.equal(s10Segs[0].value, '↩ 9.2 ');
  assert.equal(s10Segs[1].type, 'math');
  assert.equal(s10Segs[1].raw, 'k_e = 4/3');

  // Ch12 EchoBadge chips
  assert.equal(mathSegmentsOf('↩ 9.4 双径 d⁴ 律').length, 1);
  assert.equal(mathSegmentsOf('↩ 8.1 J₀ 相关与分集').length, 1);
});

test('corpus-wide validation: ALL string literals across ch01Data..ch12Data & bookCatalog parse with 0 KaTeX errors', () => {
  const dataFiles = fs
    .readdirSync('src/data')
    .filter((f) => f.endsWith('.ts') && !f.endsWith('.test.ts'))
    .map((f) => `src/data/${f}`);

  let totalMathSegments = 0;
  let totalStrings = 0;

  for (const file of dataFiles) {
    const content = fs.readFileSync(file, 'utf8');
    // Extract single-quoted string literals that contain CJK characters (prose/descriptions)
    const strRe = /'((?:[^'\\]|\\.)*)'/g;
    let m: RegExpExecArray | null;
    while ((m = strRe.exec(content)) !== null) {
      const val = m[1];
      if (!/[\u4e00-\u9fff]/.test(val)) continue;
      // Skip explicit TeX strings (contain \frac, \T{, \begin, \mathbf, etc.)
      if (/\\(?:frac|T\{|begin|mathbf|boldsymbol|mathrm|quad|left|right)/.test(val)) continue;
      totalStrings++;
      const segs = splitInlineMath(val);
      for (const seg of segs) {
        if (seg.type === 'math') {
          totalMathSegments++;
          // Verify strict KaTeX rendering succeeds with throwOnError: true
          assert.doesNotThrow(() => {
            katex.renderToString(normalizeGbTex(seg.value), {
              displayMode: false,
              throwOnError: true,
              strict: false,
            });
          }, `KaTeX failed in ${file} on raw="${seg.raw}" -> tex="${seg.value}"`);
        }
      }
    }
  }

  assert.ok(totalStrings > 500, `Expected >500 CJK strings in data files, saw ${totalStrings}`);
  assert.ok(
    totalMathSegments > 800,
    `Expected >800 extracted inline math segments across the 12 chapters, saw ${totalMathSegments}`,
  );
});
