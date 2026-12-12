import katex from 'katex';
import { normalizeGbTex } from './gbMathNormalize.ts';

export interface MathSegment {
  type: 'text' | 'math';
  value: string;
  /** Original raw substring (present on math segments for debugging/testing) */
  raw?: string;
}

const GREEK_TO_TEX: Record<string, string> = {
  Γ: '\\Gamma',
  Δ: '\\Delta',
  Σ: '\\Sigma',
  Φ: '\\Phi',
  Ψ: '\\Psi',
  Ω: '\\Omega',
  α: '\\alpha',
  β: '\\beta',
  γ: '\\gamma',
  δ: '\\delta',
  ε: '\\varepsilon',
  ζ: '\\zeta',
  η: '\\eta',
  θ: '\\theta',
  ϑ: '\\vartheta',
  κ: '\\kappa',
  λ: '\\lambda',
  μ: '\\mu',
  ν: '\\nu',
  ξ: '\\xi',
  π: '\\pi',
  ρ: '\\rho',
  σ: '\\sigma',
  τ: '\\tau',
  φ: '\\phi',
  χ: '\\chi',
  ψ: '\\psi',
  ω: '\\omega',
  ℓ: '\\ell',
};

const SUPERSCRIPT_MAP: Record<string, string> = {
  '⁰': '0',
  '¹': '1',
  '²': '2',
  '³': '3',
  '⁴': '4',
  '⁵': '5',
  '⁶': '6',
  '⁷': '7',
  '⁸': '8',
  '⁹': '9',
  '⁻': '-',
  '⁺': '+',
  'ⁿ': 'n',
};

const SUBSCRIPT_MAP: Record<string, string> = {
  '₀': '0',
  '₁': '1',
  '₂': '2',
  '₃': '3',
  '₄': '4',
  '₅': '5',
  '₆': '6',
  '₇': '7',
  '₈': '8',
  '₉': '9',
  '₊': '+',
  '₋': '-',
  'ₐ': 'a',
  'ₑ': 'e',
  'ᵢ': 'i',
  'ⱼ': 'j',
  'ₖ': 'k',
  'ₘ': 'm',
  'ₙ': 'n',
  'ₒ': 'o',
  'ₚ': 'p',
  'ᵣ': 'r',
  'ₛ': 's',
  'ₜ': 't',
  'ₓ': 'x',
};

const SUP_CHARS = '⁰¹²³⁴⁵⁶⁷⁸⁹⁻⁺ⁿ';
const SUB_CHARS = '₀₁₂₃₄₅₆₇₈₉₊₋ₐₑᵢⱼₖₘₙₒₚᵣₛₜₓ';
const GREEK_CHARS = 'ΓΔΣΦΨΩαβγδεζηθϑκλμνξπρστφχψωℓ';
const MATH_OPS = '=≈≠≡≤≥≪≫≲≳∝~<>±∓×÷·→←↔⇒⇔∈∂∇∫∬∮∑∏√∛∠⊥⊗⊙';

const SUP_SUB_CHAR_RE = new RegExp(`[${SUP_CHARS}${SUB_CHARS}]`);
const GREEK_CHAR_RE = new RegExp(`[${GREEK_CHARS}]`);
const GREEK_GLOBAL_RE = new RegExp(`[${GREEK_CHARS}]`, 'g');
const STACKED_SUP_SUB_RE = new RegExp(`([${SUP_CHARS}]+)([${SUB_CHARS}]+)`, 'g');
const SUB_RUN_RE = new RegExp(`([${SUB_CHARS}]+(?:\\.[${SUB_CHARS}]+)?)`, 'g');
const SUP_RUN_RE = new RegExp(`([${SUP_CHARS}]+)`, 'g');
const DOLLAR_RE = /\$([^$\n]{1,160})\$/g;
const CJK_BOUNDARY_RE =
  /(?:(?<![A-Za-zΓΔΣΦΨΩα-ωℓ\u0302\u0303\u0304\u0305]_)[\u4e00-\u9fff]+|[，。、；：！？（）【】《》「」『』“”‘’…]+|\s+[→←↔⇒⇔]\s+(?=[\u4e00-\u9fff]))/g;

// Fast O(n) prefilter: if a string has NONE of these characters, it cannot possibly contain inline math.
const FAST_MATH_CANDIDATE_RE = new RegExp(
  `[\\$_\\^=<>~|\\/√∛∇∂∫∬∮∑∏∞∝≪≫≤≥≠≈≡∠⊥∈×·→\\u0302\\u0303\\u0304\\u0305${SUP_CHARS}${SUB_CHARS}${GREEK_CHARS}]|\\b(?:sin|cos|tan|sec|csc|cot|exp|ln|log|sinc|Re|Im|det|kr|ka|kl|Ms|Js|Ea|Ae|Rr|Zin|foF2|foF1|foE|j[\\dA-Z])|\\([A-Za-z0-9,.+\\-−\\s]+\\)`,
);

export function mightContainInlineMath(input: string): boolean {
  if (!input || input.length === 0) return false;
  return FAST_MATH_CANDIDATE_RE.test(input);
}

// Cache KaTeX validation + rendered HTML string for speed across re-renders (null = invalid TeX)
const katexInlineHtmlCache = new Map<string, string | null>();
const MAX_CACHE = 6000;

function evictOldest<K, V>(map: Map<K, V>, count: number): void {
  let removed = 0;
  for (const key of map.keys()) {
    map.delete(key);
    removed++;
    if (removed >= count) break;
  }
}

export function getCachedInlineKatexHtml(tex: string): string | undefined {
  const cached = katexInlineHtmlCache.get(tex);
  return typeof cached === 'string' ? cached : undefined;
}

export function isValidKatex(tex: string): boolean {
  const cached = katexInlineHtmlCache.get(tex);
  if (cached !== undefined) return cached !== null;
  let html: string | null = null;
  try {
    html = katex.renderToString(normalizeGbTex(tex), {
      displayMode: false,
      throwOnError: true,
      strict: false,
    });
  } catch {
    html = null;
  }
  if (katexInlineHtmlCache.size >= MAX_CACHE) {
    evictOldest(katexInlineHtmlCache, 1200);
  }
  katexInlineHtmlCache.set(tex, html);
  return html !== null;
}

/**
 * Known standalone non-math tokens/acronyms/IDs that must NEVER be converted
 * when appearing on their own (without an equation/inequality operator).
 */
const PROTECTED_STANDALONE_RE =
  /^(?:[A-Z]\d+(?:\.\d+)?|MC-\d+|LO\d+|SRS-\d+|G-\d+|FR-?4|3GPP|5G|6G|4G|Wi-?Fi|ITU-?R|P\.\d+(?:-\d+)?(?:\s*\/\s*P\.\d+(?:-\d+)?)*|TR\s*\d+(?:\.\d+)?|COST-?231|IEEE(?:\s+Std\s+[\d-]+)?|GB\/T(?:\s+[\d.]+)?|AM|FM|AM\/FM|UHF|VHF|HF|SHF|EHF|LF|MF|VLF|LEO|MEO|GEO|MIMO|SISO|SIMO|MISO|OFDM|BPSK|QPSK|QAM|AWGN|MRC|EGC|SC|RIS|VNA|FDTD|MoM|FEM|PEC|PMC|PCB|LDS|GNSS|GPS|FAST|RHCP|LHCP|HPBW|FNBW|SLL|EIRP|FSPL|PLF|XPD|MUF|LUF|FOT|FBW|TEC|TECU|VTEC|STEC|RCS|EPA|EVA|ETU|LOS|NLOS|SNR|SINR|INR|BER|LCR|AFD|ECC|VSWR|AR|RL|IL|BW|OTA|SAR|UWB|NFC|RFID|PIFA|IFA|FFT|DFT|IDFT|SVD|MVDR|LMS|ULA|UPA|TE|TM|TEM|DC|AC|RF|IF|EM|RMS|PDF|CDF|PSD|ACF|PDP|S\d+|D\d+|W\d+|C\d+|M\d+|A\d+|F[12]|Hata|Okumura|Yagi-?Uda|Balun|Friis|Maxwell|Hertz|Fresnel|Rayleigh|Rician|Shannon|Nyquist|Fourier|Gauss|Chapman|Appleton|Hartree|Faraday|Brewster|Ruze|Chu|Harrington|Poynting|Lorentz|Helmholtz|Huygens|Snell|Doppler|Smith)$/i;

/**
 * Plain numeric measurement without mathematical structure (e.g. "2.45 GHz", "50 Ω", "30 dBm", "51%–70%", "2×2").
 */
const PLAIN_MEASUREMENT_RE =
  /^[+\-−±≈~]?\d+(?:\.\d+)?(?:\s*[–—\-~\/]\s*[+\-−]?\d+(?:\.\d+)?)?\s*(?:%|°|℃|dBi|dBm|dBW|dB|GHz|MHz|kHz|Hz|km\/h|m\/s|dB\/km|N\/km|H\/m|F\/m|V\/m|A\/m|km|mm|cm|μm|nm|ns|μs|ms|s|m|K|W|mW|kW|V|mV|A|mA|Ω|rad|sr|deg)?$/;

const PLAIN_GRID_RE = /^\d+\s*[×x]\s*\d+$/;

const FILE_OR_URL_RE = /^(?:https?:\/\/|src\/|public\/|[a-z]+(?:\/[a-zA-Z0-9._-]+){2,})/;

/**
 * Check whether a string looks like a genuine mathematical expression
 * (as opposed to plain English words, UI IDs, dates, or plain numeric measurements).
 */
export function hasMathSignal(raw: string): boolean {
  const s = raw.trim();
  if (!s) return false;
  if (FILE_OR_URL_RE.test(s)) return false;
  if (PROTECTED_STANDALONE_RE.test(s)) return false;
  if (PLAIN_MEASUREMENT_RE.test(s)) return false;
  if (PLAIN_GRID_RE.test(s)) return false;
  // Purely plain English words (2+ letters, no math operators/subscripts/Greek)
  if (/^[A-Za-z][A-Za-z\s\-'.]*$/.test(s)) {
    // Allow explicit well-known compact EM symbols
    if (/^(?:kr|ka|kl|Ms|Js|Ea|Ae|Rr|Zin|foF2|foE|foF1)$/.test(s)) return true;
    return false;
  }
  // Reject bare single ASCII letter or bare unit like "Ω", "μm", "μs"
  if (/^[A-Za-z]$/.test(s)) return false;
  if (/^(?:Ω|μm|μs|μW|μV|μA|μF|μH|±|≈|≤|≥|→|←|↔|×|÷|·|−|\+|-|\/)$/.test(s)) return false;
  // Reject pure number/ratio lists like "90% / 95% / 99%" or "1.28 / 1.645 / 2.33" or "3:1" or "10:1"
  if (/^[\d.\s%°:–—\-+\/]+$/.test(s)) return false;

  // Positive signals:
  // 1. Subscript with underscore (allowing optional combining accent before _): R_r, Z_in, k_e, σ_τ, M_阴, τ̄_衰, ṽ_p
  if (/[A-Za-zΓΔΣΦΨΩα-ωℓ][\u0302\u0303\u0304\u0305]?_[A-Za-z0-9ΓΔΣΦΨΩα-ωℓ\u4e00-\u9fff]+/.test(s)) return true;
  // 2. Unicode superscripts or subscripts
  if (SUP_SUB_CHAR_RE.test(s)) return true;
  // 3. Explicit LaTeX brace syntax like e^{−z} or x^2 or e^(−jkR)
  if (/\^(?:\{[^}]+\}|\([^)]+\)|[0-9a-zA-Z\-−+]+)/.test(s)) return true;
  // 4. Combining math accents (L̄, n̂, ṽ)
  if (/[\u0302\u0303\u0304\u0305]/.test(s)) return true;
  // 5. Greek letters or script ℓ
  if (GREEK_CHAR_RE.test(s)) {
    return true;
  }
  // 6. Special math operators: √ ∛ ∇ ∂ ∫ ∬ ∮ ∑ ∏ ∞ ∝ ≪ ≫ ≤ ≥ ≠ ≈ ≡ ∠ ⊥ ∈
  if (/[√∛∇∂∫∬∮∑∏∞∝≪≫≤≥≠≈≡∠⊥∈]/.test(s)) return true;
  // 7. Equations / inequalities with at least one variable or math symbol: D = 1.5, kr = 1, Q > 10, |Γ| < 1
  if (/[=<>~]/.test(s) && /[A-Za-zΓΔΣΦΨΩα-ωℓ|]/.test(s)) return true;
  // 8. Complex impedance / phasor: 73 + j42.5, R + jX, e^{-jkr}
  if (/(?:^|[+\-−\s(])j(?:\d|[A-Zωβφθk])/.test(s)) return true;
  // 9. Algebraic fractions / derivatives: 1/r, dN/dh, dM/dh, F/B, F/D, F/Da, h/d, G/T, E/H, P/T, 1/Q, 0.35/Q
  if (/(?:\b1\/[a-zA-Z]\b|\bd[A-Z]\/d[a-z]\b|\b(?:F\/B|F\/Da|F\/D|h\/d|G\/T|E\/H|P\/T|S\/N|C\/N)\b|\b\d+(?:\.\d+)?\/[A-Za-z]\b)/.test(s)) {
    return true;
  }
  // 10. Absolute value / norm |...|
  if (/\|[^|\s][^|]*\|/.test(s)) return true;
  // 11. Math function calls: f(0,0), L(d), q(z, χ), exp(...), sin(...), cos(...), log(...), ln(...), sinc(...)
  if (/\b(?:sin|cos|tan|sec|csc|cot|exp|ln|log|sinc|Re|Im|det)\s*(?:\(|\[|[a-zA-Zα-ω])/.test(s)) return true;
  if (/\b[A-Za-z]\([A-Za-z0-9,\s.+\-−]+\)/.test(s) && !/\b(?:MHz|GHz|kHz|Hz|dB|dBi|dBm|km|mm|cm)\b/.test(s)) {
    return true;
  }
  // 12. Scientific notation with × 10
  if (/\d\s*[×·]\s*10/.test(s)) return true;
  // 13. Limit arrow with variable: r → 0, x → ∞
  if (/[A-Za-zΓΔΣΦΨΩα-ωℓ]\s*→\s*[+\-−]?(?:\d|∞|[A-Za-z])/.test(s)) return true;

  return false;
}

/**
 * Convert a single balanced √(...) / √[...] / ∛(...) to \sqrt{...} or \sqrt[3]{...}.
 */
function replaceRoots(input: string): string {
  let s = input;
  for (const [sym, cmd] of [
    ['∛', '\\sqrt[3]'],
    ['√', '\\sqrt'],
  ] as const) {
    let idx = s.indexOf(sym);
    while (idx !== -1) {
      const next = s[idx + 1];
      if (next === '(' || next === '[') {
        const openCh = next;
        const closeCh = next === '(' ? ')' : ']';
        let depth = 0;
        let j = idx + 1;
        for (; j < s.length; j++) {
          if (s[j] === openCh) depth++;
          else if (s[j] === closeCh) {
            depth--;
            if (depth === 0) break;
          }
        }
        if (depth === 0) {
          const inner = replaceRoots(s.slice(idx + 2, j));
          s = s.slice(0, idx) + `${cmd}{${inner}}` + s.slice(j + 1);
          idx = s.indexOf(sym, idx + cmd.length + inner.length + 2);
          continue;
        }
      }
      // Single atom after √: e.g., √ε_{r}, √N_{e}, √2, √\varepsilon_{r}
      const rest = s.slice(idx + 1);
      const atomMatch = rest.match(
        /^(\\[A-Za-z]+(?:_\{[^}]+\}|_[A-Za-z0-9]+)?(?:\^\{[^}]+\}|\^[A-Za-z0-9]+)?|[A-Za-z](?:_\{[^}]+\}|_[A-Za-z0-9]+)?(?:\^\{[^}]+\}|\^[A-Za-z0-9]+)?|\d+(?:\.\d+)?)/,
      );
      if (atomMatch) {
        const atom = atomMatch[1];
        s = s.slice(0, idx) + `${cmd}{${atom}}` + s.slice(idx + 1 + atom.length);
        idx = s.indexOf(sym, idx + cmd.length + atom.length + 2);
        continue;
      }
      s = s.slice(0, idx) + cmd + '{}' + s.slice(idx + 1);
      idx = s.indexOf(sym, idx + cmd.length + 2);
    }
  }
  return s;
}

/**
 * Convert plain-text / Unicode math expression into clean KaTeX LaTeX.
 * Note: Formula.tsx subsequently applies normalizeGbTex(...) for GB/T 3102.11 compliance.
 */
export function plainMathToTex(raw: string): string {
  let s = raw.trim();

  // 1. Escape bare % so KaTeX does not treat it as a comment
  s = s.replace(/(?<!\\)%/g, '\\%');

  // 2. Combining accents: X̄ -> \bar{X}, X̂ -> \hat{X}, X̃ -> \tilde{X}
  s = s.replace(/([A-Za-zΓΔΣΦΨΩα-ω])\u0304/g, '\\bar{$1}');
  s = s.replace(/([A-Za-zΓΔΣΦΨΩα-ω])\u0302/g, '\\hat{$1}');
  s = s.replace(/([A-Za-zΓΔΣΦΨΩα-ω])\u0303/g, '\\tilde{$1}');
  s = s.replace(/([A-Za-zΓΔΣΦΨΩα-ω])\u0305/g, '\\overline{$1}');

  // 3. Unicode fractions & primes
  s = s.replace(/½/g, '\\tfrac{1}{2}');
  s = s.replace(/¼/g, '\\tfrac{1}{4}');
  s = s.replace(/¾/g, '\\tfrac{3}{4}');
  s = s.replace(/″/g, "''");
  s = s.replace(/′/g, "'");

  // 4. Special Unicode minus & parenthesized exponents e^(-jkR) -> e^{-jkR}
  s = s.replace(/−/g, '-');
  s = s.replace(/\^\(([^()]+)\)/g, '^{$1}');

  // 5. Reorder stacked Unicode sup+sub like D³ₐ -> Dₐ³ so TeX parses cleanly as D_{a}^{3}
  s = s.replace(
    STACKED_SUP_SUB_RE,
    (_m, sup: string, sub: string) => `${sub}${sup}`,
  );

  // 6. Convert Unicode subscript runs (including decimal subscripts like A₀.₀₁)
  s = s.replace(
    SUB_RUN_RE,
    (m) => {
      const mapped = [...m].map((ch) => SUBSCRIPT_MAP[ch] ?? ch).join('');
      return `_{${mapped}}`;
    },
  );

  // 7. Convert Unicode superscript runs
  s = s.replace(SUP_RUN_RE, (m) => {
    const mapped = [...m].map((ch) => SUPERSCRIPT_MAP[ch] ?? ch).join('');
    return `^{${mapped}}`;
  });

  // 8. Degree symbol
  s = s.replace(/°/g, '^{\\circ}');

  // 9. Explicit CJK subscripts: M_阴 -> M_{\text{阴}}, \bar{\tau}_衰 -> \bar{\tau}_{\text{衰}}
  s = s.replace(/_([\u4e00-\u9fff]{1,3})/g, '_{\\text{$1}}');

  // 10. Multi-character ASCII/Greek subscripts: R_loss -> R_{loss}, η_tot -> η_{tot}, σ_τ -> σ_{τ}
  s = s.replace(
    /_([A-Za-z0-9ΓΔΣΦΨΩα-ωℓ]{2,8})(?![A-Za-z0-9_])/g,
    '_{$1}',
  );

  // 11. Known bare 2–3 letter EM symbols without explicit underscores
  s = s.replace(/εr(?![A-Za-z0-9_])/g, 'ε_{r}');
  s = s.replace(/ε0(?![A-Za-z0-9_])/g, 'ε_{0}');
  s = s.replace(/μr(?![A-Za-z0-9_])/g, 'μ_{r}');
  s = s.replace(/μ0(?![A-Za-z0-9_])/g, 'μ_{0}');
  s = s.replace(/ηa(?![A-Za-z0-9_])/g, 'η_{a}');
  s = s.replace(/η0(?![A-Za-z0-9_])/g, 'η_{0}');
  s = s.replace(/(?<![A-Za-z_\\])kRe(?![A-Za-z0-9_])/g, 'k R_{e}');
  s = s.replace(/(?<![A-Za-z_\\])Rrad(?![A-Za-z0-9_])/g, 'R_{rad}');
  s = s.replace(/(?<![A-Za-z_\\])Zin(?![A-Za-z0-9_])/g, 'Z_{in}');
  s = s.replace(/(?<![A-Za-z_\\])Pin(?![A-Za-z0-9_])/g, 'P_{in}');
  s = s.replace(
    /(?<![A-Za-z_\\])(Ms|Js|Ea|Ae|Rr|Ne|Nm|Ap|Er|Gr|Gt|Pr|Pt|Tc|Da|fp|fm|fd)(?![A-Za-z0-9_])/g,
    (_m, tok: string) => `${tok[0]}_{${tok[1]}}`,
  );
  s = s.replace(/(?<![A-Za-z_\\])foF2(?![A-Za-z0-9_])/g, 'f_{\\mathrm{oF2}}');
  s = s.replace(/(?<![A-Za-z_\\])foF1(?![A-Za-z0-9_])/g, 'f_{\\mathrm{oF1}}');
  s = s.replace(/(?<![A-Za-z_\\])foE(?![A-Za-z0-9_])/g, 'f_{\\mathrm{oE}}');
  s = s.replace(/(?<![A-Za-z_\\])fo(?=\s*[=^²³\d\/]|$)/g, 'f_{\\mathrm{o}}');
  // Bare TM10 / TE10 mode labels if they had Unicode subscripts already became TM_{10}, wrap stem upright
  s = s.replace(/(?<![A-Za-z\\])(TM|TE|TEM)(?=_)/g, '\\mathrm{$1}');

  // 12. Greek letters & ℓ -> TeX commands (space-padded safely so \lambda_0 or \lambda x doesn't glue)
  s = s.replace(GREEK_GLOBAL_RE, (ch) => {
    const cmd = GREEK_TO_TEX[ch];
    return cmd ? `${cmd} ` : ch;
  });

  // Clean up spaces right before _ or ^ or } or ) or ] or , or /
  s = s.replace(/(\\[A-Za-z]+)\s+(?=[_^)}\],./])/g, '$1');
  // Fix brace wrapping for Greek subscripts like E_θ -> E_{\theta}
  s = s.replace(/_(\\[A-Za-z]+)/g, '_{$1}');

  // 13. Roots √(...) / √[...] / √atom (after Greek & bare-EM conversion so √Ne -> \sqrt{N_{e}})
  s = replaceRoots(s);

  // 14. Standard math functions -> \sin, \cos, \exp, \log, \ln, \operatorname{sinc}
  s = s.replace(
    /(?<![\\A-Za-z])(arcsin|arccos|arctan|sinh|cosh|tanh|sin|cos|tan|cot|sec|csc|exp|log|ln|det|max|min)(?![A-Za-z])/g,
    '\\$1 ',
  );
  s = s.replace(/(?<![\\A-Za-z])sinc(?![A-Za-z])/g, '\\operatorname{sinc} ');
  s = s.replace(/(\\(?:sin|cos|tan|cot|sec|csc|exp|log|ln))\s+(?=[_^(\[])/g, '$1');

  // 15. Derivatives dN/dh, dM/dh, dE/dt, dS, d\Omega -> upright \mathrm{d}
  s = s.replace(
    /(?<![\\A-Za-z])d([A-Z])\s*\/\s*d([a-z])(?![A-Za-z])/g,
    '\\mathrm{d}$1/\\mathrm{d}$2',
  );
  s = s.replace(/(?<![\\A-Za-z])d([SVA])('?)(?=\s*\/|\s*$|\s*\)|\s*,)/g, '\\mathrm{d}$1$2');

  // 16. Operators & relations
  const opReplacements: Array<[string, string]> = [
    ['×', ' \\times '],
    ['÷', ' \\div '],
    ['·', ' \\cdot '],
    ['±', ' \\pm '],
    ['∓', ' \\mp '],
    ['≈', ' \\approx '],
    ['≠', ' \\neq '],
    ['≡', ' \\equiv '],
    ['≤', ' \\le '],
    ['≥', ' \\ge '],
    ['≪', ' \\ll '],
    ['≫', ' \\gg '],
    ['≲', ' \\lesssim '],
    ['≳', ' \\gtrsim '],
    ['∝', ' \\propto '],
    ['→', ' \\to '],
    ['←', ' \\leftarrow '],
    ['↔', ' \\leftrightarrow '],
    ['⇒', ' \\Rightarrow '],
    ['⇔', ' \\Leftrightarrow '],
    ['∞', ' \\infty '],
    ['∇', ' \\nabla '],
    ['∂', ' \\partial '],
    ['∬', ' \\iint '],
    ['∮', ' \\oint '],
    ['∫', ' \\int '],
    ['∑', ' \\sum '],
    ['∏', ' \\prod '],
    ['∈', ' \\in '],
    ['∠', ' \\angle '],
    ['⊥', ' \\perp '],
    ['⊗', ' \\otimes '],
    ['⊙', ' \\odot '],
  ];
  for (const [ch, tex] of opReplacements) {
    if (s.includes(ch)) {
      s = s.split(ch).join(tex);
    }
  }
  // Tilde relation X_σ ~ N(0, σ²)
  s = s.replace(/(?<=\s)~(?=\s)/g, '\\sim');

  // 17. Units inside math expressions (compound & single units preceded by space/number/closing bracket)
  s = s.replace(
    /(?<=\d|\}|\)|\s)(N\/km|dB\/km|km\/h|m\/s|H\/m|F\/m|V\/m|A\/m|dBi|dBm|dBW|dB|GHz|MHz|kHz|Hz|km|mm|cm|ns|ms|rad|sr)(?![A-Za-z])/g,
    '\\,\\mathrm{$1}',
  );
  // Single-letter units m, K, W, A, V ONLY when preceded by space after a number or ] or )
  s = s.replace(
    /(?<=[\d\]\)])\s+(m(?:\^\{[^}]+\})?|K|W|A|V|Hz)(?=\s*$|\s*[,;)])/g,
    (_m, u: string) => {
      if (u.startsWith('m^')) return `\\,\\mathrm{m}${u.slice(1)}`;
      return `\\,\\mathrm{${u}}`;
    },
  );
  // Bare Ω unit after a number (e.g. "0 \Omega" -> "0\,\Omega")
  s = s.replace(/(?<=\d)\s*\\Omega\b/g, '\\,\\Omega');
  // Bare m^{-3} or cm^{2} unit after a number/power
  s = s.replace(/(?<=\d|\})\s+m\^\{(-?\d+)\}/g, '\\,\\mathrm{m}^{$1}');
  s = s.replace(/(?<=\d|\})\s+cm\^\{(-?\d+)\}/g, '\\,\\mathrm{cm}^{$1}');
  // Unit inside f(MHz)
  s = s.replace(/\(MHz\)/g, '(\\mathrm{MHz})');
  s = s.replace(/\(GHz\)/g, '(\\mathrm{GHz})');
  // Explicit multi-letter engineering acronyms -> upright \mathrm{...}
  s = s.replace(
    /(?<![\\A-Za-z_])(VTEC|STEC|TECU|TEC|BER|SNR|SINR|INR|ECC|VSWR|HPBW|FNBW|SLL|EIRP|FSPL|PLF|MUF|LUF|FOT|FBW|XPD|RCS|LCR|AFD|AR|AF|EF|BW|RL)(?![A-Za-z])/g,
    '\\mathrm{$1}',
  );

  // Clean up redundant whitespace
  s = s.replace(/\s{2,}/g, ' ').trim();

  return s;
}

/**
 * Strip balanced outer prose parentheses around a math snippet when the parens
 * are purely prose wrappers (e.g. "(εr = 4.4)" -> prefix "(", core "εr = 4.4", suffix ")"),
 * while keeping grouping parens that are part of an expression like "(ℓ/λ)²" or "(1/μ)∇×A".
 */
function peelProseWrappers(chunk: string): { prefix: string; core: string; suffix: string } {
  let prefix = '';
  let suffix = '';
  let core = chunk;

  // Leading/trailing whitespace
  const leadWs = core.match(/^\s+/);
  if (leadWs) {
    prefix += leadWs[0];
    core = core.slice(leadWs[0].length);
  }
  const trailWs = core.match(/\s+$/);
  if (trailWs) {
    suffix = trailWs[0] + suffix;
    core = core.slice(0, -trailWs[0].length);
  }

  // Peel outer prose parens ONLY if the opening '(' matches the very last ')'
  while (core.startsWith('(') && core.endsWith(')')) {
    let depth = 0;
    let matchesEnd = true;
    for (let i = 0; i < core.length; i++) {
      if (core[i] === '(') depth++;
      else if (core[i] === ')') {
        depth--;
        if (depth === 0 && i < core.length - 1) {
          matchesEnd = false;
          break;
        }
      }
    }
    if (!matchesEnd) break;
    prefix += '(';
    suffix = ')' + suffix;
    core = core.slice(1, -1);
    const lw = core.match(/^\s+/);
    if (lw) {
      prefix += lw[0];
      core = core.slice(lw[0].length);
    }
    const tw = core.match(/\s+$/);
    if (tw) {
      suffix = tw[0] + suffix;
      core = core.slice(0, -tw[0].length);
    }
  }

  // Peel leading/trailing prose markers: ✓, ✗, ↑, ↓, leading section numbers ("9.2 k_e = 4/3"), leading ":" or ";", trailing ",", ".", ";", ":", "?", "!"
  const leadMark = core.match(/^(?:[✓✗↑↓↩:;,•·]+\s*)/);
  if (leadMark) {
    prefix += leadMark[0];
    core = core.slice(leadMark[0].length);
  }
  const leadSecRef = core.match(/^(\d+\.\d+\s+)(?=[A-Za-zΓΔΣΦΨΩα-ωℓ])/);
  if (leadSecRef) {
    prefix += leadSecRef[1];
    core = core.slice(leadSecRef[1].length);
  }
  const trailMark = core.match(/(?:\s*[✓✗,.;:?!]+)$/);
  if (trailMark) {
    suffix = trailMark[0] + suffix;
    core = core.slice(0, -trailMark[0].length);
  }

  // Peel unbalanced leading '(' or trailing ')' caused by splitting inside prose
  const openCount = (core.match(/\(/g) || []).length;
  const closeCount = (core.match(/\)/g) || []).length;
  if (openCount > closeCount && core.startsWith('(')) {
    prefix += '(';
    core = core.slice(1);
  } else if (closeCount > openCount && core.endsWith(')')) {
    suffix = ')' + suffix;
    core = core.slice(0, -1);
  }

  return { prefix, core, suffix };
}

function hasTopLevelSeparator(s: string, sep: string): boolean {
  let depth = 0;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (ch === '(' || ch === '[' || ch === '{') depth++;
    else if (ch === ')' || ch === ']' || ch === '}') depth = Math.max(0, depth - 1);
    else if (depth === 0 && s.startsWith(sep, i)) return true;
  }
  return false;
}

/**
 * Determine if an entire non-CJK chunk (already stripped of outer prose wrappers)
 * is a single cohesive math expression (no embedded English prose words or product codes).
 */
function isCohesiveMathChunk(core: string): boolean {
  if (!core || !hasMathSignal(core)) return false;

  // Reject if chunk contains product/standard codes like FR-4, 3GPP, 5G, Wi-Fi, ITU-R, P.676, S1, G-01
  if (/(?:^|\s)(?:FR-?4|3GPP|[456]G|Wi-?Fi|ITU-?R|P\.\d+|COST-?231|BPSK|QPSK|QAM|OFDM|MIMO|AWGN|MRC\d?|EPA|EVA|ETU|RHCP|LHCP|G-\d+|MC-\d+|S\d+)(?:\s|$|\()/.test(core)) {
    return false;
  }

  // Strip subscripts after '_' before checking standalone words
  const withoutSubs = core.replace(/_(?:\{[^}]+\}|[A-Za-z0-9]+)/g, '');
  const words = withoutSubs.match(/[A-Za-z]{3,}/g) || [];
  for (const w of words) {
    if (!ALLOWED_MATH_WORDS.has(w)) {
      return false;
    }
  }

  // Reject if it contains " · " separating two independent readings like "RL 9.54 dB · |Γ| 0.37"
  if (/(?:dBi|dBm|dB|GHz|MHz|km|mm|cm|m|K|°)\s+·\s+/.test(core)) {
    return false;
  }

  // Reject top-level comma separating independent assignments like "r = 0.5λ, θ = 90°"
  if (hasTopLevelSeparator(core, ',')) {
    return false;
  }

  // Reject top-level " / " ONLY when it separates independent prose labels/readings
  // (e.g. "D / Ω_A / HPBW" or "4.33 km / 9.49 dB") — NEVER when inside (...) or [...],
  // and ALLOW clean binary algebraic ratios like "L / λ", "ṽ_p / c", "σ₁ / σₘᵢₙ", "F / D"!
  if (hasTopLevelSeparator(core, ' / ')) {
    const slashParts = core.split(' / ');
    const isBinaryMathRatio =
      slashParts.length === 2 &&
      !/\b(?:dBi|dBm|dBW|dB|GHz|MHz|kHz|Hz|km|mm|cm|ns|ms|K)\b|°/.test(core) &&
      /^[A-Za-z0-9ΓΔΣΦΨΩα-ωℓ\u0302\u0303\u0304\u0305₀-₉ₐₑᵢⱼₖₘₙₒₚᵣₛₜₓ⁰-⁹⁻⁺ⁿ_^'′()]+$/.test(slashParts[0].trim()) &&
      /^[A-Za-z0-9ΓΔΣΦΨΩα-ωℓ\u0302\u0303\u0304\u0305₀-₉ₐₑᵢⱼₖₘₙₒₚᵣₛₜₓ⁰-⁹⁻⁺ⁿ_^'′()]+$/.test(slashParts[1].trim());
    if (!isBinaryMathRatio && (!/[=≈≠≤≥≪≫∝]/.test(core) || /(?:dBi|dBm|dB|GHz|MHz|km|mm|cm|m|K|°)\s+\/\s+/.test(core))) {
      return false;
    }
  }

  // Split en-dash ranges like "10⁸–10⁹ m⁻³" cleanly into separate math spans
  if (/[–—]/.test(core)) {
    return false;
  }

  // Reject "@" metadata tags like "Ae = 84.9 cm² @2.45 GHz"
  if (core.includes('@')) {
    return false;
  }

  return true;
}

/**
 * Split a chunk by top-level delimiters (`, `, ` · `, ` / `, ` – `, ` @`) while preserving
 * delimiters as text segments and keeping parenthesized commas/divisions like `f(0,0)`, `(π D_a / λ)²` intact.
 */
function splitByTopLevelDelims(chunk: string): string[] {
  const parts: string[] = [];
  let buf = '';
  let depth = 0;
  let i = 0;

  while (i < chunk.length) {
    const ch = chunk[i];
    if (ch === '(' || ch === '[' || ch === '{') {
      depth++;
      buf += ch;
      i++;
      continue;
    }
    if (ch === ')' || ch === ']' || ch === '}') {
      depth = Math.max(0, depth - 1);
      buf += ch;
      i++;
      continue;
    }

    if (depth === 0) {
      const rem = chunk.slice(i);
      const delimMatch = rem.match(
        /^(?:,\s*|\s+·\s+|\s+\/\s+|\s*[–—]\s*|\s+@|\s+→\s+(?=[A-Z]{2,}|\d+\s*(?:GHz|MHz|km|m|dB))|;\s*)/,
      );
      if (delimMatch) {
        if (buf) parts.push(buf);
        parts.push(delimMatch[0]);
        buf = '';
        i += delimMatch[0].length;
        continue;
      }
    }

    buf += ch;
    i++;
  }
  if (buf) parts.push(buf);
  return parts;
}

/**
 * Regex for finding inline math sub-expressions inside a mixed English+math chunk
 * (e.g., "FR-4 (εr = 4.4)" or "BPSK BER=10⁻³" or "AR=3 dB 对 RHCP").
 */
const MIXED_MATH_SUB_RE = new RegExp(
  [
    // 1. Equations/inequalities with optional trailing unit (supports |F|²=... and primes ′)
    `(?:(?:\\|[A-Za-z0-9${GREEK_CHARS}${SUB_CHARS}${SUP_CHARS}_+\\-−]+\\|(?:[${SUP_CHARS}]+|\\^\\d+)?|[A-Za-z${GREEK_CHARS}][\\u0302\\u0303\\u0304\\u0305]?(?:_[A-Za-z0-9${GREEK_CHARS}\\u4e00-\\u9fff]+|[${SUB_CHARS}]+(?:\\.[${SUB_CHARS}]+)?|[${SUP_CHARS}]+)?['′]?)|(?:ECC|VSWR|AR|BER|SNR|SINR|HPBW|SLL|PLF|MUF|LUF|VTEC|STEC|RL|kRe|Zin|Rrad|Pin|G\\/T|F\\/B|F\\/Da|F\\/D|d[A-Z]\\/d[a-z]|εr|μr|ηa|η0|ε0|μ0|fp|Ne|Rr|Ms|Js|Ea|Ae))\\s*(?:=|≈|≠|≤|≥|≪|≫|<|>|~|→)\\s*[+\\-−±≈]?(?:[A-Za-z0-9.${GREEK_CHARS}${SUP_CHARS}${SUB_CHARS}_\\^\\{\\}\\/\\(\\)\\[\\]'′×·+\\-−]+)(?:\\s*(?:N\\/km|dB\\/km|H\\/m|F\\/m|V\\/m|A\\/m|dBi|dBm|dBW|dB|GHz|MHz|kHz|Hz|km|mm|cm|ns|rad|Ω|K|%|°))?`,
    // 2. Scientific notation with power (e.g. "10⁻⁶", "2×10¹¹ m⁻³", "10¹² m⁻³")
    `(?:\\d+(?:\\.\\d+)?\\s*[×·]\\s*)?10[${SUP_CHARS}]+(?:\\s*(?:m[${SUP_CHARS}]+|cm[${SUP_CHARS}]+|Hz|m\\/s|H\\/m|F\\/m|Ω))?`,
    // 3. Roots: √(...) or √[...] or √εr
    `[√∛](?:\\([^)]+\\)|\\[[^\\]]+\\]|[A-Za-z0-9${GREEK_CHARS}${SUB_CHARS}${SUP_CHARS}_]+)`,
    // 4. Math function call like exp(-jkx′u₀), sin(θ), cos(θ)
    `\\b(?:arcsin|arccos|arctan|sin|cos|tan|exp|ln|log|sinc)\\([^)]+\\)`,
    // 5. Absolute value |...| with optional superscript
    `\\|[A-Za-z0-9${GREEK_CHARS}${SUB_CHARS}${SUP_CHARS}_+\\-−]+\\|(?:[${SUP_CHARS}]+|\\^\\d+)?`,
    // 6. Scaled wavelength or algebraic fractions
    `(?:\\d+(?:\\.\\d+)?\\s*λ(?:\\s*×\\s*\\d+(?:\\.\\d+)?\\s*λ)?|λ\\/\\d+|ℓ\\/λ|d\\/λ|L\\s*\\/\\s*λ|1\\/r[${SUP_CHARS}]?|\\bF\\/Da\\b|\\bF\\/D\\b|\\bh\\/d\\b|\\d+(?:\\.\\d+)?\\/[A-Za-z]\\b)`,
    // 7. Subscripted / superscripted / accented / Greek tokens
    `(?:[A-Za-z${GREEK_CHARS}][\\u0302\\u0303\\u0304\\u0305]?(?:_[A-Za-z0-9${GREEK_CHARS}\\u4e00-\\u9fff]+|[${SUB_CHARS}]+(?:\\.[${SUB_CHARS}]+)?|[${SUP_CHARS}]+)+|[A-Za-z${GREEK_CHARS}][\\u0302\\u0303\\u0304\\u0305]|Δ[A-Za-z${GREEK_CHARS}]|εr\\b|μr\\b|ηa\\b|η0\\b|ε0\\b|μ0\\b|[${GREEK_CHARS}])`,
  ].join('|'),
  'g',
);

function tryMakeMathSegment(rawPiece: string): MathSegment {
  const tex = plainMathToTex(rawPiece);
  if (tex && isValidKatex(tex)) {
    return { type: 'math', value: tex, raw: rawPiece };
  }
  return { type: 'text', value: rawPiece };
}

function processNonCjkChunk(chunk: string, out: MathSegment[]): void {
  if (!chunk) return;

  // Quick check: if no math signal at all, emit directly as text
  if (!hasMathSignal(chunk)) {
    out.push({ type: 'text', value: chunk });
    return;
  }

  // First try peeling outer prose wrappers and checking if the whole chunk is one cohesive formula
  const { prefix, core, suffix } = peelProseWrappers(chunk);
  if (core && isCohesiveMathChunk(core)) {
    if (prefix) out.push({ type: 'text', value: prefix });
    out.push(tryMakeMathSegment(core));
    if (suffix) out.push({ type: 'text', value: suffix });
    return;
  }

  // Next, try splitting on top-level prose delimiters (`, `, ` · `, ` / `, ` – `, ` @`)
  const subParts = splitByTopLevelDelims(chunk);
  if (subParts.length > 1) {
    for (const part of subParts) {
      processNonCjkChunk(part, out);
    }
    return;
  }

  // Fallback for mixed English + math chunks (e.g. "FR-4 (εr = 4.4)", "BPSK BER=10⁻³"):
  MIXED_MATH_SUB_RE.lastIndex = 0;
  let lastIdx = 0;
  let m: RegExpExecArray | null;
  while ((m = MIXED_MATH_SUB_RE.exec(chunk)) !== null) {
    let matched = m[0];
    const start = m.index;

    // Trim any unbalanced trailing ')' or ']' belonging to surrounding prose parens e.g. "FR-4 (εr = 4.4)"
    while (matched.endsWith(')')) {
      const opens = (matched.match(/\(/g) || []).length;
      const closes = (matched.match(/\)/g) || []).length;
      if (closes > opens) {
        matched = matched.slice(0, -1);
      } else {
        break;
      }
    }
    while (matched.endsWith(']')) {
      const opens = (matched.match(/\[/g) || []).length;
      const closes = (matched.match(/\]/g) || []).length;
      if (closes > opens) {
        matched = matched.slice(0, -1);
      } else {
        break;
      }
    }
    const end = start + matched.length;
    if (!matched) continue;

    // Guard: skip bare μ followed by m/s/W/V/A/F/H (plain SI unit like "1.6 μm")
    if (matched === 'μ' && /^[msWVAFH]\b/.test(chunk.slice(end))) {
      continue;
    }
    // Guard: skip bare Ω preceded by a plain number + optional space (like "50 Ω" or "50Ω")
    if (matched === 'Ω' && /\d\s*$/.test(chunk.slice(0, start))) {
      continue;
    }
    if (!hasMathSignal(matched)) {
      continue;
    }

    if (start > lastIdx) {
      out.push({ type: 'text', value: chunk.slice(lastIdx, start) });
    }
    out.push(tryMakeMathSegment(matched));
    lastIdx = end;
    MIXED_MATH_SUB_RE.lastIndex = end;
  }

  if (lastIdx < chunk.length) {
    out.push({ type: 'text', value: chunk.slice(lastIdx) });
  }
}

const ALLOWED_MATH_WORDS = new Set([
  'sin', 'cos', 'tan', 'cot', 'sec', 'csc', 'arcsin', 'arccos', 'arctan',
  'sinh', 'cosh', 'tanh', 'exp', 'log', 'ln', 'sinc', 'det', 'max', 'min', 'mod',
  'dBi', 'dBm', 'dBW', 'GHz', 'MHz', 'kHz', 'rad', 'deg',
  'HPBW', 'FNBW', 'VSWR', 'FSPL', 'SINR', 'EIRP', 'MIMO', 'SISO', 'MVDR', 'AWGN',
  'SLL', 'PLF', 'ECC', 'MUF', 'LUF', 'FOT', 'FBW', 'SNR', 'INR', 'BER', 'RIS', 'SVD',
  'LMS', 'MRC', 'EGC', 'VTEC', 'STEC', 'TEC', 'TECU', 'XPD', 'RCS', 'LCR', 'AFD',
  'TEM', 'oF2', 'oF1', 'foF2', 'foF1', 'foE', 'kRe', 'Rrad', 'Zin', 'Pin',
  'jkr', 'jkR', 'jkx', 'jky', 'jkz', 'jkl', 'jkt',
  // Allowed descriptive subscript words
  'eff', 'rad', 'max', 'min', 'avg', 'rms', 'out', 'ant', 'sky', 'sys', 'iso',
  'inc', 'ref', 'refl', 'los', 'nlos', 'LOS', 'NLOS', 'pol', 'tot', 'ohm',
  'rain', 'gas', 'cloud', 'atmo', 'iono', 'sat', 'opt', 'crit', 'cut', 'res',
  'int', 'ext', 'mut', 'self', 'dir', 'diff', 'dip', 'pat', 'arr', 'sub',
  'feed', 'load', 'src', 'tar', 'jam', 'scan', 'taper', 'spill', 'illum',
  'block', 'loss', 'noise', 'free', 'path', 'shadow', 'fade', 'coh', 'sync',
  'open', 'short', 'sig', 'env',
]);

const splitCache = new Map<string, MathSegment[]>();
const MAX_SPLIT_CACHE = 8000;

/**
 * Split a plain-text (or `$...$`-annotated) string into alternating plain-text and KaTeX math segments.
 *
 * Guarantees:
 * - Every returned `math` segment has been verified with KaTeX (`throwOnError: true`)
 *   so zero `.katex-error` elements can ever be emitted.
 * - Normal prose, IDs (`S1`, `D2`, `FR-4`, `3GPP`, `5G`, `ITU-R P.676`), plain units (`2.45 GHz`, `50 Ω`),
 *   and file paths are preserved untouched as `text`.
 */
export function splitInlineMath(input: string): MathSegment[] {
  if (!input || typeof input !== 'string') {
    return input ? [{ type: 'text', value: String(input) }] : [];
  }
  const cached = splitCache.get(input);
  if (cached !== undefined) return cached;

  // Fast exit for plain prose with zero math candidate characters
  if (!mightContainInlineMath(input)) {
    const plain: MathSegment[] = [{ type: 'text', value: input }];
    if (splitCache.size >= MAX_SPLIT_CACHE) {
      evictOldest(splitCache, 1600);
    }
    splitCache.set(input, plain);
    return plain;
  }

  // 1. Handle explicit inline `$...$` delimiters first (if present)
  const explicitParts: Array<{ explicitMath: boolean; text: string }> = [];
  if (input.includes('$')) {
    let cursor = 0;
    DOLLAR_RE.lastIndex = 0;
    let dm: RegExpExecArray | null;
    while ((dm = DOLLAR_RE.exec(input)) !== null) {
      const inner = dm[1].trim();
      if (inner && !/^\d[\d,.]*\s+[\u4e00-\u9fff]/.test(inner) && isValidKatex(inner)) {
        if (dm.index > cursor) {
          explicitParts.push({ explicitMath: false, text: input.slice(cursor, dm.index) });
        }
        explicitParts.push({ explicitMath: true, text: inner });
        cursor = dm.index + dm[0].length;
      }
    }
    if (cursor < input.length) {
      explicitParts.push({ explicitMath: false, text: input.slice(cursor) });
    }
  } else {
    explicitParts.push({ explicitMath: false, text: input });
  }

  const rawSegments: MathSegment[] = [];

  for (const part of explicitParts) {
    if (part.explicitMath) {
      rawSegments.push({ type: 'math', value: part.text, raw: part.text });
      continue;
    }

    const text = part.text;
    CJK_BOUNDARY_RE.lastIndex = 0;
    let last = 0;
    let m: RegExpExecArray | null;
    while ((m = CJK_BOUNDARY_RE.exec(text)) !== null) {
      if (m.index > last) {
        processNonCjkChunk(text.slice(last, m.index), rawSegments);
      }
      rawSegments.push({ type: 'text', value: m[0] });
      last = m.index + m[0].length;
    }
    if (last < text.length) {
      processNonCjkChunk(text.slice(last), rawSegments);
    }
  }

  // Merge adjacent text segments for minimal React DOM nodes
  const merged: MathSegment[] = [];
  for (const seg of rawSegments) {
    if (!seg.value) continue;
    const prev = merged[merged.length - 1];
    if (seg.type === 'text' && prev && prev.type === 'text') {
      prev.value += seg.value;
    } else {
      merged.push(seg);
    }
  }
  if (splitCache.size >= MAX_SPLIT_CACHE) {
    evictOldest(splitCache, 1600);
  }
  splitCache.set(input, merged);
  return merged;
}
