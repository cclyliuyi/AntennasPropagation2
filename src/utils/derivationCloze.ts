import type { DerivationSpec, DerivationStep } from '../data/ch01Data.ts';

export interface DerivationClozeOption {
  id: 'A' | 'B' | 'C';
  tex: string;
  isCorrect: boolean;
  reason: string;
}

export interface DerivationClozeChallenge {
  stepId: string;
  stepIndex: number;
  prompt: string;
  options: DerivationClozeOption[];
}

const CLOZE_STORAGE_KEY = 'em_book_deriv_cloze_v1';

interface DistractorCandidate {
  tex: string;
  reason: string;
}

/**
 * Deterministic string hash so option order is stable per (spec.id, step.id)
 * without re-shuffling on React re-renders.
 */
function stableHash(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

/**
 * Generate physically plausible mathematical distractors from a LaTeX expression
 * by applying domain-meaningful electromagnetic perturbations (sign flip in phase,
 * missing 4*pi / 2*pi, wrong power-law exponent, sin<->cos swap, etc.).
 */
function buildDomainDistractors(
  step: DerivationStep,
  allSteps: DerivationStep[],
): DistractorCandidate[] {
  const tex = step.tex;
  const out: DistractorCandidate[] = [];
  const seen = new Set<string>([tex.replace(/\s+/g, '')]);

  const tryAdd = (mutated: string, reason: string) => {
    const norm = mutated.replace(/\s+/g, '');
    if (!norm || seen.has(norm)) return;
    seen.add(norm);
    out.push({ tex: mutated, reason });
  };

  // 1. Outgoing vs incoming wave phase sign flip (-jkr <-> +jkr or -jk <-> +jk)
  if (/-\s*\\mathrm\{j\}k/.test(tex)) {
    tryAdd(
      tex.replace(/-\s*\\mathrm\{j\}k/, '+\\mathrm{j}k'),
      '注意时谐约定 e^{+jωt} 下向外行波的相位因子必须为 e^{-jkr}，此处正负号反了（对应向内汇聚波）。',
    );
  } else if (/-\s*j\s*k/.test(tex)) {
    tryAdd(
      tex.replace(/-\s*j\s*k/, '+jk'),
      '时谐约定 e^{+jωt} 下，向外传播的球面波应含负相位延迟 -jkr，而非 +jkr。',
    );
  }

  // 2. Inverse-square vs inverse-distance scaling (1/r <-> 1/r^2)
  if (/\\frac\{1\}\{r\^2\}/.test(tex)) {
    tryAdd(
      tex.replace(/\\frac\{1\}\{r\^2\}/, '\\frac{1}{r}'),
      '功率密度或静场项遵循 1/r² 衰减，而远场电场幅度才按 1/r 衰减，量纲与衰减阶次不匹配。',
    );
  } else if (/r\^2/.test(tex)) {
    tryAdd(
      tex.replace(/r\^2/, 'r'),
      '此处面积/球面扩散因子应与 r² 成正比（或反比），少了一次幂会破坏能量守恒量纲。',
    );
  }

  // 3. 4*pi solid angle factor perturbation
  if (/4\\pi/.test(tex)) {
    tryAdd(
      tex.replace(/4\\pi/, '2\\pi'),
      '全空间立体角为 4π sr（不是半球面的 2π sr），检查球面积分归一化系数。',
    );
  } else if (/2\\pi/.test(tex)) {
    tryAdd(
      tex.replace(/2\\pi/, '4\\pi'),
      '此处系数应为 2π 而非 4π，对照前一步积分或周期常数即可发现多出 2 倍因子。',
    );
  }

  // 4. sin <-> cos angular dependence swap
  if (/\\sin\\theta/.test(tex)) {
    tryAdd(
      tex.replace(/\\sin\\theta/, '\\cos\\theta'),
      '方向图角分布将 sinθ 与 cosθ 混淆：沿电流轴向（θ=0）应为零辐射而非最大辐射。',
    );
  } else if (/\\cos\\theta/.test(tex)) {
    tryAdd(
      tex.replace(/\\cos\\theta/, '\\sin\\theta'),
      '此处三角函数投影应为 cosθ，换成 sinθ 后在轴向与赤道面的极值位置会互换。',
    );
  }

  // 5. Log base or factor 10 vs 20 in dB formulas
  if (/10\s*\\lg|10\s*\\log/.test(tex)) {
    tryAdd(
      tex.replace(/10(\s*\\l(?:g|og))/, '20$1'),
      '功率比换算分贝使用 10 lg，场强/电压比才使用 20 lg，此处系数误用了 2 倍。',
    );
  } else if (/20\s*\\lg|20\s*\\log/.test(tex)) {
    tryAdd(
      tex.replace(/20(\s*\\l(?:g|og))/, '10$1'),
      '场强幅度或电压比换算分贝应使用 20 lg，用 10 lg 会少算一半 dB 数。',
    );
  }

  // 6. Square root drop or power perturbation (^2 -> ^3 or sqrt -> linear)
  if (/\\sqrt\{/.test(tex)) {
    tryAdd(
      tex.replace(/\\sqrt\{([^{}]+)\}/, '($1)'),
      '遗漏了根号运算，导致等号两侧物理量纲不再一致。',
    );
  }

  // 7. Sibling step formula from the same derivation (wrong step placement / premature jump)
  for (const other of allSteps) {
    if (out.length >= 2) break;
    if (other.id !== step.id && other.tex !== step.tex) {
      tryAdd(
        other.tex,
        '该式属于本推导的其他环节，直接放在当前步会跳过关键物理化简或前后因果倒置。',
      );
    }
  }

  // 8. Guaranteed generic algebraic fallback (sign flip on first + or -, or 1/2 factor)
  if (out.length < 2 && /\+/.test(tex)) {
    tryAdd(
      tex.replace(/\+/, '-'),
      '正负号取反，与原方程的叠加方向或边界条件相矛盾。',
    );
  }
  if (out.length < 2) {
    tryAdd(
      `\\frac{1}{2}\\left(${tex}\\right)`,
      '无故引入额外 1/2 系数，违背功率或场强归一化关系。',
    );
  }
  if (out.length < 2) {
    tryAdd(
      `2\\left(${tex}\\right)`,
      '无故引入额外 2 倍系数，破坏等式两侧守恒关系。',
    );
  }

  return out.slice(0, 2);
}

/**
 * Select 1–2 pivotal steps in a derivation (never step 0, preferring steps with
 * approximation notes, "why" notes, or final result steps) and build deterministic
 * 3-option active cloze challenges so readers actively do the derivation.
 */
export function buildDerivationClozeMap(
  spec: DerivationSpec,
  visibleSteps: DerivationStep[],
): Record<string, DerivationClozeChallenge> {
  const result: Record<string, DerivationClozeChallenge> = {};
  if (visibleSteps.length < 2) return result;

  // Score candidate steps (exclude step 0 so reader has starting premise, and exclude steps that already have a hand-crafted checkpoint)
  const scored = visibleSteps
    .map((step, idx) => {
      if (idx === 0 || step.checkpoint) return { step, idx, score: -1 };
      let score = 1;
      if (step.approx) score += 4;
      if (step.why) score += 3;
      if (idx === visibleSteps.length - 1) score += 2;
      if (idx === Math.floor(visibleSteps.length / 2)) score += 2;
      return { step, idx, score };
    })
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score || a.idx - b.idx);

  const maxBlanks = visibleSteps.length >= 4 ? 2 : 1;
  const chosen = scored.slice(0, maxBlanks).sort((a, b) => a.idx - b.idx);

  for (const { step, idx } of chosen) {
    const distractors = buildDomainDistractors(step, visibleSteps);
    if (distractors.length < 2) continue;

    const rawOptions: Array<{ tex: string; isCorrect: boolean; reason: string }> = [
      {
        tex: step.tex,
        isCorrect: true,
        reason: step.why
          ? `推导正确！关键依据：${step.why}`
          : `推导正确！该式与当前步物理说明（${step.narration.slice(0, 36)}…）及量纲完全吻合。`,
      },
      {
        tex: distractors[0].tex,
        isCorrect: false,
        reason: distractors[0].reason,
      },
      {
        tex: distractors[1].tex,
        isCorrect: false,
        reason: distractors[1].reason,
      },
    ];

    // Deterministic rotation based on (spec.id, step.id)
    const shift = stableHash(`${spec.id}:${step.id}`) % 3;
    const rotated = [
      rawOptions[(0 + shift) % 3],
      rawOptions[(1 + shift) % 3],
      rawOptions[(2 + shift) % 3],
    ];
    const letters: Array<'A' | 'B' | 'C'> = ['A', 'B', 'C'];

    const prompt = step.approx
      ? `第 ${idx + 1} 步堵点填空：引入 ${step.approx.id} 近似（略去 ${step.approx.drop}）后，正确的化简结果是哪一项？`
      : `第 ${idx + 1} 步堵点填空：承接上一步推导，请根据物理量纲与符号约定选出本步正确表达式：`;

    result[step.id] = {
      stepId: step.id,
      stepIndex: idx,
      prompt,
      options: rotated.map((opt, i) => ({
        id: letters[i],
        tex: opt.tex,
        isCorrect: opt.isCorrect,
        reason: opt.reason,
      })),
    };
  }

  return result;
}

export function loadSolvedClozeIds(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(CLOZE_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export function saveSolvedClozeId(key: string): string[] {
  const prev = loadSolvedClozeIds();
  if (prev.includes(key)) return prev;
  const next = [...prev, key];
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(CLOZE_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore storage quota
    }
  }
  return next;
}
