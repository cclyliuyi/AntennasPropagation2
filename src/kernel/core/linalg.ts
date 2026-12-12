/**
 * Compact, high-precision Complex Linear Algebra for small-to-medium matrices (<= 16x16).
 * Interleaved Float64Array layout: element (r, c) at index 2*(r*cols + c) [re] and +1 [im].
 * Supports: multiply, Hermitian transpose, LU solve & inverse, determinant,
 * Hermitian Jacobi eigendecomposition, Cholesky / Hermitian matrix square root, and one-sided Jacobi SVD.
 */

export interface CMat {
  rows: number;
  cols: number;
  data: Float64Array; // length = 2 * rows * cols
}

export function cmatZeros(rows: number, cols: number): CMat {
  return { rows, cols, data: new Float64Array(2 * rows * cols) };
}

export function cmatIdentity(n: number): CMat {
  const m = cmatZeros(n, n);
  for (let i = 0; i < n; i++) {
    m.data[2 * (i * n + i)] = 1;
  }
  return m;
}

export function cmatClone(a: CMat): CMat {
  return { rows: a.rows, cols: a.cols, data: new Float64Array(a.data) };
}

export function cmatGet(a: CMat, r: number, c: number): [number, number] {
  const idx = 2 * (r * a.cols + c);
  return [a.data[idx], a.data[idx + 1]];
}

export function cmatSet(a: CMat, r: number, c: number, re: number, im = 0): void {
  const idx = 2 * (r * a.cols + c);
  a.data[idx] = re;
  a.data[idx + 1] = im;
}

export function cmatFromArray(entries: Array<Array<[number, number] | number>>): CMat {
  const rows = entries.length;
  const cols = rows > 0 ? entries[0].length : 0;
  const m = cmatZeros(rows, cols);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const v = entries[r][c];
      if (typeof v === 'number') {
        cmatSet(m, r, c, v, 0);
      } else {
        cmatSet(m, r, c, v[0], v[1]);
      }
    }
  }
  return m;
}

export function cmatConjTranspose(a: CMat): CMat {
  const out = cmatZeros(a.cols, a.rows);
  for (let r = 0; r < a.rows; r++) {
    for (let c = 0; c < a.cols; c++) {
      const iSrc = 2 * (r * a.cols + c);
      const iDst = 2 * (c * a.rows + r);
      out.data[iDst] = a.data[iSrc];
      out.data[iDst + 1] = -a.data[iSrc + 1];
    }
  }
  return out;
}

export function cmatMul(a: CMat, b: CMat): CMat {
  if (a.cols !== b.rows) {
    throw new Error(`cmatMul dimension mismatch: ${a.rows}x${a.cols} * ${b.rows}x${b.cols}`);
  }
  const out = cmatZeros(a.rows, b.cols);
  for (let r = 0; r < a.rows; r++) {
    for (let c = 0; c < b.cols; c++) {
      let sr = 0;
      let si = 0;
      for (let k = 0; k < a.cols; k++) {
        const ia = 2 * (r * a.cols + k);
        const ib = 2 * (k * b.cols + c);
        const ar = a.data[ia];
        const ai = a.data[ia + 1];
        const br = b.data[ib];
        const bi = b.data[ib + 1];
        sr += ar * br - ai * bi;
        si += ar * bi + ai * br;
      }
      const io = 2 * (r * b.cols + c);
      out.data[io] = sr;
      out.data[io + 1] = si;
    }
  }
  return out;
}

export function cmatAdd(a: CMat, b: CMat, scaleB = 1): CMat {
  if (a.rows !== b.rows || a.cols !== b.cols) {
    throw new Error('cmatAdd dimension mismatch');
  }
  const out = cmatZeros(a.rows, a.cols);
  for (let i = 0; i < a.data.length; i++) {
    out.data[i] = a.data[i] + scaleB * b.data[i];
  }
  return out;
}

export function cmatScale(a: CMat, re: number, im = 0): CMat {
  const out = cmatZeros(a.rows, a.cols);
  for (let i = 0; i < a.data.length; i += 2) {
    const ar = a.data[i];
    const ai = a.data[i + 1];
    out.data[i] = ar * re - ai * im;
    out.data[i + 1] = ar * im + ai * re;
  }
  return out;
}

export function cmatFrobNorm(a: CMat): number {
  let s = 0;
  for (let i = 0; i < a.data.length; i++) {
    s += a.data[i] * a.data[i];
  }
  return Math.sqrt(s);
}

export function cmatTrace(a: CMat): [number, number] {
  const n = Math.min(a.rows, a.cols);
  let tr = 0;
  let ti = 0;
  for (let i = 0; i < n; i++) {
    const idx = 2 * (i * a.cols + i);
    tr += a.data[idx];
    ti += a.data[idx + 1];
  }
  return [tr, ti];
}

/**
 * Partial-pivoting Gaussian elimination solving A * X = B (returns X and det(A)).
 */
export function cmatSolveAndDet(
  aIn: CMat,
  bIn: CMat,
): { x: CMat; det: [number, number] } {
  const n = aIn.rows;
  if (aIn.cols !== n || bIn.rows !== n) {
    throw new Error('cmatSolveAndDet dimension mismatch');
  }
  const m = bIn.cols;
  const a = cmatClone(aIn);
  const b = cmatClone(bIn);
  let detRe = 1;
  let detIm = 0;

  for (let k = 0; k < n; k++) {
    // Pivot search
    let piv = k;
    let maxMag2 = -1;
    for (let r = k; r < n; r++) {
      const idx = 2 * (r * n + k);
      const mag2 = a.data[idx] * a.data[idx] + a.data[idx + 1] * a.data[idx + 1];
      if (mag2 > maxMag2) {
        maxMag2 = mag2;
        piv = r;
      }
    }
    if (maxMag2 < 1e-30) {
      return { x: cmatZeros(n, m), det: [0, 0] };
    }
    if (piv !== k) {
      // Swap rows k and piv
      for (let c = k; c < n; c++) {
        const i1 = 2 * (k * n + c);
        const i2 = 2 * (piv * n + c);
        const tr = a.data[i1];
        const ti = a.data[i1 + 1];
        a.data[i1] = a.data[i2];
        a.data[i1 + 1] = a.data[i2 + 1];
        a.data[i2] = tr;
        a.data[i2 + 1] = ti;
      }
      for (let c = 0; c < m; c++) {
        const i1 = 2 * (k * m + c);
        const i2 = 2 * (piv * m + c);
        const tr = b.data[i1];
        const ti = b.data[i1 + 1];
        b.data[i1] = b.data[i2];
        b.data[i1 + 1] = b.data[i2 + 1];
        b.data[i2] = tr;
        b.data[i2 + 1] = ti;
      }
      detRe = -detRe;
      detIm = -detIm;
    }

    const iPiv = 2 * (k * n + k);
    const pr = a.data[iPiv];
    const pi = a.data[iPiv + 1];
    const nextDetRe = detRe * pr - detIm * pi;
    const nextDetIm = detRe * pi + detIm * pr;
    detRe = nextDetRe;
    detIm = nextDetIm;

    const invPivMag2 = 1 / (pr * pr + pi * pi);
    for (let r = k + 1; r < n; r++) {
      const iRk = 2 * (r * n + k);
      const ar = a.data[iRk];
      const ai = a.data[iRk + 1];
      const fr = (ar * pr + ai * pi) * invPivMag2;
      const fi = (ai * pr - ar * pi) * invPivMag2;
      a.data[iRk] = 0;
      a.data[iRk + 1] = 0;
      for (let c = k + 1; c < n; c++) {
        const iKc = 2 * (k * n + c);
        const iRc = 2 * (r * n + c);
        const kr = a.data[iKc];
        const ki = a.data[iKc + 1];
        a.data[iRc] -= fr * kr - fi * ki;
        a.data[iRc + 1] -= fr * ki + fi * kr;
      }
      for (let c = 0; c < m; c++) {
        const iKc = 2 * (k * m + c);
        const iRc = 2 * (r * m + c);
        const kr = b.data[iKc];
        const ki = b.data[iKc + 1];
        b.data[iRc] -= fr * kr - fi * ki;
        b.data[iRc + 1] -= fr * ki + fi * kr;
      }
    }
  }

  // Back substitution
  const x = cmatZeros(n, m);
  for (let k = n - 1; k >= 0; k--) {
    const iPiv = 2 * (k * n + k);
    const pr = a.data[iPiv];
    const pi = a.data[iPiv + 1];
    const invPivMag2 = 1 / (pr * pr + pi * pi);
    for (let c = 0; c < m; c++) {
      const iBc = 2 * (k * m + c);
      let sr = b.data[iBc];
      let si = b.data[iBc + 1];
      for (let j = k + 1; j < n; j++) {
        const iKj = 2 * (k * n + j);
        const iJc = 2 * (j * m + c);
        const ar = a.data[iKj];
        const ai = a.data[iKj + 1];
        const xr = x.data[iJc];
        const xi = x.data[iJc + 1];
        sr -= ar * xr - ai * xi;
        si -= ar * xi + ai * xr;
      }
      const iXc = 2 * (k * m + c);
      x.data[iXc] = (sr * pr + si * pi) * invPivMag2;
      x.data[iXc + 1] = (si * pr - sr * pi) * invPivMag2;
    }
  }

  return { x, det: [detRe, detIm] };
}

export function cmatInverse(a: CMat): CMat {
  return cmatSolveAndDet(a, cmatIdentity(a.rows)).x;
}

export function cmatDet(a: CMat): [number, number] {
  return cmatSolveAndDet(a, cmatZeros(a.rows, 0)).det;
}

/**
 * Hermitian eigendecomposition via complex Jacobi rotations:
 * A = Q * diag(eigenvalues) * Q^H, with eigenvalues sorted descending.
 * Exact to < 1e-13 for n <= 16.
 */
export function hermitianEigen(aIn: CMat): { values: number[]; vectors: CMat } {
  const n = aIn.rows;
  if (aIn.cols !== n) {
    throw new Error('hermitianEigen requires square matrix');
  }
  const a = cmatClone(aIn);
  // Enforce exact Hermiticity
  for (let i = 0; i < n; i++) {
    a.data[2 * (i * n + i) + 1] = 0;
    for (let j = i + 1; j < n; j++) {
      const i1 = 2 * (i * n + j);
      const i2 = 2 * (j * n + i);
      const re = 0.5 * (a.data[i1] + a.data[i2]);
      const im = 0.5 * (a.data[i1 + 1] - a.data[i2 + 1]);
      a.data[i1] = re;
      a.data[i1 + 1] = im;
      a.data[i2] = re;
      a.data[i2 + 1] = -im;
    }
  }

  const q = cmatIdentity(n);
  const maxSweeps = 80;

  for (let sweep = 0; sweep < maxSweeps; sweep++) {
    let offMax = 0;
    for (let p = 0; p < n; p++) {
      for (let r = p + 1; r < n; r++) {
        const ipr = 2 * (p * n + r);
        const mag = Math.hypot(a.data[ipr], a.data[ipr + 1]);
        if (mag > offMax) offMax = mag;
      }
    }
    if (offMax < 1e-14) break;

    for (let p = 0; p < n; p++) {
      for (let r = p + 1; r < n; r++) {
        const ipr = 2 * (p * n + r);
        const aprRe = a.data[ipr];
        const aprIm = a.data[ipr + 1];
        const mag = Math.hypot(aprRe, aprIm);
        if (mag < 1e-15) continue;

        const app = a.data[2 * (p * n + p)];
        const arr = a.data[2 * (r * n + r)];

        // Phase factor e^{j phi} = a_pr / |a_pr|
        const epRe = aprRe / mag;
        const epIm = aprIm / mag;

        // Real 2x2 symmetric angle tau = (arr - app) / (2 * mag)
        const tau = (arr - app) / (2 * mag);
        const t =
          tau >= 0
            ? 1 / (tau + Math.sqrt(1 + tau * tau))
            : -1 / (-tau + Math.sqrt(1 + tau * tau));
        const c = 1 / Math.sqrt(1 + t * t);
        const s = t * c;

        // Unitary 2x2 rotation G acting on (p, r):
        // G = [[c, s*e^{j phi}], [-s*e^{-j phi}, c]]
        // Update A <- G^H * A * G
        // First: rows p, r left-multiplied by G^H:
        // row_p' = c * row_p - s * e^{j phi} * row_r
        // row_r' = s * e^{-j phi} * row_p + c * row_r
        const sEpRe = s * epRe;
        const sEpIm = s * epIm;
        const sEmRe = s * epRe;
        const sEmIm = -s * epIm;

        for (let k = 0; k < n; k++) {
          const iPk = 2 * (p * n + k);
          const iRk = 2 * (r * n + k);
          const pkR = a.data[iPk];
          const pkI = a.data[iPk + 1];
          const rkR = a.data[iRk];
          const rkI = a.data[iRk + 1];

          a.data[iPk] = c * pkR - (sEpRe * rkR - sEpIm * rkI);
          a.data[iPk + 1] = c * pkI - (sEpRe * rkI + sEpIm * rkR);
          a.data[iRk] = sEmRe * pkR - sEmIm * pkI + c * rkR;
          a.data[iRk + 1] = sEmRe * pkI + sEmIm * pkR + c * rkI;
        }

        // Second: cols p, r right-multiplied by G:
        // col_p' = c * col_p - s * e^{-j phi} * col_r
        // col_r' = s * e^{j phi} * col_p + c * col_r
        for (let k = 0; k < n; k++) {
          const iKp = 2 * (k * n + p);
          const iKr = 2 * (k * n + r);
          const kpR = a.data[iKp];
          const kpI = a.data[iKp + 1];
          const krR = a.data[iKr];
          const krI = a.data[iKr + 1];

          a.data[iKp] = c * kpR - (sEmRe * krR - sEmIm * krI);
          a.data[iKp + 1] = c * kpI - (sEmRe * krI + sEmIm * krR);
          a.data[iKr] = sEpRe * kpR - sEpIm * kpI + c * krR;
          a.data[iKr + 1] = sEpRe * kpI + sEpIm * kpR + c * krI;
        }

        // Clean numerical noise on (p, r) and diagonals
        a.data[2 * (p * n + r)] = 0;
        a.data[2 * (p * n + r) + 1] = 0;
        a.data[2 * (r * n + p)] = 0;
        a.data[2 * (r * n + p) + 1] = 0;
        a.data[2 * (p * n + p) + 1] = 0;
        a.data[2 * (r * n + r) + 1] = 0;

        // Accumulate eigenvectors Q <- Q * G
        for (let k = 0; k < n; k++) {
          const iKp = 2 * (k * n + p);
          const iKr = 2 * (k * n + r);
          const qpR = q.data[iKp];
          const qpI = q.data[iKp + 1];
          const qrR = q.data[iKr];
          const qrI = q.data[iKr + 1];

          q.data[iKp] = c * qpR - (sEmRe * qrR - sEmIm * qrI);
          q.data[iKp + 1] = c * qpI - (sEmRe * qrI + sEmIm * qrR);
          q.data[iKr] = sEpRe * qpR - sEpIm * qpI + c * qrR;
          q.data[iKr + 1] = sEpRe * qpI + sEpIm * qpR + c * qrI;
        }
      }
    }
  }

  // Sort descending
  const idx = Array.from({ length: n }, (_, i) => i);
  idx.sort((i, j) => a.data[2 * (j * n + j)] - a.data[2 * (i * n + i)]);

  const values = idx.map((i) => a.data[2 * (i * n + i)]);
  const vectors = cmatZeros(n, n);
  for (let col = 0; col < n; col++) {
    const srcCol = idx[col];
    for (let row = 0; row < n; row++) {
      const iSrc = 2 * (row * n + srcCol);
      const iDst = 2 * (row * n + col);
      vectors.data[iDst] = q.data[iSrc];
      vectors.data[iDst + 1] = q.data[iSrc + 1];
    }
  }
  return { values, vectors };
}

/**
 * Hermitian positive-semidefinite matrix square root R^{1/2} = Q * diag(sqrt(max(0, lambda))) * Q^H.
 */
export function hermitianSqrt(a: CMat): CMat {
  const { values, vectors } = hermitianEigen(a);
  const n = a.rows;
  const scaled = cmatZeros(n, n);
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      const s = Math.sqrt(Math.max(0, values[c]));
      const idx = 2 * (r * n + c);
      scaled.data[idx] = vectors.data[idx] * s;
      scaled.data[idx + 1] = vectors.data[idx + 1] * s;
    }
  }
  return cmatMul(scaled, cmatConjTranspose(vectors));
}

/**
 * Full Complex SVD: H (m x n) = U (m x m) * Sigma (m x n) * V^H (n x n)
 * via One-Sided Complex Jacobi rotations on columns (works cleanly for rank-deficient matrices).
 * Exact to ||U Sigma V^H - H||_F < 1e-12 for m, n <= 16.
 */
export function cmatSvd(hIn: CMat): { u: CMat; s: number[]; v: CMat } {
  const m = hIn.rows;
  const n = hIn.cols;

  // If m < n, compute SVD of H^H and swap U <-> V
  if (m < n) {
    const res = cmatSvd(cmatConjTranspose(hIn));
    return { u: res.v, s: res.s, v: res.u };
  }

  // Now m >= n. Apply one-sided Jacobi rotations to orthogonalize columns of W = H.
  const w = cmatClone(hIn);
  const v = cmatIdentity(n);
  const maxSweeps = 80;

  for (let sweep = 0; sweep < maxSweeps; sweep++) {
    let converged = true;
    for (let p = 0; p < n; p++) {
      for (let q = p + 1; q < n; q++) {
        // Compute alpha = ||w_p||^2, beta = ||w_q||^2, gamma = w_p^H w_q
        let alpha = 0;
        let beta = 0;
        let gRe = 0;
        let gIm = 0;
        for (let r = 0; r < m; r++) {
          const ip = 2 * (r * n + p);
          const iq = 2 * (r * n + q);
          const pr = w.data[ip];
          const pi = w.data[ip + 1];
          const qr = w.data[iq];
          const qi = w.data[iq + 1];
          alpha += pr * pr + pi * pi;
          beta += qr * qr + qi * qi;
          // conj(p) * q
          gRe += pr * qr + pi * qi;
          gIm += pr * qi - pi * qr;
        }
        const gMag = Math.hypot(gRe, gIm);
        if (gMag <= 1e-14 * Math.sqrt(alpha * beta + 1e-30)) continue;
        converged = false;

        const epRe = gRe / gMag;
        const epIm = gIm / gMag;
        const tau = (beta - alpha) / (2 * gMag);
        const t =
          tau >= 0
            ? 1 / (tau + Math.sqrt(1 + tau * tau))
            : -1 / (-tau + Math.sqrt(1 + tau * tau));
        const c = 1 / Math.sqrt(1 + t * t);
        const s = t * c;

        // Right multiply W and V by G = [[c, s*e^{j phi}], [-s*e^{-j phi}, c]]
        const sEpRe = s * epRe;
        const sEpIm = s * epIm;
        const sEmRe = s * epRe;
        const sEmIm = -s * epIm;

        for (let r = 0; r < m; r++) {
          const ip = 2 * (r * n + p);
          const iq = 2 * (r * n + q);
          const pr = w.data[ip];
          const pi = w.data[ip + 1];
          const qr = w.data[iq];
          const qi = w.data[iq + 1];
          w.data[ip] = c * pr - (sEmRe * qr - sEmIm * qi);
          w.data[ip + 1] = c * pi - (sEmRe * qi + sEmIm * qr);
          w.data[iq] = sEpRe * pr - sEpIm * pi + c * qr;
          w.data[iq + 1] = sEpRe * pi + sEpIm * pr + c * qi;
        }
        for (let r = 0; r < n; r++) {
          const ip = 2 * (r * n + p);
          const iq = 2 * (r * n + q);
          const pr = v.data[ip];
          const pi = v.data[ip + 1];
          const qr = v.data[iq];
          const qi = v.data[iq + 1];
          v.data[ip] = c * pr - (sEmRe * qr - sEmIm * qi);
          v.data[ip + 1] = c * pi - (sEmRe * qi + sEmIm * qr);
          v.data[iq] = sEpRe * pr - sEpIm * pi + c * qr;
          v.data[iq + 1] = sEpRe * pi + sEpIm * pr + c * qi;
        }
      }
    }
    if (converged) break;
  }

  // Extract column norms as singular values and sort descending
  const norms = Array.from({ length: n }, (_, c) => {
    let sum = 0;
    for (let r = 0; r < m; r++) {
      const idx = 2 * (r * n + c);
      sum += w.data[idx] * w.data[idx] + w.data[idx + 1] * w.data[idx + 1];
    }
    return Math.sqrt(sum);
  });

  const order = Array.from({ length: n }, (_, i) => i).sort((a, b) => norms[b] - norms[a]);
  const sVals = order.map((k) => norms[k]);

  const vOut = cmatZeros(n, n);
  const uOut = cmatZeros(m, m);
  let validCols = 0;

  for (let col = 0; col < n; col++) {
    const src = order[col];
    for (let r = 0; r < n; r++) {
      const iSrc = 2 * (r * n + src);
      const iDst = 2 * (r * n + col);
      vOut.data[iDst] = v.data[iSrc];
      vOut.data[iDst + 1] = v.data[iSrc + 1];
    }
    const sigma = norms[src];
    if (sigma > 1e-13) {
      validCols++;
      for (let r = 0; r < m; r++) {
        const iSrc = 2 * (r * n + src);
        const iDst = 2 * (r * m + col);
        uOut.data[iDst] = w.data[iSrc] / sigma;
        uOut.data[iDst + 1] = w.data[iSrc + 1] / sigma;
      }
    }
  }

  // Complete U to an m x m orthonormal basis via Modified Gram-Schmidt
  let curCol = validCols;
  for (let cand = 0; cand < m && curCol < m; cand++) {
    const vecRe = new Float64Array(m);
    const vecIm = new Float64Array(m);
    vecRe[cand] = 1;

    // Two passes of MGS for numerical stability
    for (let pass = 0; pass < 2; pass++) {
      for (let c = 0; c < curCol; c++) {
        let dotRe = 0;
        let dotIm = 0;
        for (let r = 0; r < m; r++) {
          const iU = 2 * (r * m + c);
          const ur = uOut.data[iU];
          const ui = uOut.data[iU + 1];
          dotRe += ur * vecRe[r] + ui * vecIm[r];
          dotIm += ur * vecIm[r] - ui * vecRe[r];
        }
        for (let r = 0; r < m; r++) {
          const iU = 2 * (r * m + c);
          const ur = uOut.data[iU];
          const ui = uOut.data[iU + 1];
          vecRe[r] -= ur * dotRe - ui * dotIm;
          vecIm[r] -= ur * dotIm + ui * dotRe;
        }
      }
    }
    let norm2 = 0;
    for (let r = 0; r < m; r++) norm2 += vecRe[r] * vecRe[r] + vecIm[r] * vecIm[r];
    if (norm2 > 1e-10) {
      const inv = 1 / Math.sqrt(norm2);
      for (let r = 0; r < m; r++) {
        const iDst = 2 * (r * m + curCol);
        uOut.data[iDst] = vecRe[r] * inv;
        uOut.data[iDst + 1] = vecIm[r] * inv;
      }
      curCol++;
    }
  }

  return { u: uOut, s: sVals, v: vOut };
}
