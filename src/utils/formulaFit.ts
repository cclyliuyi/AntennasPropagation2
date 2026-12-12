/**
 * Pure deterministic LaTeX display-formula line-breaking & visual-width estimator.
 * Prevents long textbook equations from overflowing horizontally or colliding with
 * right-aligned equation numbers, while strictly preserving mathematical semantics
 * and never splitting inside fractions, braces, environments, or \left...\right pairs.
 */

const CJK_RE = /[\u3400-\u9FFF\uF900-\uFAFF\u3000-\u303F\uFF00-\uFFEF]/;

interface TopLevelToken {
  index: number;
  length: number;
  text: string;
}

/**
 * Strip \T{tag}{expr} wrappers (used for semantic color tokens) so width estimation
 * measures only the rendered mathematical expression.
 */
function unwrapSemanticMacros(tex: string): string {
  let out = '';
  let i = 0;
  while (i < tex.length) {
    if (tex.startsWith('\\T{', i)) {
      const closeTag = tex.indexOf('}', i + 3);
      if (closeTag !== -1 && tex[closeTag + 1] === '{') {
        // Find matching closing brace for the expression argument
        let depth = 1;
        let j = closeTag + 2;
        while (j < tex.length && depth > 0) {
          if (tex[j] === '\\') {
            j += 2;
            continue;
          }
          if (tex[j] === '{') depth++;
          else if (tex[j] === '}') depth--;
          j++;
        }
        if (depth === 0) {
          out += unwrapSemanticMacros(tex.slice(closeTag + 2, j - 1));
          i = j;
          continue;
        }
      }
    }
    out += tex[i];
    i++;
  }
  return out;
}

function readBracedGroup(tex: string, start: number): { content: string; end: number } | null {
  if (tex[start] !== '{') return null;
  let depth = 1;
  let i = start + 1;
  while (i < tex.length && depth > 0) {
    if (tex[i] === '\\') {
      i += 2;
      continue;
    }
    if (tex[i] === '{') depth++;
    else if (tex[i] === '}') depth--;
    i++;
  }
  if (depth !== 0) return null;
  return { content: tex.slice(start + 1, i - 1), end: i };
}

/**
 * Estimates horizontal visual width in approximate Latin em-character units.
 */
export function estimateTexVisualWidth(rawTex: string): number {
  const tex = unwrapSemanticMacros(rawTex);
  let width = 0;
  let i = 0;

  while (i < tex.length) {
    const ch = tex[i];

    if (ch === '\\') {
      // Escaped single symbol like \, \; \! \  \{ \}
      if (i + 1 < tex.length && !/[a-zA-Z]/.test(tex[i + 1])) {
        const sym = tex[i + 1];
        if (sym === '!' || sym === ' ') width += sym === '!' ? 0 : 0.6;
        else if (sym === ',' || sym === ':') width += 0.35;
        else if (sym === ';') width += 0.55;
        else width += 0.9;
        i += 2;
        continue;
      }

      // Control word
      let j = i + 1;
      while (j < tex.length && /[a-zA-Z]/.test(tex[j])) j++;
      const cmd = tex.slice(i + 1, j);
      i = j;

      if (cmd === 'frac' || cmd === 'dfrac' || cmd === 'tfrac') {
        while (i < tex.length && tex[i] === ' ') i++;
        const num = readBracedGroup(tex, i);
        if (num) {
          i = num.end;
          while (i < tex.length && tex[i] === ' ') i++;
          const den = readBracedGroup(tex, i);
          if (den) {
            i = den.end;
            const scale = cmd === 'tfrac' ? 0.72 : 0.92;
            width += Math.max(estimateTexVisualWidth(num.content), estimateTexVisualWidth(den.content)) * scale + 1.1;
            continue;
          }
        }
        width += 2;
        continue;
      }

      if (cmd === 'qquad') {
        width += 3.8;
        continue;
      }
      if (cmd === 'quad') {
        width += 2.0;
        continue;
      }
      if (
        cmd === 'left' ||
        cmd === 'right' ||
        cmd === 'big' ||
        cmd === 'Big' ||
        cmd === 'bigg' ||
        cmd === 'Bigg' ||
        cmd === 'bigl' ||
        cmd === 'bigr' ||
        cmd === 'Bigl' ||
        cmd === 'Bigr' ||
        cmd === 'mathrm' ||
        cmd === 'mathbf' ||
        cmd === 'boldsymbol' ||
        cmd === 'mathit' ||
        cmd === 'mathcal' ||
        cmd === 'operatorname' ||
        cmd === 'text' ||
        cmd === 'boxed' ||
        cmd === 'displaystyle' ||
        cmd === 'textstyle' ||
        cmd === 'hat' ||
        cmd === 'bar' ||
        cmd === 'tilde' ||
        cmd === 'vec' ||
        cmd === 'dot' ||
        cmd === 'ddot' ||
        cmd === 'overline' ||
        cmd === 'underline' ||
        cmd === 'sqrt' ||
        cmd === 'limits'
      ) {
        if (cmd === 'sqrt') width += 1.2;
        if (cmd === 'boxed') width += 1.4;
        continue;
      }

      if (
        cmd === 'sin' ||
        cmd === 'cos' ||
        cmd === 'tan' ||
        cmd === 'sec' ||
        cmd === 'csc' ||
        cmd === 'cot' ||
        cmd === 'log' ||
        cmd === 'exp' ||
        cmd === 'max' ||
        cmd === 'min' ||
        cmd === 'arg' ||
        cmd === 'det' ||
        cmd === 'Re' ||
        cmd === 'Im'
      ) {
        width += cmd.length * 0.85 + 0.3;
        continue;
      }
      if (cmd === 'ln') {
        width += 1.8;
        continue;
      }
      if (cmd === 'Rightarrow' || cmd === 'Leftarrow' || cmd === 'implies' || cmd === 'iff' || cmd === 'Longleftrightarrow') {
        width += 2.8;
        continue;
      }
      if (cmd === 'approx' || cmd === 'equiv' || cmd === 'times' || cmd === 'cdot' || cmd === 'pm' || cmd === 'mp' || cmd === 'le' || cmd === 'ge' || cmd === 'neq' || cmd === 'sim') {
        width += 1.9;
        continue;
      }
      if (cmd === 'int' || cmd === 'iint' || cmd === 'iiint' || cmd === 'oint' || cmd === 'sum' || cmd === 'prod') {
        width += 2.2;
        continue;
      }
      if (cmd === 'partial' || cmd === 'nabla' || cmd === 'infty' || cmd === 'ell') {
        width += 1.1;
        continue;
      }
      if (cmd === 'begin' || cmd === 'end') {
        const grp = readBracedGroup(tex, i);
        if (grp) i = grp.end;
        continue;
      }

      // Greek letters and other single-glyph symbols
      width += 1.05;
      continue;
    }

    if (ch === '{' || ch === '}' || ch === '&') {
      i++;
      continue;
    }

    if (ch === '_' || ch === '^') {
      i++;
      if (i < tex.length && tex[i] === '{') {
        const grp = readBracedGroup(tex, i);
        if (grp) {
          width += estimateTexVisualWidth(grp.content) * 0.62;
          i = grp.end;
          continue;
        }
      } else if (i < tex.length) {
        width += 0.62;
        i++;
        continue;
      }
      continue;
    }

    if (ch === ' ' || ch === '\n' || ch === '\t') {
      width += 0.2;
      i++;
      continue;
    }

    if (ch === '=' || ch === '+' || ch === '-' || ch === '<' || ch === '>') {
      width += 1.7;
      i++;
      continue;
    }

    if (CJK_RE.test(ch)) {
      width += 1.75;
    } else {
      width += 0.92;
    }
    i++;
  }

  return Math.round(width * 10) / 10;
}

/**
 * Scans `tex` and invokes `matchAt(tex, i)` ONLY at top-level positions
 * (brace depth === 0, environment depth === 0, \left...\right depth === 0).
 */
function findTopLevelTokens(
  tex: string,
  matchAt: (str: string, i: number) => number,
): TopLevelToken[] {
  const tokens: TopLevelToken[] = [];
  let braceDepth = 0;
  let envDepth = 0;
  let leftRightDepth = 0;
  let i = 0;

  while (i < tex.length) {
    const ch = tex[i];

    // Check top-level match BEFORE consuming
    if (braceDepth === 0 && envDepth === 0 && leftRightDepth === 0) {
      const len = matchAt(tex, i);
      if (len > 0) {
        tokens.push({ index: i, length: len, text: tex.slice(i, i + len) });
        i += len;
        continue;
      }
    }

    if (ch === '\\') {
      if (tex.startsWith('\\begin{', i)) {
        const endBrace = tex.indexOf('}', i + 7);
        if (endBrace !== -1) {
          envDepth++;
          i = endBrace + 1;
          continue;
        }
      }
      if (tex.startsWith('\\end{', i)) {
        const endBrace = tex.indexOf('}', i + 5);
        if (endBrace !== -1) {
          envDepth = Math.max(0, envDepth - 1);
          i = endBrace + 1;
          continue;
        }
      }
      if (tex.startsWith('\\left', i) && !/[a-zA-Z]/.test(tex[i + 5] ?? '')) {
        leftRightDepth++;
        i += 5;
        continue;
      }
      if (tex.startsWith('\\right', i) && !/[a-zA-Z]/.test(tex[i + 6] ?? '')) {
        leftRightDepth = Math.max(0, leftRightDepth - 1);
        i += 6;
        continue;
      }
      // Skip control word or escaped char
      if (i + 1 < tex.length && /[a-zA-Z]/.test(tex[i + 1])) {
        let j = i + 1;
        while (j < tex.length && /[a-zA-Z]/.test(tex[j])) j++;
        i = j;
      } else {
        i += 2;
      }
      continue;
    }

    if (ch === '{') braceDepth++;
    else if (ch === '}') braceDepth = Math.max(0, braceDepth - 1);
    i++;
  }

  return tokens;
}

const RELATION_CMDS = [
  '\\Longleftrightarrow',
  '\\Leftrightarrow',
  '\\Rightarrow',
  '\\implies',
  '\\approx',
  '\\equiv',
  '\\iff',
  '\\propto',
  '\\sim',
  '\\le',
  '\\ge',
  '\\leq',
  '\\geq',
];

function matchTopLevelRelation(str: string, i: number): number {
  if (str[i] === '=') return 1;
  if (str[i] === '\\') {
    for (const cmd of RELATION_CMDS) {
      if (str.startsWith(cmd, i) && !/[a-zA-Z]/.test(str[i + cmd.length] ?? '')) {
        return cmd.length;
      }
    }
  }
  return 0;
}

function matchClauseSeparator(str: string, i: number): number {
  if (str.startsWith('\\qquad', i) && !/[a-zA-Z]/.test(str[i + 6] ?? '')) return 6;
  if (str.startsWith(',\\quad', i) && !/[a-zA-Z]/.test(str[i + 6] ?? '')) return 6;
  if (str.startsWith(', \\quad', i) && !/[a-zA-Z]/.test(str[i + 7] ?? '')) return 7;
  if (str.startsWith(';\\quad', i) && !/[a-zA-Z]/.test(str[i + 6] ?? '')) return 6;
  if (str.startsWith('\\quad', i) && !/[a-zA-Z]/.test(str[i + 5] ?? '')) return 5;
  return 0;
}

function matchTopLevelAddSub(str: string, i: number): number {
  const ch = str[i];
  if (ch !== '+' && ch !== '-') return 0;
  // Ignore leading sign or unary sign right after =, (, [, {, ,, or relation
  const prev = str.slice(0, i).trimEnd();
  if (!prev) return 0;
  const last = prev[prev.length - 1];
  if (last === '=' || last === '(' || last === '[' || last === '{' || last === ',' || last === '^' || last === '_') {
    return 0;
  }
  return 1;
}

function isWholeEnvWrapped(tex: string): boolean {
  const t = tex.trim();
  const m = t.match(/^\\begin\{([a-zA-Z*]+)\}/);
  if (!m) return false;
  const envName = m[1];
  return t.endsWith(`\\end{${envName}}`);
}

function splitByTokens(tex: string, tokens: TopLevelToken[]): string[] {
  const parts: string[] = [];
  let start = 0;
  for (const tok of tokens) {
    parts.push(tex.slice(start, tok.index).trim());
    start = tok.index + tok.length;
  }
  parts.push(tex.slice(start).trim());
  return parts.filter(Boolean);
}

/**
 * Formats long display-mode LaTeX strings into balanced multi-line `gathered` or `aligned`
 * expressions so textbook equations remain legible without horizontal scrolling.
 */
export function formatDisplayFormulaTex(rawTex: string): string {
  const tex = rawTex.trim();
  if (!tex) return tex;

  // If the entire expression is already wrapped in an environment (aligned/array/cases/etc.), keep it intact
  if (isWholeEnvWrapped(tex)) {
    return tex;
  }

  // Rule 1: Side-by-side formula + \begin{array|bmatrix|pmatrix|cases} joined by \qquad / \quad
  const clauseSeps = findTopLevelTokens(tex, matchClauseSeparator);
  const hasBlockEnv = /\\begin\{(?:array|bmatrix|pmatrix|vmatrix|cases|matrix)\}/.test(tex);
  if (hasBlockEnv && clauseSeps.length > 0) {
    const parts = splitByTokens(tex, clauseSeps);
    if (parts.length >= 2) {
      return `\\begin{gathered}${parts.join(' \\\\[8pt] ')}\\end{gathered}`;
    }
  }

  // If already contains explicit top-level line breaks, preserve author layout
  if (tex.includes('\\\\')) {
    return tex;
  }

  const totalWidth = estimateTexVisualWidth(tex);
  if (totalWidth <= 46) {
    return tex;
  }

  // Rule 2: Multi-clause formulas separated by top-level \qquad (or ,\quad)
  const strongSeps = clauseSeps.filter((t) => t.text === '\\qquad' || t.text.startsWith(',') || t.text.startsWith(';'));
  if (strongSeps.length > 0 && totalWidth > 48) {
    const rawParts = splitByTokens(tex, strongSeps);
    if (rawParts.length >= 2) {
      // Greedily merge consecutive short parts so we don't strand tiny fragments
      const lines: string[] = [];
      let cur = rawParts[0];
      let curW = estimateTexVisualWidth(cur);
      for (let k = 1; k < rawParts.length; k++) {
        const next = rawParts[k];
        const nextW = estimateTexVisualWidth(next);
        if (curW + nextW + 3.5 <= 46) {
          cur = `${cur} \\qquad ${next}`;
          curW += nextW + 3.5;
        } else {
          lines.push(cur);
          cur = next;
          curW = nextW;
        }
      }
      lines.push(cur);
      if (lines.length >= 2) {
        return `\\begin{gathered}${lines.join(' \\\\[6pt] ')}\\end{gathered}`;
      }
    }
  }

  // Rule 3: Chained relations (A = B = C or A = B \approx C \Rightarrow D)
  const rels = findTopLevelTokens(tex, matchTopLevelRelation);
  if (rels.length >= 2 && totalWidth > 46) {
    const lhs = tex.slice(0, rels[0].index).trim();
    const segments: Array<{ op: string; rhs: string; w: number }> = [];
    for (let k = 0; k < rels.length; k++) {
      const op = rels[k].text;
      const start = rels[k].index + rels[k].length;
      const end = k + 1 < rels.length ? rels[k + 1].index : tex.length;
      const rhs = tex.slice(start, end).trim();
      segments.push({ op, rhs, w: estimateTexVisualWidth(rhs) + 2 });
    }

    const lhsW = estimateTexVisualWidth(lhs);
    const lines: string[] = [];
    let currentLine = `${lhs} &${segments[0].op} ${segments[0].rhs}`;
    let currentW = lhsW + segments[0].w;

    for (let k = 1; k < segments.length; k++) {
      const seg = segments[k];
      if (currentW + seg.w <= 46) {
        currentLine += ` ${seg.op} ${seg.rhs}`;
        currentW += seg.w;
      } else {
        lines.push(currentLine);
        currentLine = `&${seg.op} ${seg.rhs}`;
        currentW = lhsW * 0.35 + seg.w;
      }
    }
    lines.push(currentLine);

    if (lines.length >= 2) {
      return `\\begin{aligned}${lines.join(' \\\\[4pt] ')}\\end{aligned}`;
    }
  }

  // Rule 4: Single very long equation (LHS = term1 + term2 - term3)
  if (rels.length === 1 && totalWidth > 48) {
    const rel = rels[0];
    const lhs = tex.slice(0, rel.index).trim();
    const rhs = tex.slice(rel.index + rel.length).trim();
    const rhsOps = findTopLevelTokens(rhs, matchTopLevelAddSub);
    if (rhsOps.length >= 1) {
      const rhsW = estimateTexVisualWidth(rhs);
      let bestOp: TopLevelToken | null = null;
      let bestScore = Infinity;
      for (const op of rhsOps) {
        const leftW = estimateTexVisualWidth(rhs.slice(0, op.index));
        const rightW = rhsW - leftW;
        if (leftW < 10 || rightW < 10) continue;
        const balance = Math.abs(leftW - rightW);
        if (balance < bestScore) {
          bestScore = balance;
          bestOp = op;
        }
      }
      if (bestOp) {
        const part1 = rhs.slice(0, bestOp.index).trim();
        const part2 = rhs.slice(bestOp.index).trim();
        return `\\begin{aligned}${lhs} &${rel.text} ${part1} \\\\[4pt] &\\quad ${part2}\\end{aligned}`;
      }
    }
  }

  return tex;
}
