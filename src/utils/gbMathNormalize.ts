/**
 * GB/T 3101 & GB/T 3102.11 (ISO 80000-2) Mathematical Typography Normalizer
 *
 * Enforces Chinese National Publishing Standards for scientific/EE textbooks:
 *  1. Mathematical constants Euler's e and imaginary unit j -> upright \mathrm{e}, \mathrm{j}
 *     (while keeping physical constant electron charge e and loop index j italic).
 *  2. Differential operator d (dx, dy, dr, dt, d\theta, d\Omega, ...) -> upright \mathrm{d}
 *     (while keeping geometric spacing variable d italic).
 *  3. Vectors and matrices (\mathbf{E}, \mathbf H, ...) -> bold italic \boldsymbol{E}, \boldsymbol{H}
 *     (keeping numeric \mathbf{0}, \mathbf{1} upright bold).
 *  4. Matrix transpose / Hermitian superscripts (^T, ^H) -> upright ^{\mathrm{T}}, ^{\mathrm{H}}.
 *  5. Descriptive / non-variable subscripts (P_t, P_r, R_r, k_B, m_e, _{eff}, _{rad}, ...) -> upright _{\mathrm{...}}
 *     (while preserving coordinate/variable/index subscripts E_\theta, E_r, a_n, P_i, \sigma_\tau italic).
 *  6. Units and multi-letter acronyms (dBi, GHz, MHz, AF, HPBW, VSWR, MUF, ...) -> upright \mathrm{...}.
 */

const DESCRIPTIVE_MULTI_SUBSCRIPTS = new Set([
  'eff', 'rad', 'max', 'min', 'avg', 'rms', 'ff', 'nf', 'in', 'out',
  'ant', 'sky', 'sys', 'iso', 'inc', 'ref', 'refl', 'los', 'nlos', 'LOS', 'NLOS',
  'pol', 'tx', 'rx', 'TX', 'RX', 'tot', 'ohm', 'bp', 'BP', 'hp', 'HP',
  'fn', 'FN', 'sl', 'SL', 'fb', 'FB', 'oc', 'sc', 'eq', 'th', 'el', 'az',
  'sw', 'pl', 'fs', 'gr', 'gnd', 'rain', 'gas', 'cloud', 'atmo', 'iono',
  'sat', 'ch', 'be', 'opt', 'crit', 'cut', 'res', 'int', 'ext', 'mut',
  'self', 'dir', 'diff', 'dip', 'pat', 'arr', 'ap', 'sub', 'feed', 'load',
  'src', 'tar', 'jam', 'oF2', 'oE', 'oF1', 'mF2', 'MUF', 'LUF', 'AWGN',
  'MRC', 'EGC', 'SC', 'RIS', 'MIMO', 'SISO', 'ULA', 'UPA', 'dB', 'db',
  'TE', 'TM', 'TEM', 'hpbw', 'sll', 'bw', 'BW', 'co', 'xp', 'cp', 'lp',
  'scan', 'taper', 'spill', 'illum', 'block', 'loss', 'noise', 'free',
  'path', 'shadow', 'fade', 'coh', 'sync', 'open', 'short', 'min', 'max',
  'NF', 'FF', 'SL', 'ML', 'GL', 'AF', 'EF', 'AR', 'PLF', 'ECC', 'SNR',
]);

// Unambiguous (physical quantity stem -> descriptive single-letter subscripts)
const STEM_SINGLE_SUBSCRIPTS: Record<string, Set<string>> = {
  P: new Set(['t', 'r', 'd', 'e', 's', 'a', 'l', 'L', 'A']),
  G: new Set(['t', 'r', 'e', 'a', 'p', 'd', 's']),
  h: new Set(['t', 'r', 'e', 'b', 'm', 'g', 's']),
  d: new Set(['b', 'e', 'f', 'p', 's']),
  R: new Set(['r', 'e', 'L', 's', 'l', 'a', 'c', 'p', 'g', 'f', 'd', 'm', 'A']),
  Z: new Set(['L', 'a', 'c', 's', 'g', 'p', 'f', 'm', 'A']),
  X: new Set(['a', 'L', 'c', 's', 'p', 'm', 'A']),
  A: new Set(['e', 'p', 'a', 'r', 't']),
  E: new Set(['a', 's']), // keep E_r, E_x, E_y, E_z, E_\theta, E_\phi, E_i italic!
  f: new Set(['e', 'p', 'c', 'D', 'r', 'g', 'L', 'H', 'u', 'l', 's', 'd', 'b', 'm']),
  k: new Set(['B', 'e', 'c', 'g', 'd', 'p']), // keep k_x, k_y, k_z italic!
  m: new Set(['e', 'p']),
  N: new Set(['e', 'p', 's', 'a', 't', 'r', 'f']),
  B: new Set(['c', 's', 'n', 'p', 'e']),
  T: new Set(['c', 'A', 'a', 's', 'e', 'p', 'g', 'b', 'r', 't', 'f', 'd']),
  v: new Set(['p', 'g', 'c', 's', 'e']),
  L: new Set(['p', 's', 'a', 'e', 'c', 'f', 'd', 't', 'r', 'g', 'b']),
  W: new Set(['e', 'm', 's', 'p', 'a', 'r']),
  M: new Set(['s', 'e', 't', 'r']),
  J: new Set(['s', 'e', 't', 'r']),
  I: new Set(['m', 's', 'e', 'a', 't', 'r', 'p']),
  V: new Set(['m', 's', 'e', 'a', 't', 'r', 'p', 'L']),
  q: new Set(['e']),
  a: new Set(['e', 'p', 'r', 't']),
  D: new Set(['e', 'a', 'p', 'r', 't', 's']),
  Q: new Set(['r', 'c', 'd', 't', 'a', 's', 'u', 'L']),
  '\\gamma': new Set(['R', 'g', 'c', 'o', 'w']),
  '\\alpha': new Set(['R', 'g', 'c', 'd', 'e', 't']),
  '\\varepsilon': new Set(['r', 'e', 's', 'c', 'd', 'a']),
  '\\epsilon': new Set(['r', 'e', 's', 'c', 'd', 'a']),
  '\\mu': new Set(['r', 'e', 's']),
  '\\eta': new Set(['a', 'r', 't', 'p', 's', 'b', 'c', 'e', 'd', 'l', 'm']),
  '\\theta': new Set(['B', 'c', 's', 'g', 'h', 'p', 'e', 'r', 't', 'i', 'd']),
  '\\phi': new Set(['c', 's', 'g', 'h', 'p', 'e']),
  '\\sigma': new Set(['c', 's', 'd', 'e', 'r', 'p', 'a']), // keep \sigma_\tau, \sigma_i italic!
  '\\Gamma': new Set(['H', 'V', 'L', 's', 'g', 'p', 'e', 'a']),
};

const UPRIGHT_ACRONYMS_AND_UNITS = [
  'HPBW', 'FNBW', 'VSWR', 'FSPL', 'SINR', 'EIRP', 'MIMO', 'SISO', 'MVDR', 'AWGN',
  'SLL', 'PLF', 'ECC', 'MUF', 'LUF', 'SNR', 'BER', 'RIS', 'SVD', 'LMS', 'MRC', 'EGC',
  'AF', 'AR', 'dBi', 'dBm', 'dBW', 'dB', 'GHz', 'MHz', 'kHz', 'Hz', 'km', 'mm', 'cm', 'ns',
];

const ACRONYM_RE = new RegExp(
  `(?<![\\\\A-Za-z_])(${UPRIGHT_ACRONYMS_AND_UNITS.join('|')})(?![A-Za-z])`,
  'g',
);

interface ProtectedChunk {
  placeholder: string;
  content: string;
}

/**
 * Temporarily mask braced commands whose interior must stay untouched (\text, \mathrm, \operatorname, \htmlClass, \T tag).
 */
function maskCommandArgs(
  input: string,
  commands: string[],
  store: ProtectedChunk[],
): string {
  let out = '';
  let i = 0;
  while (i < input.length) {
    let matchedCmd: string | null = null;
    for (const cmd of commands) {
      if (input.startsWith(cmd, i)) {
        const after = input[i + cmd.length];
        if (after === '{') {
          matchedCmd = cmd;
          break;
        }
      }
    }
    if (matchedCmd) {
      const braceStart = i + matchedCmd.length;
      let depth = 0;
      let j = braceStart;
      for (; j < input.length; j++) {
        if (input[j] === '{') depth++;
        else if (input[j] === '}') {
          depth--;
          if (depth === 0) break;
        }
      }
      if (depth === 0) {
        const full = input.slice(i, j + 1);
        const placeholder = `@@GBMASK${store.length}@@`;
        store.push({ placeholder, content: full });
        out += placeholder;
        i = j + 1;
        continue;
      }
    }
    out += input[i];
    i++;
  }
  return out;
}

/**
 * Normalize a math TeX expression (already free of \text / \mathrm blocks) to GB/T 3102.11.
 */
function normalizeMathFragment(frag: string): string {
  let s = frag;

  // 1. Vectors & matrices: \mathbf{E} or \mathbf E -> \boldsymbol{E} (bold italic per GB/T 3102.11)
  // Keep numeric constants \mathbf{0}, \mathbf{1} upright bold.
  s = s.replace(/\\mathbf\{([A-Za-z])\}/g, '\\boldsymbol{$1}');
  s = s.replace(/\\mathbf\s+([A-Za-z])(?![A-Za-z])/g, '\\boldsymbol{$1}');

  // 2. Euler's constant e before exponent: e^{...} or e^-... -> \mathrm{e}^...
  s = s.replace(/(?<![\\A-Za-z_])e(?=\^)/g, '\\mathrm{e}');

  // 3. Imaginary unit j in electrical engineering expressions -> \mathrm{j}
  //    Matches j followed by \omega, \psi, \beta, \phi, \theta, \pi, k (e.g. jkr, jkd, jk_0), 2\pi, X, \eta, \Delta, or (
  s = s.replace(
    /(?<![\\A-Za-z_])j(?=(\\omega|\\psi|\\beta|\\phi|\\theta|\\pi|\\eta|\\Delta|k(?=[rdLzxya0-9_\s\\\(\)\[\]\+\-\^\}\'\,\.\|]|$)|2\\pi|X(?![a-z])|\())/g,
    '\\mathrm{j}',
  );
  //    Matches +j, -j, \pm j followed by number or variable like +j42.5, -j X
  s = s.replace(
    /([+\-]|\\pm|\\mp)\s*j(?=\s*(?:\d|\\?[A-Z]))/g,
    '$1\\mathrm{j}',
  );
  //    Matches j inside denominator /j) or (jkr) already handled above, plus standalone 1/(j\omega)
  s = s.replace(/(\/|\()\s*j(?=\s*\\?(?:omega|k|X|2))/g, '$1\\mathrm{j}');

  // 4. Differential operator d -> \mathrm{d}
  //    Case 4a: Derivative fractions \frac{d...}{d...}
  s = s.replace(
    /\\frac\{d(\\[a-zA-Z]+|[A-Za-z]|(?=\}))\}\{d(\\[a-zA-Z]+|[A-Za-z])\}/g,
    '\\frac{\\mathrm{d}$1}{\\mathrm{d}$2}',
  );
  //    Case 4b: Integration differentials after \, or \; or \  or space or directly paired dx'dy'
  s = s.replace(
    /(?<=\\,|\\;|\\ |\s|\})d((?:\\theta|\\phi|\\psi|\\Omega|\\omega|\\tau|\\ell|[xyzrtuvlSVA])'?)(?![A-Za-z])/g,
    '\\mathrm{d}$1',
  );
  //    Case 4c: Adjacent differentials like dx'dy' -> \mathrm{d}x'\,\mathrm{d}y'
  s = s.replace(
    /(\\mathrm\{d\}[xyzrtuv]'?)d([xyzrtuv]'?)(?![A-Za-z])/g,
    '$1\\,\\mathrm{d}$2',
  );

  // 5. Matrix transpose ^T / ^{T} and Hermitian ^H / ^{H} -> ^{\mathrm{T}}, ^{\mathrm{H}}
  s = s.replace(
    /(?<=[\}\)\]]|[A-Z])(?:\^\{([TH])\}|\^([TH]))(?![A-Za-z])/g,
    (_m, g1: string | undefined, g2: string | undefined) => `^{\\mathrm{${g1 ?? g2}}}`,
  );

  // 6. Descriptive multi-letter subscripts _{eff} -> _{\mathrm{eff}}
  s = s.replace(/_\{([A-Za-z][A-Za-z0-9]{1,7})\}/g, (match, sub: string) => {
    if (DESCRIPTIVE_MULTI_SUBSCRIPTS.has(sub)) {
      return `_{\\mathrm{${sub}}}`;
    }
    return match;
  });

  // 7. Unambiguous stem + single-letter descriptive subscript: P_t, R_r, k_B, m_e, \varepsilon_r, \boldsymbol{M}_s ...
  s = s.replace(
    /(\\boldsymbol\{([A-Za-z])\}|\\(?:gamma|alpha|varepsilon|epsilon|mu|eta|theta|phi|sigma|Gamma)|(?<![\\A-Za-z])[A-Za-z])(?:_\{([A-Za-z])\}|_([A-Za-z]))(?![A-Za-z0-9])/g,
    (match, stem: string, boldLetter: string | undefined, g1: string | undefined, g2: string | undefined) => {
      const sub = g1 ?? g2 ?? '';
      const key = boldLetter ?? stem;
      const allowed = STEM_SINGLE_SUBSCRIPTS[key];
      if (allowed && allowed.has(sub)) {
        return `${stem}_{\\mathrm{${sub}}}`;
      }
      return match;
    },
  );

  // 8. Multi-letter engineering acronyms & units in math mode -> \mathrm{...}
  s = s.replace(ACRONYM_RE, '\\mathrm{$1}');

  return s;
}

/**
 * Normalize a KaTeX / Spec-DSL TeX string to GB/T 3102.11 upright/italic conventions.
 * Preserves \text{...}, \mathrm{...}, \operatorname{...}, \htmlClass{...}, and \T{token} names.
 */
export function normalizeGbTex(tex: string): string {
  if (!tex || typeof tex !== 'string') return tex;
  const store: ProtectedChunk[] = [];

  // Protect \T{tagName} first (only its first braced tag argument, NOT its second math argument!)
  let masked = tex.replace(/\\T\{([^{}]+)\}/g, (m) => {
    const placeholder = `@@GBMASK${store.length}@@`;
    store.push({ placeholder, content: m });
    return placeholder;
  });

  // Protect \text{...}, \mathrm{...}, \operatorname{...}, \htmlClass{...}
  masked = maskCommandArgs(
    masked,
    ['\\text', '\\mathrm', '\\operatorname', '\\htmlClass', '\\textbf', '\\texttt'],
    store,
  );

  let normalized = normalizeMathFragment(masked);

  // Restore protected chunks in reverse order
  for (let idx = store.length - 1; idx >= 0; idx--) {
    normalized = normalized.replace(store[idx].placeholder, () => store[idx].content);
  }
  return normalized;
}
