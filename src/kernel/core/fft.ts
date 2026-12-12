// Zero-dependency in-place radix-2 1D & 2D complex FFT (Float64 precision)

export function isPowerOf2(n: number): boolean {
  return n > 0 && (n & (n - 1)) === 0;
}

interface FftPlan {
  n: number;
  bitRev: Uint32Array;
  cosFwd: Float64Array;
  sinFwd: Float64Array;
  cosInv: Float64Array;
  sinInv: Float64Array;
  rowRe: Float64Array;
  rowIm: Float64Array;
}

const fftPlanCache = new Map<number, FftPlan>();

function getFftPlan(n: number): FftPlan {
  let plan = fftPlanCache.get(n);
  if (plan) return plan;

  const bitRev = new Uint32Array(n);
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) {
      j ^= bit;
    }
    j ^= bit;
    bitRev[i] = j;
  }

  // Flat twiddle table indexed by stage offset (half) + j: total size = n
  const cosFwd = new Float64Array(n);
  const sinFwd = new Float64Array(n);
  const cosInv = new Float64Array(n);
  const sinInv = new Float64Array(n);
  for (let len = 2; len <= n; len <<= 1) {
    const half = len >> 1;
    const base = half;
    const step = (2 * Math.PI) / len;
    for (let j = 0; j < half; j++) {
      const ang = step * j;
      const c = Math.cos(ang);
      const s = Math.sin(ang);
      cosFwd[base + j] = c;
      sinFwd[base + j] = -s;
      cosInv[base + j] = c;
      sinInv[base + j] = s;
    }
  }

  plan = {
    n,
    bitRev,
    cosFwd,
    sinFwd,
    cosInv,
    sinInv,
    rowRe: new Float64Array(n),
    rowIm: new Float64Array(n),
  };
  fftPlanCache.set(n, plan);
  return plan;
}

/**
 * In-place radix-2 Cooley-Tukey FFT.
 * re and im must have length N = 2^k.
 * inverse = false -> forward FFT: X[k] = sum_n x[n] * exp(-j 2pi k n / N)
 * inverse = true  -> inverse FFT: x[n] = (1/N) * sum_k X[k] * exp(+j 2pi k n / N)
 */
export function fft1d(re: Float64Array, im: Float64Array, inverse = false): void {
  const n = re.length;
  if (n <= 1) return;
  if (!isPowerOf2(n)) {
    throw new Error(`fft1d requires power-of-2 length, got ${n}`);
  }

  const plan = getFftPlan(n);
  const bitRev = plan.bitRev;

  // Bit-reversal permutation using precomputed table
  for (let i = 1; i < n; i++) {
    const j = bitRev[i];
    if (i < j) {
      const tr = re[i];
      re[i] = re[j];
      re[j] = tr;
      const ti = im[i];
      im[i] = im[j];
      im[j] = ti;
    }
  }

  const cosTab = inverse ? plan.cosInv : plan.cosFwd;
  const sinTab = inverse ? plan.sinInv : plan.sinFwd;

  for (let len = 2; len <= n; len <<= 1) {
    const half = len >> 1;
    const base = half;
    for (let i = 0; i < n; i += len) {
      for (let j = 0; j < half; j++) {
        const wRe = cosTab[base + j];
        const wIm = sinTab[base + j];
        const uIdx = i + j;
        const vIdx = uIdx + half;
        const vr = re[vIdx] * wRe - im[vIdx] * wIm;
        const vi = re[vIdx] * wIm + im[vIdx] * wRe;
        re[vIdx] = re[uIdx] - vr;
        im[vIdx] = im[uIdx] - vi;
        re[uIdx] += vr;
        im[uIdx] += vi;
      }
    }
  }

  if (inverse) {
    const invN = 1 / n;
    for (let i = 0; i < n; i++) {
      re[i] *= invN;
      im[i] *= invN;
    }
  }
}

/**
 * In-place 2D radix-2 FFT on an N x N row-major grid (re, im length = N*N).
 */
export function fft2d(re: Float64Array, im: Float64Array, n: number, inverse = false): void {
  if (n <= 1) return;
  if (!isPowerOf2(n)) {
    throw new Error(`fft2d requires power-of-2 size, got ${n}`);
  }
  const plan = getFftPlan(n);
  const rowRe = plan.rowRe;
  const rowIm = plan.rowIm;

  // Transform rows
  for (let y = 0; y < n; y++) {
    const off = y * n;
    for (let x = 0; x < n; x++) {
      rowRe[x] = re[off + x];
      rowIm[x] = im[off + x];
    }
    fft1d(rowRe, rowIm, inverse);
    for (let x = 0; x < n; x++) {
      re[off + x] = rowRe[x];
      im[off + x] = rowIm[x];
    }
  }

  // Transform columns
  for (let x = 0; x < n; x++) {
    for (let y = 0; y < n; y++) {
      const idx = y * n + x;
      rowRe[y] = re[idx];
      rowIm[y] = im[idx];
    }
    fft1d(rowRe, rowIm, inverse);
    for (let y = 0; y < n; y++) {
      const idx = y * n + x;
      re[idx] = rowRe[y];
      im[idx] = rowIm[y];
    }
  }
}

/**
 * In-place 2D fftshift for even N x N array (swaps quadrants Q1<->Q3 and Q2<->Q4).
 */
export function fftshift2d(arr: Float64Array, n: number): void {
  const half = n >> 1;
  for (let y = 0; y < half; y++) {
    const y2 = y + half;
    const off1 = y * n;
    const off2 = y2 * n;
    for (let x = 0; x < half; x++) {
      const x2 = x + half;
      const t1 = arr[off1 + x];
      arr[off1 + x] = arr[off2 + x2];
      arr[off2 + x2] = t1;

      const t2 = arr[off1 + x2];
      arr[off1 + x2] = arr[off2 + x];
      arr[off2 + x] = t2;
    }
  }
}

/**
 * Seeded Mulberry32 PRNG for reproducible random phase screens (Ruze Monte Carlo).
 */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
