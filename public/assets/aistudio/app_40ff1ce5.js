/* ==== kernel.js ==== */
/* em-kernel / array —— 第 5 章计算内核（Spec §9）。纯函数，无界面依赖。
   约定：长度以波长计；u = sinθ；AF(u) = Σ w_n e^{j2π x_n u}；导向 w_n = a_n e^{-j2π x_n u0}。 */
(function (root) {
  'use strict';
  const PI = Math.PI, TAU = 2 * PI, C0 = 299792458;
  const dB20 = (x) => 20 * Math.log10(Math.max(x, 1e-300));
  const dB10 = (x) => 10 * Math.log10(Math.max(x, 1e-300));
  const rad = (d) => d * PI / 180, deg = (r) => r * 180 / PI;
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  const sinc = (t) => (Math.abs(t) < 1e-12 ? 1 : Math.sin(PI * t) / (PI * t));

  /* ---------- geometry ---------- */
  function pos(N, d) { const x = new Float64Array(N); for (let n = 0; n < N; n++) x[n] = (n - (N - 1) / 2) * d; return x; }

  /* ---------- complex weight vectors ---------- */
  function cvec(N) { return { re: new Float64Array(N), im: new Float64Array(N) }; }
  function fromAmp(a) { const w = cvec(a.length); for (let i = 0; i < a.length; i++) w.re[i] = a[i]; return w; }
  function withPhase(a, ph) { const w = cvec(a.length); for (let i = 0; i < a.length; i++) { w.re[i] = a[i] * Math.cos(ph[i]); w.im[i] = a[i] * Math.sin(ph[i]); } return w; }
  function steer(a, x, u0) { const ph = new Float64Array(a.length); for (let i = 0; i < a.length; i++) ph[i] = -TAU * x[i] * u0; return withPhase(a, ph); }
  function mulPhase(w, ph) { const o = cvec(w.re.length); for (let i = 0; i < o.re.length; i++) { const c = Math.cos(ph[i]), s = Math.sin(ph[i]); o.re[i] = w.re[i] * c - w.im[i] * s; o.im[i] = w.re[i] * s + w.im[i] * c; } return o; }

  /* ---------- weights ---------- */
  const acosh = (x) => Math.log(x + Math.sqrt(x * x - 1));
  function chebT(m, x) {
    if (Math.abs(x) <= 1) return Math.cos(m * Math.acos(x));
    const v = Math.cosh(m * acosh(Math.abs(x)));
    return (x < 0 && (m % 2)) ? -v : v;
  }
  function chebX0(N, sllDb) { const R = Math.pow(10, sllDb / 20); return Math.cosh(acosh(R) / (N - 1)); }
  function chebyshev(N, sllDb) {
    const x0 = chebX0(N, sllDb), a = new Float64Array(N);
    for (let n = 0; n < N; n++) {
      const m = n - (N - 1) / 2; let s = 0;
      for (let k = 0; k < N; k++) { const psi = TAU * k / N; s += chebT(N - 1, x0 * Math.cos(psi / 2)) * Math.cos(m * psi); }
      a[n] = s / N;
    }
    let mx = 0; for (let n = 0; n < N; n++) mx = Math.max(mx, a[n]);
    for (let n = 0; n < N; n++) a[n] /= mx; return a;
  }
  function taylor(N, nbar, sllDb) {
    const R = Math.pow(10, sllDb / 20), A = acosh(R) / PI, s2 = nbar * nbar / (A * A + (nbar - 0.5) * (nbar - 0.5));
    const F = new Float64Array(nbar);
    for (let m = 1; m < nbar; m++) {
      let num = (m % 2 ? 1 : -1), den = 2;
      for (let i = 1; i < nbar; i++) { num *= 1 - m * m / (s2 * (A * A + (i - 0.5) * (i - 0.5))); if (i !== m) den *= 1 - m * m / (i * i); }
      F[m] = num / den;
    }
    const a = new Float64Array(N); let mx = 0;
    for (let n = 0; n < N; n++) { let v = 1; for (let m = 1; m < nbar; m++) v += 2 * F[m] * Math.cos(TAU * m * (n - (N - 1) / 2) / N); a[n] = v; mx = Math.max(mx, v); }
    for (let n = 0; n < N; n++) a[n] /= mx; return a;
  }
  function binomial(N) { const a = new Float64Array(N); a[0] = 1; for (let n = 1; n < N; n++) a[n] = a[n - 1] * (N - n) / n; const mx = a[Math.floor((N - 1) / 2)]; for (let n = 0; n < N; n++) a[n] /= mx; return a; }
  function weights(type, N, opt) {
    opt = opt || {}; const a = new Float64Array(N);
    switch (type) {
      case 'binomial': return binomial(N);
      case 'cosine': for (let n = 0; n < N; n++) a[n] = Math.sin(PI * (n + 0.5) / N); return a;
      case 'hann': for (let n = 0; n < N; n++) a[n] = 0.5 - 0.5 * Math.cos(TAU * (n + 1) / (N + 1)); return a;
      case 'cheb': return chebyshev(N, opt.sll || 30);
      case 'taylor': return taylor(N, opt.nbar || 4, opt.sll || 30);
      case 'custom': if (opt.custom && opt.custom.length === N) return Float64Array.from(opt.custom); /* fallthrough */
      default: a.fill(1); return a;
    }
  }
  function taperEff(a) { let s = 0, s2 = 0; for (let i = 0; i < a.length; i++) { s += a[i]; s2 += a[i] * a[i]; } return s * s / (a.length * s2); }
  function taperEffC(w) { let sr = 0, si = 0, s2 = 0; const N = w.re.length; for (let i = 0; i < N; i++) { sr += w.re[i]; si += w.im[i]; s2 += w.re[i] * w.re[i] + w.im[i] * w.im[i]; } return (sr * sr + si * si) / (N * s2); }

  /* ---------- pattern ---------- */
  function afAt(w, x, u) { let re = 0, im = 0; for (let n = 0; n < x.length; n++) { const p = TAU * x[n] * u, c = Math.cos(p), s = Math.sin(p); re += w.re[n] * c - w.im[n] * s; im += w.re[n] * s + w.im[n] * c; } return [re, im]; }
  function afAbs(w, x, u) { const z = afAt(w, x, u); return Math.hypot(z[0], z[1]); }
  /* 均匀 u 网格上的 |AF|：用旋转递推，内层循环没有三角函数 */
  function afGrid(w, x, uMin, uMax, M) {
    const out = new Float64Array(M), re = new Float64Array(M), im = new Float64Array(M), du = (uMax - uMin) / (M - 1);
    for (let n = 0; n < x.length; n++) {
      const p0 = TAU * x[n] * uMin, dp = TAU * x[n] * du, cr = Math.cos(dp), ci = Math.sin(dp);
      let zr = w.re[n] * Math.cos(p0) - w.im[n] * Math.sin(p0), zi = w.re[n] * Math.sin(p0) + w.im[n] * Math.cos(p0);
      for (let k = 0; k < M; k++) { re[k] += zr; im[k] += zi; const t = zr * cr - zi * ci; zi = zr * ci + zi * cr; zr = t; }
    }
    for (let k = 0; k < M; k++) out[k] = Math.hypot(re[k], im[k]);
    return out;
  }
  /* 均匀阵闭式：|sin(Nψ/2)/(N sin(ψ/2))| */
  function afUniform(N, psi) { const s = Math.sin(psi / 2); if (Math.abs(s) < 1e-9) return 1; return Math.abs(Math.sin(N * psi / 2) / (N * s)); }

  /* ---------- element patterns（功率） ---------- */
  function elementPower(type, theta, phi, q) {
    const st = Math.sin(theta), ct = Math.cos(theta);
    if (type === 'patch') return ct > 0 ? Math.pow(ct, q == null ? 1.2 : q) : 0;
    if (type === 'dipole_y' || type === 'dipole_x') {
      const ca = type === 'dipole_y' ? st * Math.sin(phi) : st * Math.cos(phi), sa2 = 1 - ca * ca;
      if (sa2 < 1e-10) return 0; const f = Math.cos(PI / 2 * ca); return f * f / sa2;
    }
    return 1;
  }

  /* ---------- metrics ---------- */
  function golden(f, a, b, tol) { const g = (Math.sqrt(5) - 1) / 2; let c = b - g * (b - a), d = a + g * (b - a), fc = f(c), fd = f(d); for (let i = 0; i < 80 && Math.abs(b - a) > tol; i++) { if (fc > fd) { b = d; d = c; fd = fc; c = b - g * (b - a); fc = f(c); } else { a = c; c = d; fc = fd; d = a + g * (b - a); fd = f(d); } } return (a + b) / 2; }
  function bisect(f, a, b) { let fa = f(a); for (let i = 0; i < 60; i++) { const m = (a + b) / 2, fm = f(m); if ((fa < 0) === (fm < 0)) { a = m; fa = fm; } else b = m; } return (a + b) / 2; }

  /* metrics(w, x, opt)：opt.near = 期望主瓣的 u（锁定目标主瓣）；opt.d = 间距（用于栅瓣判定）；opt.u0 = 导向 u */
  function metrics(w, x, opt) {
    opt = opt || {}; const M = opt.M || 4001, g = afGrid(w, x, -1, 1, M), du = 2 / (M - 1), U = (k) => -1 + k * du;
    const f = (u) => afAbs(w, x, u);
    let ip = 0;
    if (opt.near != null) {
      let k0 = clamp(Math.round((opt.near + 1) / du), 0, M - 1), k = k0;
      // 在目标附近爬山
      const win = Math.max(3, Math.round(0.6 / ((x.length * Math.abs(x[x.length - 1] - x[0]) / Math.max(1, x.length - 1) || 1) * du)));
      let best = k0; for (let j = Math.max(0, k0 - win); j <= Math.min(M - 1, k0 + win); j++) if (g[j] > g[best]) best = j; ip = best;
    } else { for (let k = 1; k < M; k++) if (g[k] > g[ip]) ip = k; }
    let up = U(ip);
    if (ip > 0 && ip < M - 1) up = golden(f, U(ip - 1), U(ip + 1), 1e-9);
    const peak = Math.max(f(up), g[ip]), half = peak / Math.SQRT2;
    // 半功率点
    let kr = ip; while (kr < M - 1 && g[kr] > half) kr++;
    let kl = ip; while (kl > 0 && g[kl] > half) kl--;
    const clipR = g[kr] > half, clipL = g[kl] > half;
    const cross = (inU, outU) => (f(inU) <= half ? inU : bisect((u) => f(u) - half, inU, outU));
    const uR = clipR ? 1 : cross(U(kr - 1), U(kr)), uL = clipL ? -1 : cross(U(kl + 1), U(kl));
    // 第一零点（第一个极小）
    let nr = Math.max(ip, 1); while (nr < M - 1 && !(g[nr] <= g[nr - 1] && g[nr] <= g[nr + 1] && nr > ip)) nr++;
    let nl = Math.min(ip, M - 2); while (nl > 0 && !(g[nl] <= g[nl - 1] && g[nl] <= g[nl + 1] && nl < ip)) nl--;
    const hasNR = nr < M - 1, hasNL = nl > 0;
    const uNR = hasNR ? golden((u) => -f(u), U(nr - 1), U(nr + 1), 1e-9) : 1, uNL = hasNL ? golden((u) => -f(u), U(nl - 1), U(nl + 1), 1e-9) : -1;
    // 栅瓣区
    const halfW = Math.max((uNR - uNL) / 2, 2 * du), gl = [], excl = [[uNL, uNR]];
    if (opt.d && opt.u0 != null) {
      for (let m = -6; m <= 6; m++) {
        if (!m) continue; const um = opt.u0 + m / opt.d; if (Math.abs(um) > 1 + halfW) continue;
        const a = Math.max(-1, um - halfW), b = Math.min(1, um + halfW); if (b <= a) continue;
        let kb = Math.round((a + 1) / du), ke = Math.round((b + 1) / du), km = kb; for (let k = kb; k <= ke; k++) if (g[k] > g[km]) km = k;
        excl.push([a, b]);
        const peakInside = Math.abs(um) <= 1 + 1e-10;
        const u = peakInside ? clamp(um, -1, 1) : U(km);
        gl.push({ m, u, theta: deg(Math.asin(u)), levelDb: dB20(f(u) / peak), peakInside });
      }
    }
    let sl = 0, usl = NaN;
    for (let k = 0; k < M; k++) { const u = U(k); let ex = false; for (const e of excl) if (u >= e[0] && u <= e[1]) { ex = true; break; } if (!ex && g[k] > sl) { sl = g[k]; usl = u; } }
    const as = (u) => deg(Math.asin(clamp(u, -1, 1)));
    return {
      grid: g, M, peak, uPeak: up, thetaPeak: as(up),
      hpbw: as(uR) - as(uL), hpbwU: uR - uL, uHalf: [uL, uR], clipped: clipL || clipR,
      fnbw: (hasNL && hasNR) ? as(uNR) - as(uNL) : NaN, uNull: [uNL, uNR], hasNull: [hasNL, hasNR],
      sllDb: sl > 0 ? dB20(sl / peak) : -Infinity, uSll: usl, thetaSll: as(usl), grating: gl, excl
    };
  }
  /* 线阵 + 各向同性单元的精确方向性系数（D8 闭式） */
  function directivity(w, x, uPeak) {
    const N = x.length; let den = 0;
    for (let m = 0; m < N; m++) for (let n = 0; n < N; n++) den += (w.re[m] * w.re[n] + w.im[m] * w.im[n]) * sinc(2 * (x[m] - x[n]));
    const z = afAt(w, x, uPeak); return (z[0] * z[0] + z[1] * z[1]) / den;
  }
  /* 主瓣 / 栅瓣 / 其余 的功率占比（线阵各向同性：dΩ = 2π du） */
  function lobeFractions(mt) {
    const g = mt.grid, M = mt.M, du = 2 / (M - 1); let tot = 0, main = 0, gr = 0;
    for (let k = 0; k < M; k++) {
      const u = -1 + k * du, p = g[k] * g[k] * ((k === 0 || k === M - 1) ? 0.5 : 1); tot += p;
      if (u >= mt.excl[0][0] && u <= mt.excl[0][1]) main += p; else for (let i = 1; i < mt.excl.length; i++) if (u >= mt.excl[i][0] && u <= mt.excl[i][1]) { gr += p; break; }
    }
    return { main: main / tot, grating: gr / tot, side: 1 - (main + gr) / tot };
  }

  /* ---------- grating lobes ---------- */
  function dMax(theta0Deg, N) { const s = Math.abs(Math.sin(rad(theta0Deg))); return { center: 1 / (1 + s), strict: N ? (1 - 1 / N) / (1 + s) : null }; }

  /* ---------- impairments ---------- */
  function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function gauss(rng) { let u = 0; while (u === 0) u = rng(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(TAU * rng()); }
  /* 量化：以第 0 个阵元为参考、不折叠、四舍五入（Spec §9.3） */
  function steerPhase0(N, d, u0) { const a = new Float64Array(N); for (let n = 0; n < N; n++) a[n] = -TAU * n * d * u0; return a; }
  function quantize(alpha, P, opt) {
    const N = alpha.length, out = new Float64Array(N); if (!isFinite(P)) { out.set(alpha); return out; }
    const L = TAU / Math.pow(2, P), rng = opt && opt.dither ? mulberry32(opt.seed || 1) : null;
    for (let n = 0; n < N; n++) { const xi = rng ? rng() * TAU : 0; out[n] = L * Math.floor((alpha[n] + xi) / L + 0.5 + 1e-9) - xi; } // +1e-9：恰在两档正中时统一向上取
    return out;
  }
  function randomErrors(w, sigA, sigPhi, pFail, rng) {
    const N = w.re.length, o = cvec(N);
    for (let n = 0; n < N; n++) {
      if (pFail > 0 && rng() < pFail) continue;
      const a = 1 + sigA * gauss(rng), p = sigPhi * gauss(rng), c = Math.cos(p), s = Math.sin(p);
      o.re[n] = a * (w.re[n] * c - w.im[n] * s); o.im[n] = a * (w.re[n] * s + w.im[n] * c);
    }
    return o;
  }
  function meanSidelobeDb(sigAdB, sigPhiDeg, pFail, etaT, N) { const sa = sigAdB * Math.LN10 / 20, sp = rad(sigPhiDeg); return dB10((sa * sa + sp * sp + pFail / (1 - pFail)) / (etaT * N)); }
  function squintAngle(theta0Deg, fRatio) { const s = Math.sin(rad(theta0Deg)) / fRatio; return Math.abs(s) > 1 ? null : deg(Math.asin(s)); }
  function instBandwidth(L, theta0Deg) { const s = Math.abs(Math.sin(rad(theta0Deg))); return s < 1e-6 ? Infinity : 0.443 / (L * s); }

  /* ---------- null steering：最小范数投影 ---------- */
  function nullProject(wq, x, uNulls) {
    const K = uNulls.length, N = x.length; if (!K) return { w: wq, ok: true, change: 0 };
    const Ar = [], Ai = [];
    for (let k = 0; k < K; k++) { const r = new Float64Array(N), i = new Float64Array(N); for (let n = 0; n < N; n++) { const p = TAU * x[n] * uNulls[k]; r[n] = Math.cos(p); i[n] = Math.sin(p); } Ar.push(r); Ai.push(i); }
    // G = A A^H（K×K 复），b = A wq
    const Gr = [], Gi = [], br = new Float64Array(K), bi = new Float64Array(K);
    for (let a = 0; a < K; a++) {
      Gr.push(new Float64Array(K)); Gi.push(new Float64Array(K));
      for (let b = 0; b < K; b++) { let sr = 0, si = 0; for (let n = 0; n < N; n++) { sr += Ar[a][n] * Ar[b][n] + Ai[a][n] * Ai[b][n]; si += Ai[a][n] * Ar[b][n] - Ar[a][n] * Ai[b][n]; } Gr[a][b] = sr; Gi[a][b] = si; }
      let sr = 0, si = 0; for (let n = 0; n < N; n++) { sr += Ar[a][n] * wq.re[n] - Ai[a][n] * wq.im[n]; si += Ar[a][n] * wq.im[n] + Ai[a][n] * wq.re[n]; } br[a] = sr; bi[a] = si;
    }
    // 复高斯消元解 G y = b
    const yr = Float64Array.from(br), yi = Float64Array.from(bi);
    for (let c = 0; c < K; c++) {
      let p = c, best = 0; for (let r = c; r < K; r++) { const m = Math.hypot(Gr[r][c], Gi[r][c]); if (m > best) { best = m; p = r; } }
      if (best < 1e-9 * N) return { w: wq, ok: false, reason: 'nulls_too_close', change: 0 };
      [Gr[c], Gr[p]] = [Gr[p], Gr[c]];[Gi[c], Gi[p]] = [Gi[p], Gi[c]]; let t = yr[c]; yr[c] = yr[p]; yr[p] = t; t = yi[c]; yi[c] = yi[p]; yi[p] = t;
      const dr = Gr[c][c], di = Gi[c][c], dm = dr * dr + di * di;
      for (let r = c + 1; r < K; r++) {
        const fr = (Gr[r][c] * dr + Gi[r][c] * di) / dm, fi = (Gi[r][c] * dr - Gr[r][c] * di) / dm;
        for (let k = c; k < K; k++) { Gr[r][k] -= fr * Gr[c][k] - fi * Gi[c][k]; Gi[r][k] -= fr * Gi[c][k] + fi * Gr[c][k]; }
        yr[r] -= fr * yr[c] - fi * yi[c]; yi[r] -= fr * yi[c] + fi * yr[c];
      }
    }
    for (let c = K - 1; c >= 0; c--) {
      let sr = yr[c], si = yi[c]; for (let k = c + 1; k < K; k++) { sr -= Gr[c][k] * yr[k] - Gi[c][k] * yi[k]; si -= Gr[c][k] * yi[k] + Gi[c][k] * yr[k]; }
      const dr = Gr[c][c], di = Gi[c][c], dm = dr * dr + di * di; yr[c] = (sr * dr + si * di) / dm; yi[c] = (si * dr - sr * di) / dm;
    }
    const w = cvec(N); let dn = 0, wn = 0;
    for (let n = 0; n < N; n++) {
      let sr = 0, si = 0; for (let k = 0; k < K; k++) { sr += Ar[k][n] * yr[k] + Ai[k][n] * yi[k]; si += Ar[k][n] * yi[k] - Ai[k][n] * yr[k]; } // A^H y
      w.re[n] = wq.re[n] - sr; w.im[n] = wq.im[n] - si; dn += sr * sr + si * si; wn += wq.re[n] * wq.re[n] + wq.im[n] * wq.im[n];
    }
    return { w, ok: true, change: Math.sqrt(dn / wn) };
  }

  /* ---------- Schelkunoff：零点与权值互换 ---------- */
  function zerosFromWeights(a) { // Σ a_n z^n 的根（Durand–Kerner）
    const n = a.length - 1, lead = a[n], zr = new Float64Array(n), zi = new Float64Array(n);
    for (let k = 0; k < n; k++) { const t = TAU * k / n + 0.4; zr[k] = 0.9 * Math.cos(t); zi[k] = 0.9 * Math.sin(t); }
    for (let it = 0; it < 400; it++) {
      let mv = 0;
      for (let k = 0; k < n; k++) {
        let pr = a[n] / lead, pi = 0; for (let j = n - 1; j >= 0; j--) { const t = pr * zr[k] - pi * zi[k] + a[j] / lead; pi = pr * zi[k] + pi * zr[k]; pr = t; }
        let qr = 1, qi = 0; for (let j = 0; j < n; j++) if (j !== k) { const dr = zr[k] - zr[j], di = zi[k] - zi[j], t = qr * dr - qi * di; qi = qr * di + qi * dr; qr = t; }
        const qm = qr * qr + qi * qi || 1e-300, dr = (pr * qr + pi * qi) / qm, di = (pi * qr - pr * qi) / qm; zr[k] -= dr; zi[k] -= di; mv = Math.max(mv, Math.hypot(dr, di));
      }
      if (mv < 1e-13) break;
    }
    const out = []; for (let k = 0; k < n; k++) out.push({ re: zr[k], im: zi[k], psi: Math.atan2(zi[k], zr[k]), mag: Math.hypot(zr[k], zi[k]) });
    out.sort((p, q) => p.psi - q.psi); return out;
  }
  function weightsFromZeros(psis) { // 单位圆上的零点 e^{jψ_i} → 系数（复）；返回 {re, im}
    let cr = [1], ci = [0];
    for (const p of psis) { const zr = Math.cos(p), zi = Math.sin(p), nr = new Array(cr.length + 1).fill(0), ni = new Array(cr.length + 1).fill(0); for (let k = 0; k < cr.length; k++) { nr[k + 1] += cr[k]; ni[k + 1] += ci[k]; nr[k] -= cr[k] * zr - ci[k] * zi; ni[k] -= cr[k] * zi + ci[k] * zr; } cr = nr; ci = ni; }
    // 去掉公共相位：使中心对称时为实
    const N = cr.length, mid = (N - 1) / 2; let ph = 0; { const k = Math.floor(mid); ph = Math.atan2(ci[k], cr[k]); if (N % 2 === 0) { const p2 = Math.atan2(ci[k + 1], cr[k + 1]); ph = Math.atan2(Math.sin(ph) + Math.sin(p2), Math.cos(ph) + Math.cos(p2)); } }
    const w = cvec(N); let mx = 0;
    for (let k = 0; k < N; k++) { const c = Math.cos(-ph), s = Math.sin(-ph); w.re[k] = cr[k] * c - ci[k] * s; w.im[k] = cr[k] * s + ci[k] * c; mx = Math.max(mx, Math.hypot(w.re[k], w.im[k])); }
    for (let k = 0; k < N; k++) { w.re[k] /= mx; w.im[k] /= mx; } return w;
  }

  /* ---------- near field ---------- */
  function finiteRange(w, x, r, thetaDeg) {
    const st = Math.sin(rad(thetaDeg)); let re = 0, im = 0, s = 0;
    for (let n = 0; n < x.length; n++) { const R = Math.sqrt(r * r - 2 * r * x[n] * st + x[n] * x[n]), p = -TAU * (R - r), c = Math.cos(p) / R, q = Math.sin(p) / R; re += w.re[n] * c - w.im[n] * q; im += w.re[n] * q + w.im[n] * c; s += Math.hypot(w.re[n], w.im[n]); }
    return Math.hypot(re, im) * r / s;
  }
  // Point elements end at the outer centres. The two end cells extend another d/2 each.
  function lineDistances(N, d) {
    const span = (N - 1) * d, sampled = N * d;
    return { span, sampled, rff: farFieldDistance(span), firstNullDeg: deg(Math.asin(Math.min(1, 1 / sampled))) };
  }
  const farFieldDistance = (L) => 2 * L * L, edgePhaseErrDeg = (L, r) => deg(PI * L * L / (4 * r));

  /* ---------- planar（矩形栅格、可分离加权） ---------- */
  /* 方向性系数：θ 中点求积 × φ 等间隔；AFx、AFy 预先在细 u 网格上列表（线性插值） */
  function planarDirectivity(ax, ay, dx, dy, u0, v0, elem, q) {
    const xs = pos(ax.length, dx), ys = pos(ay.length, dy), wx = steer(ax, xs, u0), wy = steer(ay, ys, v0), M = 8193;
    const gx = afGrid(wx, xs, -1, 1, M), gy = afGrid(wy, ys, -1, 1, M), lk = (g, u) => { const t = (u + 1) * (M - 1) / 2, k = Math.min(M - 2, Math.floor(t)), f = t - k; return g[k] * (1 - f) + g[k + 1] * f; };
    const oneSided = elem === 'patch', nt = oneSided ? 180 : 360, np = 360, tmax = oneSided ? PI / 2 : PI; let integ = 0, pk = 0, pkT = 0, pkP = 0;
    for (let i = 0; i < nt; i++) {
      const th = (i + 0.5) * tmax / nt, st = Math.sin(th), ep = elementPower(elem, th, 0, q); let row = 0;
      for (let j = 0; j < np; j++) { const ph = j * TAU / np, a = lk(gx, st * Math.cos(ph)) * lk(gy, st * Math.sin(ph)), p = a * a * ep; row += p; if (p > pk) { pk = p; pkT = th; pkP = ph; } }
      integ += row * st * (tmax / nt) * (TAU / np);
    }
    // 峰值用解析位置细化（主瓣在 (u0,v0) 附近；单元包络会把它略微拉向法线，取网格最大与导向点之大者）
    const th0 = Math.asin(Math.min(1, Math.hypot(u0, v0))), a0 = lk(gx, u0) * lk(gy, v0), p0 = a0 * a0 * elementPower(elem, th0, 0, q);
    return { D: 4 * PI * Math.max(pk, p0) / integ, thetaPeak: deg(p0 >= pk ? th0 : pkT), phiPeak: deg(p0 >= pk ? Math.atan2(v0, u0) : pkP) };
  }
  /* u-v 栅瓣格点；lattice: 'rect' | 'tri'（棋盘式三角：阵元在 (m dx, n dy)，m+n 为偶） */
  function gratingPoints(lattice, dx, dy, u0, v0, range) {
    const out = [], R = range || 3;
    for (let p = -8; p <= 8; p++) for (let q = -8; q <= 8; q++) {
      if (!p && !q) continue; let u, v;
      if (lattice === 'tri') { if ((p + q) & 1) continue; u = u0 + p / (2 * dx); v = v0 + q / (2 * dy); } else { u = u0 + p / dx; v = v0 + q / dy; }
      if (Math.abs(u) <= R && Math.abs(v) <= R) out.push({ p, q, u, v, inside: u * u + v * v <= 1 });
    }
    return out;
  }
  /* 给定最大扫描角，栅瓣格点离原点的最小距离须 > 1 + sinθmax */
  function latticeClear(lattice, dx, dy, thetaMaxDeg) {
    let mind = Infinity; for (const g of gratingPoints(lattice, dx, dy, 0, 0, 20)) mind = Math.min(mind, Math.hypot(g.u, g.v));
    const need = 1 + Math.sin(rad(thetaMaxDeg)); return { minDist: mind, need, ok: mind > need, scanLimitDeg: mind - 1 >= 1 ? 90 : (mind - 1 <= 0 ? 0 : deg(Math.asin(mind - 1))) };
  }

  /* ---------- isomorph（薄封装） ---------- */
  function gratingOrders(ratio, sinThetaI) { const out = []; for (let m = -40; m <= 40; m++) { const s = sinThetaI + m / ratio; if (Math.abs(s) <= 1) out.push({ m, theta: deg(Math.asin(s)), u: s }); } return out; }

  /* ---------- 便捷：线阵一站式评估（工具与沙盒共用） ---------- */
  // 把探针固定在设计方向。目标 / 本次峰值可跨频率比较，其余两项以同样 N 路单位等幅半波阵为参照。
  function targetPower(r, theta0) {
    const n = r.x.length, power = afAbs(r.w, r.x, Math.sin(rad(theta0))) ** 2;
    const total = r.mt.peak ** 2 / (n * r.D);
    return { relative: power / (r.mt.peak ** 2), total, sameTotal: power / (n * n * total) };
  }
  function hasZeroPair(r) {
    return Number.isFinite(r.mt.fnbw) && r.mt.uNull.every(u => afAbs(r.w, r.x, u) < r.mt.peak * 1e-6);
  }
  function evalLinear(cfg) {
    const N = cfg.N, d = cfg.d, u0 = Math.sin(rad(cfg.theta0 || 0)), x = pos(N, d), a = cfg.amp || weights(cfg.weight || 'uniform', N, cfg);
    let ph = steerPhase0(N, d, u0); if (cfg.P != null && isFinite(cfg.P)) ph = quantize(ph, cfg.P, { dither: cfg.dither, seed: cfg.seed });
    let w = withPhase(a, ph), nullInfo = null;
    if (cfg.nulls && cfg.nulls.length) { nullInfo = nullProject(w, x, cfg.nulls.map((t) => Math.sin(rad(t)))); w = nullInfo.w; }
    if (cfg.sigAdB || cfg.sigPhiDeg || cfg.pFail) w = randomErrors(w, (cfg.sigAdB || 0) * Math.LN10 / 20, rad(cfg.sigPhiDeg || 0), cfg.pFail || 0, mulberry32(cfg.seed || 1));
    if (cfg.failed && cfg.failed.length) { w = { re: Float64Array.from(w.re), im: Float64Array.from(w.im) }; cfg.failed.forEach((i) => { if (i >= 0 && i < N) { w.re[i] = 0; w.im[i] = 0; } }); }
    let xe = x; if (cfg.fRatio && cfg.fRatio !== 1) { xe = Float64Array.from(x, (v) => v * cfg.fRatio); if (cfg.ttd) { const p2 = new Float64Array(N); for (let n = 0; n < N; n++) p2[n] = -TAU * n * d * u0 * (cfg.fRatio - 1); w = mulPhase(w, p2); } }
    // 固定相移的主分支随频率移动。若仍以设计角为搜索中心，窄波束可能已移出局部窗口。
    const ratio = cfg.fRatio || 1, steering = cfg.ttd ? u0 : u0 / ratio;
    const mt = metrics(w, xe, { near: cfg.near ?? steering, d: d * ratio, u0: steering });
    const D = directivity(w, xe, mt.uPeak);
    let p2 = 0; for (let i = 0; i < N; i++) p2 += w.re[i] * w.re[i] + w.im[i] * w.im[i];
    return { x: xe, w, a, mt, D, DdBi: dB10(D), etaT: mt.peak * mt.peak / (N * p2), frac: lobeFractions(mt), nullInfo };
  }

  const K = {
    PI, TAU, C0, dB20, dB10, rad, deg, clamp, sinc, pos, cvec, fromAmp, withPhase, steer, mulPhase,
    chebT, chebX0, chebyshev, taylor, binomial, weights, taperEff, taperEffC,
    afAt, afAbs, afGrid, afUniform, elementPower, metrics, directivity, lobeFractions, dMax,
    mulberry32, gauss, steerPhase0, quantize, randomErrors, meanSidelobeDb, squintAngle, instBandwidth,
    nullProject, zerosFromWeights, weightsFromZeros, finiteRange, farFieldDistance, edgePhaseErrDeg, lineDistances,
    planarDirectivity, gratingPoints, latticeClear, gratingOrders, evalLinear, targetPower, hasZeroPair, golden, bisect
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = K; else root.EM = K;
})(typeof window !== 'undefined' ? window : globalThis);

/* ==== ui.js ==== */
/* 界面基础设施：主题色、画布、控件、绘图原语、页面级状态（myArray / probeTheta）。 */
(function () {
  'use strict';
  const K = window.EM, UI = window.UI = {};
  const h = UI.h = function (tag, attrs) {
    const el = document.createElement(tag);
    if (attrs) for (const k in attrs) {
      const v = attrs[k]; if (v == null || v === false) continue;
      if (k === 'class') el.className = v; else if (k === 'html') el.innerHTML = v; else if (k === 'text') el.textContent = v;
      else if (k.slice(0, 2) === 'on') el.addEventListener(k.slice(2), v); else if (k === 'style') el.style.cssText = v; else el.setAttribute(k, v);
    }
    for (let i = 2; i < arguments.length; i++) { const c = arguments[i]; if (c == null || c === false) continue; if (Array.isArray(c)) c.forEach((x) => x && el.appendChild(x.nodeType ? x : document.createTextNode(x))); else el.appendChild(c.nodeType ? c : document.createTextNode(c)); }
    return el;
  };
  UI.$ = (s, r) => (r || document).querySelector(s); UI.$$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  UI.fmt = (v, n) => (v == null || !isFinite(v)) ? '—' : v.toFixed(n == null ? 2 : n).replace(/^-/, '−');
  UI.sgn = (v, n) => (v >= 0 ? '+' : '−') + Math.abs(v).toFixed(n == null ? 2 : n);

  /* ---------- 主题色 ---------- */
  let C = null;
  const hexrgb = (s) => { s = s.trim(); if (s[0] === '#') { if (s.length === 4) s = '#' + s[1] + s[1] + s[2] + s[2] + s[3] + s[3]; return [parseInt(s.slice(1, 3), 16), parseInt(s.slice(3, 5), 16), parseInt(s.slice(5, 7), 16)]; } const m = s.match(/[\d.]+/g) || [0, 0, 0]; return [+m[0], +m[1], +m[2]]; };
  UI.rgb = hexrgb;
  UI.C = function () {
    if (!C) { const cs = getComputedStyle(document.documentElement), g = (n) => cs.getPropertyValue('--c-' + n).trim(); C = {}; ['ink', 'ink2', 'ink3', 'paper', 'panel', 'sunk', 'rule', 'rule2', 'beam', 'phase', 'geom', 'amp', 'index', 'grating', 'approx', 'efield', 'hfield', 'visible', 'ok', 'night'].forEach((n) => { C[n] = g(n); }); C.dark = hexrgb(C.paper)[0] < 60; }
    return C;
  };
  UI.a = (col, al) => { const c = hexrgb(col); return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + al + ')'; };
  UI.mix = (c1, c2, t) => { const a = hexrgb(c1), b = hexrgb(c2); return 'rgb(' + Math.round(a[0] + (b[0] - a[0]) * t) + ',' + Math.round(a[1] + (b[1] - a[1]) * t) + ',' + Math.round(a[2] + (b[2] - a[2]) * t) + ')'; };
  const redraws = new Set();
  UI.onTheme = (fn) => redraws.add(fn);
  UI.themeChanged = function () { C = null; redraws.forEach((f) => { try { f(); } catch (e) { console.error(e); } }); };
  new MutationObserver(UI.themeChanged).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  if (window.matchMedia) { const mq = window.matchMedia('(prefers-color-scheme: dark)'); (mq.addEventListener ? mq.addEventListener.bind(mq, 'change') : mq.addListener.bind(mq))(UI.themeChanged); }
  UI.reduced = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- rAF 调度 ---------- */
  const pending = new Set(); let rafId = 0;
  UI.raf = function (fn) { pending.add(fn); if (!rafId) rafId = requestAnimationFrame(() => { rafId = 0; const fs = Array.from(pending); pending.clear(); fs.forEach((f) => { try { f(); } catch (e) { console.error(e); } }); }); };

  /* ---------- 画布 ---------- */
  UI.canvas = function (parent, opt) {
    const el = h('canvas', { role: 'img', 'aria-label': opt.label || '交互图' }); parent.appendChild(el);
    const cv = { el, ctx: el.getContext('2d'), w: 0, h: 0, dpr: 1, draw: null };
    const run = () => { if (cv.draw && cv.w) { cv.ctx.setTransform(cv.dpr, 0, 0, cv.dpr, 0, 0); cv.ctx.clearRect(0, 0, cv.w, cv.h); cv.draw(cv.ctx, cv.w, cv.h); } };
    cv.dirty = () => UI.raf(run);
    function fit() {
      const w = Math.max(240, Math.floor(parent.clientWidth)), hh = Math.round(typeof opt.h === 'function' ? opt.h(w) : opt.h), dpr = Math.min(2, window.devicePixelRatio || 1);
      if (w === cv.w && hh === cv.h && dpr === cv.dpr) return; cv.w = w; cv.h = hh; cv.dpr = dpr; el.width = Math.round(w * dpr); el.height = Math.round(hh * dpr); el.style.width = w + 'px'; el.style.height = hh + 'px'; cv.dirty();
    }
    if (window.ResizeObserver) new ResizeObserver(fit).observe(parent); else window.addEventListener('resize', fit);
    fit(); UI.onTheme(cv.dirty); return cv;
  };
  /* 指针拖动：start 返回"把手"则开始拖动 */
  UI.drag = function (el, o) {
    let hd = null; const xy = (e) => { const r = el.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    el.addEventListener('pointerdown', (e) => { const p = xy(e); hd = o.start(p[0], p[1], e); if (hd != null && hd !== false) { el.setPointerCapture(e.pointerId); e.preventDefault(); if (o.move) o.move(hd, p[0], p[1], e); } else hd = null; });
    el.addEventListener('pointermove', (e) => { const p = xy(e); if (hd != null) { o.move && o.move(hd, p[0], p[1], e); e.preventDefault(); } else if (o.hover) { const c = o.hover(p[0], p[1], e); el.style.cursor = c || ''; } });
    const up = (e) => { if (hd != null) { const t = hd; hd = null; o.end && o.end(t, e); } };
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    if (o.leave) el.addEventListener('pointerleave', () => { if (hd == null) o.leave(); });
  };
  UI.whenVisible = function (el, cb) { if (!window.IntersectionObserver) { cb(true); return; } new IntersectionObserver((es) => es.forEach((e) => cb(e.isIntersecting)), { rootMargin: '80px' }).observe(el); };

  /* ---------- 图标：一套线性图标（lucide），16px、1.5 描边、随文字颜色 ---------- */
  const IC = {
    'rotate-ccw': '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>',
    'arrow-left': '<path d="m12 19-7-7 7-7"/><path d="M19 12H5"/>', 'arrow-right': '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>',
    'arrow-down': '<path d="M12 5v14"/><path d="m19 12-7 7-7-7"/>', 'arrow-up-right': '<path d="M7 7h10v10"/><path d="M7 17 17 7"/>',
    plus: '<path d="M5 12h14"/><path d="M12 5v14"/>', x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>', check: '<path d="M20 6 9 17l-5-5"/>',
    contrast: '<circle cx="12" cy="12" r="10"/><path d="M12 18a6 6 0 0 0 0-12v12z"/>', move: '<path d="M12 2v20"/><path d="m15 19-3 3-3-3"/><path d="m19 9 3 3-3 3"/><path d="M2 12h20"/><path d="m5 9-3 3 3 3"/><path d="m9 5 3-3 3 3"/>'
  };
  UI.icon = (n) => '<svg class="ic" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (IC[n] || '') + '</svg>';
  UI.icons = (root) => UI.$$('i[data-ic]', root).forEach((el) => { el.outerHTML = UI.icon(el.dataset.ic); });

  /* ---------- 控件 ---------- */
  let uid = 0;
  UI.slider = function (o) {
    const id = 'c' + (++uid), inp = h('input', { type: 'range', id, min: o.min, max: o.max, step: o.step, value: o.value }), out = h('output', { for: id });
    const el = h('div', { class: 'sl', 'data-tok': o.tok || '' }, h('label', { for: id, html: o.label }), inp, out);
    const fmt = o.fmt || ((v) => String(v));
    const paint = (v = +inp.value) => {
      out.textContent = fmt(v);
      if (o.exact) inp.setAttribute('aria-valuetext', out.textContent);
      inp.style.setProperty('--p', ((v - o.min) / (o.max - o.min) * 100) + '%');
    };
    inp.addEventListener('input', () => { paint(); o.on && o.on(+inp.value); }); paint();
    return { el, input: inp, get: () => +inp.value, set(v) { inp.value = v; paint(o.exact ? v : +inp.value); }, enable(b) { inp.disabled = !b; }, range(min, max) { o.min = min; o.max = max; inp.min = min; inp.max = max; paint(); } };
  };
  UI.seg = function (opts, value, on, label) {
    const el = h('div', { class: 'seg', role: 'group', 'aria-label': label || '' }), bs = [];
    opts.forEach((op) => { const b = h('button', { type: 'button', 'aria-pressed': String(op.v === value), html: op.label, onclick: () => { api.set(op.v); on && on(op.v); } }); b._v = op.v; bs.push(b); el.appendChild(b); });
    const api = { el, v: value, set(v) { api.v = v; bs.forEach((b) => b.setAttribute('aria-pressed', String(b._v === v))); }, get: () => api.v };
    return api;
  };
  UI.check = function (label, value, on) { const inp = h('input', { type: 'checkbox', id: 'c' + (++uid) }); inp.checked = !!value; inp.addEventListener('change', () => on && on(inp.checked)); return { el: h('label', { class: 'chk' }, inp, h('span', { html: label })), set(v) { inp.checked = !!v; }, get: () => inp.checked }; };
  UI.btn = (label, on, cls) => h('button', { type: 'button', class: 'ibtn ' + (cls || 'sm'), html: label, onclick: on });
  UI.select = function (opts, value, on, label) { const s = h('select', { class: 'sel', id: 'c' + (++uid), 'aria-label': label || '' }); opts.forEach((o) => { const op = h('option', { value: o.v, text: o.label }); s.appendChild(op); }); s.value = value; s.addEventListener('change', () => on && on(s.value)); return { el: s, set(v) { s.value = v; }, get: () => s.value }; };
  UI.row = function (label) { const el = h('div', { class: 'row' }, label ? h('span', { class: 'lb', html: label }) : null); for (let i = 1; i < arguments.length; i++) if (arguments[i]) el.appendChild(arguments[i].el || arguments[i]); return el; };
  UI.group = function (title) { const b = h('div', { class: 'grp-b grp' }), el = h('div', { class: 'grp' }, h('div', { class: 'grp-t', text: title }), b); for (let i = 1; i < arguments.length; i++) if (arguments[i]) b.appendChild(arguments[i].el || arguments[i]); el.body = b; return el; };
  UI.readouts = function (defs) {
    const el = h('div', { class: 'ro-list' }), map = {};
    defs.forEach((d) => { const v = h('span', { class: 'v' }), s = h('span', { class: 's' }), r = h('div', { class: 'ro' }, h('span', { class: 'k', html: d.label }), v, s); s.style.display = 'none'; map[d.k] = { r, v, s }; el.appendChild(r); });
    return { el, set(k, val, sub, cls, subWarn) { const m = map[k]; if (!m) return; m.v.innerHTML = val; if (sub) { m.s.style.display = ''; m.s.innerHTML = sub; m.s.className = 's' + (subWarn ? ' warn' : ''); } else m.s.style.display = 'none'; m.r.className = 'ro' + (cls ? ' ' + cls : ''); }, show(k, b) { if (map[k]) map[k].r.style.display = b ? '' : 'none'; } };
  };
  UI.frame = function (root, o) {
    root.classList.add('sb'); root.innerHTML = ''; root.id = root.id || ('sb-' + o.id + '-' + (++uid));
    const tools = h('div', { class: 'row' }), head = h('div', { class: 'sb-head' }, h('span', { class: 'sb-id', text: o.id }), h('span', { class: 'sb-title', text: o.title }), o.sub ? h('span', { class: 'sb-sub', html: o.sub }) : null, h('span', { class: 'sp' }), tools);
    const body = h('div', { class: 'sb-body ' + (o.cols || '') }); root.appendChild(head); root.appendChild(body);
    return { root, head, tools, body, foot(html) { const f = h('div', { class: 'sb-foot', html: html || '' }); root.appendChild(f); return f; } };
  };
  /* 提示气泡 */
  const tipEl = h('div', { class: 'tip', role: 'tooltip' }); document.addEventListener('DOMContentLoaded', () => document.body.appendChild(tipEl));
  UI.tip = function (html, x, y) { if (!html) { tipEl.classList.remove('on'); return; } tipEl.innerHTML = html; tipEl.classList.add('on'); const w = tipEl.offsetWidth; tipEl.style.left = Math.max(6, Math.min(window.innerWidth - w - 6, x + 12)) + 'px'; tipEl.style.top = (y + 14) + 'px'; };

  /* ---------- 绘图原语 ---------- */
  UI.font = (px, mono, bold) => (bold ? '500 ' : '') + Math.max(11, Math.round(px)) + 'px ' + (mono ? '"JetBrains Mono","Cascadia Mono",Consolas,monospace' : 'Inter,"Noto Sans SC","Noto Sans CJK SC","PingFang SC","Microsoft YaHei",sans-serif');
  /* 直角坐标框：返回 X()、Y() 映射 */
  UI.rect = function (ctx, b, o) {
    const c = UI.C(), X = (v) => b.x + (v - o.xmin) / (o.xmax - o.xmin) * b.w, Y = (v) => b.y + b.h - (v - o.ymin) / (o.ymax - o.ymin) * b.h;
    ctx.save(); ctx.lineWidth = 1; ctx.font = UI.font(10.5, true); ctx.fillStyle = c.ink3; ctx.strokeStyle = c.rule;
    (o.yticks || []).forEach((t) => { const y = Math.round(Y(t)) + 0.5; ctx.beginPath(); ctx.moveTo(b.x, y); ctx.lineTo(b.x + b.w, y); ctx.stroke(); ctx.textAlign = 'right'; ctx.textBaseline = 'middle'; ctx.fillText(o.yfmt ? o.yfmt(t) : String(t), b.x - 6, y); });
    (o.xticks || []).forEach((t) => { const x = Math.round(X(t)) + 0.5; ctx.beginPath(); ctx.moveTo(x, b.y); ctx.lineTo(x, b.y + b.h); ctx.stroke(); ctx.textAlign = 'center'; ctx.textBaseline = 'top'; ctx.fillText(o.xfmt ? o.xfmt(t) : String(t), x, b.y + b.h + 5); });
    ctx.strokeStyle = c.rule2; ctx.strokeRect(Math.round(b.x) + 0.5, Math.round(b.y) + 0.5, Math.round(b.w), Math.round(b.h));
    ctx.font = UI.font(11); ctx.fillStyle = c.ink2;
    if (o.xlabel) { ctx.textAlign = 'right'; ctx.textBaseline = 'top'; ctx.fillText(o.xlabel, b.x + b.w, b.y + b.h + 19); }
    if (o.ylabel) { ctx.textAlign = 'left'; ctx.textBaseline = 'bottom'; ctx.fillText(o.ylabel, b.x - 30, b.y - 6); }
    ctx.restore(); return { X, Y, b };
  };
  UI.clipBox = (ctx, b) => { ctx.beginPath(); ctx.rect(b.x, b.y, b.w, b.h); ctx.clip(); };
  /* 半圆极坐标（θ ∈ [−90°, 90°]，0° 朝上）。lin=true 为线性幅度，否则 dB */
  UI.polar = function (ctx, cx, cy, R, o) {
    o = o || {}; const c = UI.C(), floor = o.floor || -40, lin = !!o.lin;
    const rr = (v) => lin ? R * K.clamp(v, 0, 1) : R * K.clamp(1 + v / (-floor), 0, 1);
    const pt = (tdeg, v) => { const t = K.rad(tdeg), r = rr(v); return [cx + r * Math.sin(t), cy - r * Math.cos(t)]; };
    ctx.save(); ctx.lineWidth = 1; ctx.strokeStyle = c.rule; ctx.fillStyle = c.ink3; ctx.font = UI.font(10, true);
    const rings = lin ? [0.25, 0.5, 0.75, 1] : []; if (!lin) for (let d = 0; d > floor; d -= 10) rings.push(d);
    rings.forEach((v) => { ctx.beginPath(); ctx.arc(cx, cy, rr(v), Math.PI, 2 * Math.PI); ctx.stroke(); if (o.labels !== false && rr(v) > 14) { ctx.textAlign = 'center'; ctx.textBaseline = 'top'; ctx.fillText(lin ? String(v) : (v === 0 ? '0 dB' : String(v).replace('-', '−')), cx - rr(v), cy + 4); } });
    for (let t = -90; t <= 90; t += 30) { const p = pt(t, lin ? 1 : 0); ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(p[0], p[1]); ctx.stroke(); if (o.labels !== false) { const q = [cx + (R + 11) * Math.sin(K.rad(t)), cy - (R + 11) * Math.cos(K.rad(t))]; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(String(t).replace('-', '−') + '°', q[0], q[1] + (Math.abs(t) === 90 ? -8 : 0)); } }
    ctx.strokeStyle = c.rule2; ctx.beginPath(); ctx.moveTo(cx - R, cy + 0.5); ctx.lineTo(cx + R, cy + 0.5); ctx.stroke(); ctx.restore();
    return { pt, rr };
  };
  /* 在半圆极坐标上画方向图；f(thetaDeg) 返回线性幅度（已归一化） */
  UI.polarCurve = function (ctx, P, f, o) {
    o = o || {}; const lin = !!o.lin; ctx.save(); ctx.beginPath(); ctx.moveTo(P.pt(0, lin ? 0 : -1e9)[0], P.pt(0, lin ? 0 : -1e9)[1]);
    const st = o.step || 0.5; for (let t = -90; t <= 90 + 1e-9; t += st) { const v = f(t), p = P.pt(t, lin ? v : K.dB20(v)); ctx.lineTo(p[0], p[1]); }
    ctx.closePath(); if (o.fill) { ctx.fillStyle = o.fill; ctx.fill(); } ctx.strokeStyle = o.stroke; ctx.lineWidth = o.lw || 2; ctx.lineJoin = 'round'; if (o.dash) ctx.setLineDash(o.dash); ctx.stroke(); ctx.restore();
  };
  UI.gridAt = function (g, u) { const M = g.length, t = (K.clamp(u, -1, 1) + 1) * (M - 1) / 2, k = Math.min(M - 2, Math.floor(t)), f = t - k; return g[k] * (1 - f) + g[k + 1] * f; };
  UI.probeLine = function (ctx, x0, y0, x1, y1, handle) { const c = UI.C(); ctx.save(); ctx.strokeStyle = c.geom; ctx.lineWidth = 1.25; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); if (handle !== false) { ctx.fillStyle = c.panel; ctx.beginPath(); ctx.arc(x1, y1, 5, 0, 7); ctx.fill(); ctx.lineWidth = 2; ctx.stroke(); } ctx.restore(); };
  UI.label = function (ctx, txt, x, y, o) { o = o || {}; const c = UI.C(); ctx.save(); ctx.font = UI.font(o.px || 11, o.mono !== false, o.bold); const w = ctx.measureText(txt).width; let ax = o.align || 'left', bx = ax === 'center' ? x - w / 2 : ax === 'right' ? x - w : x; if (o.bg !== false) { ctx.fillStyle = UI.a(c.panel, 0.86); ctx.fillRect(bx - 4, y - 8, w + 8, 16); } ctx.fillStyle = o.color || c.ink2; ctx.textBaseline = 'middle'; ctx.textAlign = 'left'; ctx.fillText(txt, bx, y); ctx.restore(); return w; };
  UI.arrow = function (ctx, x0, y0, x1, y1, col, lw, head) { const a = Math.atan2(y1 - y0, x1 - x0), L = Math.hypot(x1 - x0, y1 - y0), hl = Math.min(head || 7, L * 0.6); ctx.save(); ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = lw || 1.5; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1 - Math.cos(a) * hl * 0.7, y1 - Math.sin(a) * hl * 0.7); ctx.stroke(); ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x1 - hl * Math.cos(a - 0.38), y1 - hl * Math.sin(a - 0.38)); ctx.lineTo(x1 - hl * Math.cos(a + 0.38), y1 - hl * Math.sin(a + 0.38)); ctx.closePath(); ctx.fill(); ctx.restore(); };
  UI.hatch = function (ctx, x, y, w, hh, col) { ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, hh); ctx.clip(); ctx.strokeStyle = col; ctx.lineWidth = 1; for (let i = -hh; i < w; i += 6) { ctx.beginPath(); ctx.moveTo(x + i, y + hh); ctx.lineTo(x + i + hh, y); ctx.stroke(); } ctx.restore(); };

  /* ---------- 三维：正交投影 + 画家算法 ---------- */
  UI.proj = function (v) { const ca = Math.cos(v.az), sa = Math.sin(v.az), ce = Math.cos(v.el), se = Math.sin(v.el); return function (x, y, z) { const x1 = x * ca + y * sa, y1 = -x * sa + y * ca; return [v.cx + v.s * x1, v.cy - v.s * (z * ce + y1 * se), -y1 * ce + z * se]; }; };
  /* 曲面：verts 为 (nt+1)×(np+1) 的 xyz 网格，val 为每个顶点的 0..1 强度。返回待排序的面片列表 */
  UI.surfaceQuads = function (P, verts, val, nt, np, colFn, out) {
    const idx = (i, j) => (i * (np + 1) + j) * 3, L = [0.35, -0.5, 0.79];
    for (let i = 0; i < nt; i++) for (let j = 0; j < np; j++) {
      const a = idx(i, j), b = idx(i + 1, j), c2 = idx(i + 1, j + 1), d = idx(i, j + 1);
      const v = (val[a / 3] + val[b / 3] + val[c2 / 3] + val[d / 3]) / 4; if (v < 0.004) continue;
      const pa = P(verts[a], verts[a + 1], verts[a + 2]), pb = P(verts[b], verts[b + 1], verts[b + 2]), pc = P(verts[c2], verts[c2 + 1], verts[c2 + 2]), pd = P(verts[d], verts[d + 1], verts[d + 2]);
      const ux = verts[c2] - verts[a], uy = verts[c2 + 1] - verts[a + 1], uz = verts[c2 + 2] - verts[a + 2], vx = verts[d] - verts[b], vy = verts[d + 1] - verts[b + 1], vz = verts[d + 2] - verts[b + 2];
      let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const nl = Math.hypot(nx, ny, nz) || 1; const sh = Math.abs(nx * L[0] + ny * L[1] + nz * L[2]) / nl;
      out.push({ z: (pa[2] + pb[2] + pc[2] + pd[2]) / 4, p: [pa, pb, pc, pd], col: colFn(v, 0.62 + 0.38 * sh) });
    }
    return out;
  };
  UI.paintQuads = function (ctx, qs, stroke) { qs.sort((a, b) => a.z - b.z); for (const q of qs) { ctx.beginPath(); ctx.moveTo(q.p[0][0], q.p[0][1]); for (let i = 1; i < q.p.length; i++) ctx.lineTo(q.p[i][0], q.p[i][1]); ctx.closePath(); ctx.fillStyle = q.col; ctx.fill(); if (stroke !== false) { ctx.strokeStyle = q.sc || q.col; ctx.lineWidth = q.lw || 0.6; ctx.stroke(); } } };

  /* ---------- 页面级状态 ---------- */
  const subs = {};
  const S = UI.store = {
    my: { N: 16, d: 0.5, weight: 'uniform', sll: 30, nbar: 4, theta0: 0 }, probe: 30, pred: {}, gates: {}, badges: {}, mc: {}, snaps: {},
    on(ev, fn) { (subs[ev] = subs[ev] || []).push(fn); }, emit(ev, d) { (subs[ev] || []).forEach((f) => { try { f(d); } catch (e) { console.error(e); } }); },
    save() { try { localStorage.setItem('ch05.state', JSON.stringify({ my: S.my, pred: S.pred, gates: S.gates, badges: S.badges, mc: S.mc })); } catch (e) { /* 存不了就算了 */ } },
    load() { try { const o = JSON.parse(localStorage.getItem('ch05.state') || 'null'); if (o) { Object.assign(S.my, o.my || {}); S.pred = o.pred || {}; S.gates = o.gates || {}; S.badges = o.badges || {}; S.mc = o.mc || {}; } } catch (e) { /* 忽略 */ } },
    setMy(p) { Object.assign(S.my, p); S.save(); S.emit('my', S.my); }, setProbe(t, src) { S.probe = K.clamp(t, -90, 90); S.emit('probe', src); },
    myLabel() { const m = S.my, wn = { uniform: '均匀', cheb: '切比雪夫 −' + m.sll + ' dB', taylor: '泰勒 −' + m.sll + ' dB', cosine: '余弦', hann: '汉宁', binomial: '二项式', custom: '自定义' }[m.weight] || m.weight; return 'N=' + m.N + ' · d=' + m.d.toFixed(2) + 'λ · ' + wn; }
  };
  S.load();

  /* ---------- 沙盒注册 ---------- */
  UI.SB = {}; UI.inst = [];
  UI.mount = function (el) { const id = el.dataset.sb, ctor = UI.SB[id]; if (!ctor) { el.textContent = '（' + id + ' 未实现）'; return; } let opts = {}; try { opts = JSON.parse(el.dataset.opts || '{}'); } catch (e) { console.error('opts', id, e); } const api = ctor(el, opts) || {}; api.id = id; api.root = el; UI.inst.push(api); return api; };
  UI.findSB = function (id, near) { const sec = near && near.closest('.sec'); let hit = null; if (sec) hit = UI.inst.find((a) => a.id === id && sec.contains(a.root)); return hit || UI.inst.find((a) => a.id === id) || null; };
  UI.flash = function (el) { el.classList.remove('flash-ok'); void el.offsetWidth; el.classList.add('flash-ok'); };
  UI.snap = function (key, canvas) { try { const t = document.createElement('canvas'); t.width = 264; t.height = 148; const c = t.getContext('2d'), r = Math.max(264 / canvas.width, 148 / canvas.height); c.fillStyle = UI.C().panel; c.fillRect(0, 0, 264, 148); c.drawImage(canvas, (264 - canvas.width * r) / 2, (148 - canvas.height * r) / 2, canvas.width * r, canvas.height * r); S.snaps[key] = t.toDataURL('image/jpeg', 0.72); S.emit('snap', key); } catch (e) { /* 忽略 */ } };
  /* "我的阵列"工具条按钮 */
  UI.myTools = function (fr, api, preset) {
    fr.tools.appendChild(UI.btn('用我的阵列', () => { const m = S.my; api.set({ N: m.N, d: m.d, weight: m.weight, sll: m.sll, nbar: m.nbar }); }, 'sm ghost'));
    fr.tools.appendChild(UI.btn(UI.icon('rotate-ccw') + '本节预设', () => api.set(preset()), 'sm ghost'));
  };
})();

/* ==== sb_a.js ==== */
/* S1 波纹水槽 · S2 乘积三联图 */
(function () {
  'use strict';
  const K = window.EM, UI = window.UI, h = UI.h, S = UI.store, f2 = UI.fmt;

  /* ================= S1：波纹水槽 ================= */
  UI.SB.S1 = function (root, opts) {
    const st = Object.assign({ N: 2, d: 0.5, beta: 0, view: 'field', speed: 0.5, show_rays: false }, opts.state || {}), preset = Object.assign({}, st);
    const fr = UI.frame(root, { id: 'S1', title: '波纹水槽', sub: '两个波源的干涉；远处半圆上的亮暗就是方向图', cols: 'cols-2' });
    const main = h('div', { class: 'sb-main' }), side = h('div', { class: 'sb-side' }); fr.body.appendChild(main); fr.body.appendChild(side);
    const XW = 10, Z0 = -1.4, Z1 = 11.4, RING = 8, cv = UI.canvas(main, { h: (w) => Math.round(w * (Z1 - Z0) / (2 * XW)), label: '波纹场图' });
    const cap = h('div', { class: 'figcap', text: '显示采用幅度压缩映射（|E| 的 0.5 次方）；橙 / 蓝为正 / 负半周。拖动波源改间距，拖动环上的圆点改观察方向。' }); main.appendChild(cap);
    const GW = 500, GH = Math.round(GW * (Z1 - Z0) / (2 * XW)), fld = document.createElement('canvas'); fld.width = GW; fld.height = GH; const fctx = fld.getContext('2d'), img = fctx.createImageData(GW, GH), Ar = new Float32Array(GW * GH), Ai = new Float32Array(GW * GH), Rc = new Float32Array(GW * GH);
    let lock = null, marks = [], phase = 0, needField = true, ring = null;
    const sl = {
      N: UI.slider({ label: '<i>N</i> 阵元数', tok: 'index', min: 2, max: 8, step: 1, value: st.N, on: (v) => upd({ N: v }) }),
      d: UI.slider({ label: '<i>d</i>/λ 间距', tok: 'geom', min: 0.05, max: 2, step: 0.01, value: st.d, fmt: (v) => v.toFixed(2), on: (v) => upd({ d: v }) }),
      beta: UI.slider({ label: '<i>β</i> 递进相位', tok: 'phase', min: -180, max: 180, step: 1, value: st.beta, fmt: (v) => v + '°', on: (v) => upd({ beta: v }) }),
      speed: UI.slider({ label: '动画速度', min: 0, max: 2, step: 0.05, value: st.speed, fmt: (v) => v.toFixed(2) + ' 周/秒', on: (v) => { st.speed = v; loop(); } })
    };
    const segView = UI.seg([{ v: 'field', label: '瞬时场' }, { v: 'power', label: '时间平均强度' }], st.view, (v) => upd({ view: v })), ckRay = UI.check('显示射线与程差', st.show_rays, (v) => upd({ show_rays: v }));
    side.appendChild(UI.group('参数', sl.N, sl.d, sl.beta, h('div', { class: 'lockmsg', html: '<span class="c-phase">β &lt; 0</span>：后一个源落后，波束偏向它那一侧（+x）。' })));
    side.appendChild(UI.group('显示', UI.row(null, segView), ckRay, sl.speed));
    const pol = h('div'); side.appendChild(UI.group('探测环上的方向图', pol)); const pcv = UI.canvas(pol, { h: 132, label: '探测环方向图' });
    const ro = UI.readouts([{ k: 'pd', label: '相邻阵元程差 <i>d</i>·sinθ' }, { k: 'psi', label: '相位差 ψ = kd·sinθ + β' }, { k: 'af', label: '探针方向 |AF| / N' }, { k: 'nulls', label: '零点方向' }]); side.appendChild(ro.el);
    UI.myTools(fr, { set: (p) => upd({ N: Math.min(8, p.N), d: p.d }) }, () => preset);
    const xs = () => K.pos(st.N, st.d), wts = () => { const N = st.N, ph = new Float64Array(N); for (let n = 0; n < N; n++) ph[n] = K.rad(st.beta) * (n - (N - 1) / 2); return K.withPhase(new Float64Array(N).fill(1), ph); };
    function field() {
      const x = xs(), w = wts(), N = st.N; Ar.fill(0); Ai.fill(0);
      for (let n = 0; n < N; n++) for (let j = 0; j < GH; j++) { const z = Z1 - (j + 0.5) / GH * (Z1 - Z0), z2 = z * z; for (let i = 0; i < GW; i++) { const xx = -XW + (i + 0.5) / GW * 2 * XW - x[n], R = Math.max(0.05, Math.sqrt(xx * xx + z2)), p = -K.TAU * R, c = Math.cos(p) / R, s = Math.sin(p) / R, k = j * GW + i; Ar[k] += w.re[n] * c - w.im[n] * s; Ai[k] += w.re[n] * s + w.im[n] * c; } }
      for (let j = 0; j < GH; j++) { const z = Z1 - (j + 0.5) / GH * (Z1 - Z0); for (let i = 0; i < GW; i++) { const xx = -XW + (i + 0.5) / GW * 2 * XW; Rc[j * GW + i] = Math.max(0.3, Math.hypot(xx, z)); } }
      ring = []; for (let t = -90; t <= 90; t += 1) ring.push(K.finiteRange(w, x, RING, t)); needField = false;
    }
    function paintField() {
      const c = UI.C(), bg = UI.rgb(c.panel), pos = UI.rgb(c.hfield), neg = UI.rgb(c.beam), D = img.data, cp = Math.cos(phase), sp = Math.sin(phase), ref = 0.42 * Math.sqrt(st.N), N = st.N;
      if (st.view === 'field') for (let k = 0, n = GW * GH; k < n; k++) { const v = Ar[k] * cp - Ai[k] * sp, a = Math.min(1, Math.sqrt(Math.abs(v) / ref)), col = v >= 0 ? pos : neg, o = k * 4; D[o] = bg[0] + (col[0] - bg[0]) * a; D[o + 1] = bg[1] + (col[1] - bg[1]) * a; D[o + 2] = bg[2] + (col[2] - bg[2]) * a; D[o + 3] = 255; }
      else for (let k = 0, n = GW * GH; k < n; k++) { const m = Math.hypot(Ar[k], Ai[k]) * Rc[k] / N, a = K.clamp(1 + 20 * Math.log10(Math.max(m, 1e-6)) / 30, 0, 1), o = k * 4; D[o] = bg[0] + (neg[0] - bg[0]) * a; D[o + 1] = bg[1] + (neg[1] - bg[1]) * a; D[o + 2] = bg[2] + (neg[2] - bg[2]) * a; D[o + 3] = 255; }
      fctx.putImageData(img, 0, 0);
    }
    cv.draw = function (ctx, w, hh) {
      if (needField) field(); paintField(); const c = UI.C(), s = w / (2 * XW), X = (x) => w / 2 + x * s, Z = (z) => (Z1 - z) * s, x = xs(), N = st.N, pt = S.probe, pr = K.rad(pt);
      ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high'; ctx.drawImage(fld, 0, 0, w, hh);
      ctx.strokeStyle = UI.a(c.ink, 0.25); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(0, Z(0) + 0.5); ctx.lineTo(w, Z(0) + 0.5); ctx.stroke();
      // 探测环：环上向外的短柱 = 该方向（有限距离上）的场强
      const mx = Math.max.apply(null, ring) || 1; ctx.strokeStyle = UI.a(c.ink, 0.45); ctx.beginPath(); ctx.arc(X(0), Z(0), RING * s, Math.PI, 2 * Math.PI); ctx.stroke();
      ctx.strokeStyle = c.ink; ctx.lineWidth = Math.max(1.2, s * RING * Math.PI / 180 * 0.55);
      for (let i = 0; i < ring.length; i++) { const t = K.rad(-90 + i), v = ring[i] / mx, r0 = RING * s, r1 = r0 + v * 1.05 * s; ctx.globalAlpha = 0.12 + 0.7 * v; ctx.beginPath(); ctx.moveTo(X(0) + r0 * Math.sin(t), Z(0) - r0 * Math.cos(t)); ctx.lineTo(X(0) + r1 * Math.sin(t), Z(0) - r1 * Math.cos(t)); ctx.stroke(); } ctx.globalAlpha = 1;
      marks.forEach((m) => { const t = K.rad(m.theta), r = (RING + 1.5) * s, px = X(0) + r * Math.sin(t), py = Z(0) - r * Math.cos(t); ctx.fillStyle = c.grating; ctx.beginPath(); ctx.moveTo(px, py - 7); ctx.lineTo(px + 6, py + 5); ctx.lineTo(px - 6, py + 5); ctx.closePath(); ctx.fill(); UI.label(ctx, m.label, px, py + 16, { align: 'center', color: c.grating, mono: false }); });
      // 射线与程差
      if (st.show_rays) {
        ctx.strokeStyle = UI.a(c.geom, 0.75); ctx.lineWidth = 1.2; for (let n = 0; n < N; n++) { ctx.beginPath(); ctx.moveTo(X(x[n]), Z(0)); ctx.lineTo(X(x[n] + 7 * Math.sin(pr)), Z(7 * Math.cos(pr))); ctx.stroke(); }
        if (Math.abs(pt) > 1.5) { // 相邻两元之间的直角三角形
          const i0 = Math.floor((N - 1) / 2), a = pt > 0 ? x[i0] : x[i0 + 1], b = pt > 0 ? x[i0 + 1] : x[i0], pd = st.d * Math.abs(Math.sin(pr)), fx = a + pd * Math.sin(pr) * Math.sign(pt), fz = pd * Math.cos(pr);
          ctx.strokeStyle = c.geom; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(X(a), Z(0)); ctx.lineTo(X(fx), Z(fz)); ctx.stroke(); ctx.lineWidth = 1; ctx.setLineDash([3, 3]); ctx.beginPath(); ctx.moveTo(X(b), Z(0)); ctx.lineTo(X(fx), Z(fz)); ctx.stroke(); ctx.setLineDash([]);
          UI.label(ctx, '程差 ' + f2(st.d * Math.sin(pr), 3) + ' λ', X((a + fx) / 2) + (pt > 0 ? -8 : 8), Z(fz / 2) - 12, { align: pt > 0 ? 'right' : 'left', color: c.geom });
        }
      }
      UI.probeLine(ctx, X(0), Z(0), X(RING * Math.sin(pr)), Z(RING * Math.cos(pr)));
      UI.label(ctx, 'θ = ' + f2(pt, 1) + '°', X((RING + 0.5) * Math.sin(pr)) + (pt >= 0 ? 8 : -8), Z((RING + 0.5) * Math.cos(pr)) - 4, { align: pt >= 0 ? 'left' : 'right', color: c.geom });
      for (let n = 0; n < N; n++) { ctx.fillStyle = c.panel; ctx.strokeStyle = c.ink; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(X(x[n]), Z(0), 5, 0, 7); ctx.fill(); ctx.stroke(); }
      if (N <= 4) { ctx.strokeStyle = c.geom; ctx.lineWidth = 1; const y = Z(0) + 16; ctx.beginPath(); ctx.moveTo(X(x[0]), y); ctx.lineTo(X(x[1]), y); ctx.moveTo(X(x[0]), y - 4); ctx.lineTo(X(x[0]), y + 4); ctx.moveTo(X(x[1]), y - 4); ctx.lineTo(X(x[1]), y + 4); ctx.stroke(); UI.label(ctx, 'd = ' + st.d.toFixed(2) + 'λ', X((x[0] + x[1]) / 2), y + 12, { align: 'center', color: c.geom, bg: false }); }
      ctx.fillStyle = c.ink3; ctx.font = UI.font(10.5, true); ctx.textAlign = 'left'; ctx.fillText('x →', 8, Z(0) - 6); ctx.fillText('探测环 r = 8λ', X(-RING) + 6, Z(0) - 6);
      st._s = s; st._X = X; st._Z = Z; sideUpdate();
    };
    pcv.draw = function (ctx, w, hh) {
      const c = UI.C(), R = Math.min(hh - 26, w / 2 - 30), P = UI.polar(ctx, w / 2, hh - 8, R, { lin: true, labels: false }), x = xs(), wt = wts(), N = st.N, mx = Math.max.apply(null, ring || [1]) || 1;
      UI.polarCurve(ctx, P, (t) => K.afAbs(wt, x, Math.sin(K.rad(t))) / N, { lin: true, stroke: c.ink3, lw: 1.2, dash: [4, 3], step: 1 });
      UI.polarCurve(ctx, P, (t) => ring[Math.round(K.clamp(t, -90, 90) + 90)] / mx, { lin: true, stroke: c.beam, fill: UI.a(c.beam, 0.08), step: 1 });
      const p = P.pt(S.probe, 1); UI.probeLine(ctx, w / 2, hh - 8, p[0], p[1], false);
      ctx.font = UI.font(10); ctx.fillStyle = c.beam; ctx.textAlign = 'left'; ctx.fillText('— 环上（r = 8λ）', 4, 10); ctx.fillStyle = c.ink3; ctx.fillText('--- 远场近似', 4, 23);
    };
    function sideUpdate() {
      const x = xs(), w = wts(), N = st.N, u = Math.sin(K.rad(S.probe)), psi = 360 * st.d * u + st.beta, af = K.afAbs(w, x, u) / N;
      ro.set('pd', f2(st.d * u, 3) + ' <small>λ</small>');
      ro.set('psi', '<span class="c-phase">' + f2(psi, 1) + '°</span>');
      // 理想等幅阵的解析零点。不要把浮点残差解释成可测的动态范围。
      const turns = N * psi / 360;
      const exactNull = Math.abs(turns - Math.round(turns)) < 1e-12 && Math.round(turns) % N !== 0;
      ro.set('af', f2(af, 3), exactNull ? '理想零点 · −∞ dB' : f2(K.dB20(af), 1) + ' dB');
      const nl = [];
      const minOrder = Math.ceil(N * (st.beta / 360 - st.d) - 1e-10);
      const maxOrder = Math.floor(N * (st.beta / 360 + st.d) + 1e-10);
      for (let m = minOrder; m <= maxOrder; m++) {
        if (m % N === 0) continue;
        const uu = K.clamp((m / N - st.beta / 360) / st.d, -1, 1);
        nl.push(f2(K.deg(Math.asin(uu)), 1) + '°');
      }
      ro.set('nulls', nl.length ? (nl.length > 4 ? nl.length + ' 个' : nl.join(' ')) : '无');
    }
    function upd(p, silent) { for (const k in p) { if (k === 'probeTheta') { S.setProbe(p[k], 'S1'); continue; } st[k] = p[k]; if (sl[k]) sl[k].set(p[k]); } if (p.view) segView.set(p.view); if ('show_rays' in p) ckRay.set(p.show_rays); needField = true; cv.dirty(); pcv.dirty(); if (!silent) S.emit('sb', api); }
    UI.drag(cv.el, {
      start(x, y) { if (!st._X) return null; const pr = K.rad(S.probe), px = st._X(RING * Math.sin(pr)), py = st._Z(RING * Math.cos(pr)); if (Math.hypot(x - px, y - py) < 22) return 'probe'; if (Math.abs(y - st._Z(0)) < 16 && !(lock && lock.indexOf('d') < 0)) return 'src'; if (y < st._Z(0.5)) return 'probe'; return null; },
      move(hd, x, y) { if (hd === 'probe') { const t = K.deg(Math.atan2(x - st._X(0), st._Z(0) - y)); S.setProbe(K.clamp(t, -90, 90), 'S1'); } else { const half = Math.abs(x - st._X(0)) / st._s, d = K.clamp(2 * half / (st.N - 1), 0.05, 2); upd({ d: Math.round(d * 100) / 100 }); } },
      hover(x, y) { if (!st._X) return ''; const pr = K.rad(S.probe); if (Math.hypot(x - st._X(RING * Math.sin(pr)), y - st._Z(RING * Math.cos(pr))) < 22) return 'grab'; return Math.abs(y - st._Z(0)) < 16 ? 'ew-resize' : 'crosshair'; }
    });
    S.on('probe', () => { cv.dirty(); pcv.dirty(); });
    let vis = false, running = false, last = 0;
    function loop() { if (running || UI.reduced()) return; running = true; last = 0; requestAnimationFrame(function tick(ts) { if (!vis || st.speed <= 0 || st.view !== 'field') { running = false; return; } if (last) phase += K.TAU * st.speed * Math.min(0.05, (ts - last) / 1000); last = ts; cv.dirty(); requestAnimationFrame(tick); }); }
    UI.whenVisible(root, (v) => { vis = v; if (v) loop(); });
    const api = {
      set(p) { upd(p); loop(); }, get: () => Object.assign({}, st), canvas: cv.el,
      lock(keys) { lock = keys; ['N', 'd', 'beta'].forEach((k) => sl[k].enable(!keys || keys.indexOf(k) >= 0)); }, mark(m) { marks = m || []; cv.dirty(); },
      focus(k) { if (k === 'path_difference') upd({ show_rays: true }); UI.flash(root); },
      metrics() { const x = xs(), w = wts(), u = Math.sin(K.rad(S.probe)); return { psiAtProbeDeg: 360 * st.d * u + st.beta, pathDiffLambda: st.d * u, afAtProbe: K.afAbs(w, x, u) / st.N }; }
    };
    return api;
  };

  /* ================= S2：乘积三联图 ================= */
  UI.SB.S2 = function (root, opts) {
    const st = Object.assign({ element: 'dipole_y', cut: 'xz', N: 4, d: 0.5, theta0: 0, q: 1.2, scale: 'lin' }, opts.state || {}), preset = Object.assign({}, st);
    const fr = UI.frame(root, { id: 'S2', title: '乘积三联图', sub: '单元方向图 × 阵因子 = 总方向图', cols: 'cols-2' }), main = h('div', { class: 'sb-main' }), side = h('div', { class: 'sb-side' }); fr.body.appendChild(main); fr.body.appendChild(side);
    const cv = UI.canvas(main, { h: (w) => (w < 560 ? 520 : Math.round(Math.min(250, w * 0.31) + 46)), label: '三张极坐标方向图' }), eq = h('div', { class: 'eqline' }); main.appendChild(eq);
    const selEl = UI.select([{ v: 'isotropic', label: '各向同性点源' }, { v: 'dipole_y', label: '半波振子（沿 y）' }, { v: 'dipole_x', label: '半波振子（沿 x，即阵轴）' }, { v: 'patch', label: '贴片 cos^q θ' }], st.element, (v) => upd({ element: v }), '单元'),
      segCut = UI.seg([{ v: 'xz', label: 'xz 面' }, { v: 'yz', label: 'yz 面' }], st.cut, (v) => upd({ cut: v })), segSc = UI.seg([{ v: 'lin', label: '线性' }, { v: 'db', label: 'dB' }], st.scale, (v) => upd({ scale: v }));
    const sl = { N: UI.slider({ label: '<i>N</i>', tok: 'index', min: 2, max: 16, step: 1, value: st.N, on: (v) => upd({ N: v }) }), d: UI.slider({ label: '<i>d</i>/λ', tok: 'geom', min: 0.1, max: 1, step: 0.01, value: st.d, fmt: (v) => v.toFixed(2), on: (v) => upd({ d: v }) }), theta0: UI.slider({ label: '<i>θ</i>₀ 扫描角', tok: 'geom', min: -90, max: 90, step: 1, value: st.theta0, fmt: (v) => v + '°', on: (v) => upd({ theta0: v }) }) };
    side.appendChild(UI.group('单元', UI.row(null, selEl), UI.row('观察切面', segCut)));
    side.appendChild(UI.group('阵列（沿 x 轴排列）', sl.N, sl.d, sl.theta0));
    side.appendChild(UI.group('显示', UI.row('刻度', segSc), h('div', { class: 'presets' }, UI.btn('单元零点抑制演示', () => upd({ element: 'dipole_x', cut: 'xz', N: 8, d: 0.25, theta0: 90 })), UI.btn('换个切面看单元', () => upd({ element: 'dipole_y', cut: st.cut === 'xz' ? 'yz' : 'xz' })))));
    UI.myTools(fr, { set: (p) => upd({ N: Math.min(16, p.N), d: Math.min(1, p.d) }) }, () => preset);
    function fe(t) { const th = K.rad(Math.abs(t)), ph = st.cut === 'xz' ? (t >= 0 ? 0 : Math.PI) : (t >= 0 ? Math.PI / 2 : -Math.PI / 2); return Math.sqrt(K.elementPower(st.element, th, ph, st.q)); }
    function af(t) { const u = st.cut === 'xz' ? Math.sin(K.rad(t)) : 0; return K.afUniform(st.N, K.TAU * st.d * (u - Math.sin(K.rad(st.theta0)))); }
    cv.draw = function (ctx, w, hh) {
      const c = UI.C(), lin = st.scale === 'lin', stack = w < 560, R = stack ? Math.min(w / 2 - 40, 130) : Math.min((w - 110) / 6, 190), tt = ['单元方向图 fₑ', '阵因子 AF', '总方向图 F'], cols = [c.efield, c.ink2, c.beam], fs = [fe, af, (t) => fe(t) * af(t)];
      for (let i = 0; i < 3; i++) {
        const cx = stack ? w / 2 : (w / 6) * (2 * i + 1), cy = stack ? (i + 1) * (hh / 3) - 16 : hh - 22, P = UI.polar(ctx, cx, cy, R, { lin, floor: -30, labels: i === 0 });
        UI.polarCurve(ctx, P, fs[i], { lin, stroke: cols[i], fill: UI.a(cols[i], 0.09), step: 0.5 });
        const v = fs[i](S.probe), p = P.pt(S.probe, lin ? 1 : 0); UI.probeLine(ctx, cx, cy, p[0], p[1], i === 2); const q = P.pt(S.probe, lin ? v : K.dB20(v)); ctx.fillStyle = cols[i]; ctx.beginPath(); ctx.arc(q[0], q[1], 3.5, 0, 7); ctx.fill();
        ctx.font = UI.font(12, false, true); ctx.fillStyle = cols[i]; ctx.textAlign = 'center'; ctx.fillText(tt[i], cx, cy - R - 16);
        if (!stack && i < 2) { ctx.font = UI.font(22); ctx.fillStyle = c.ink3; ctx.fillText(i === 0 ? '×' : '=', (w / 3) * (i + 1), cy - R * 0.45); }
        st['_p' + i] = [cx, cy, R];
      }
      const a = fe(S.probe), b = af(S.probe), dB = (v) => f2(K.dB20(v), 1);
      eq.innerHTML = 'θ = ' + f2(S.probe, 1) + '°　　' + (lin ? '<b class="c-efield" style="color:var(--c-efield)">' + f2(a, 3) + '</b> × <b>' + f2(b, 3) + '</b> = <b class="c-beam">' + f2(a * b, 3) + '</b>' : '<b style="color:var(--c-efield)">' + dB(a) + ' dB</b> + <b>' + dB(b) + ' dB</b> = <b class="c-beam">' + dB(a * b) + ' dB</b>');
    };
    UI.drag(cv.el, { start: () => 1, move(hd, x, y) { let best = 0, bd = 1e9; for (let i = 0; i < 3; i++) { const p = st['_p' + i], dd = Math.hypot(x - p[0], y - p[1]); if (dd < bd) { bd = dd; best = i; } } const p = st['_p' + best]; S.setProbe(K.deg(Math.atan2(x - p[0], p[1] - y)), 'S2'); }, hover: () => 'crosshair' });
    const probe = UI.slider({ label: '探针方向 θ', min: -90, max: 90, step: .5, value: S.probe,
      fmt: v => f2(v, 1) + '°', on: v => S.setProbe(v, 'S2') });
    side.appendChild(UI.group('三图共用的探针', probe));
    S.on('probe', () => { probe.set(S.probe); cv.dirty(); });
    function upd(p) { for (const k in p) { if (k === 'probeTheta') { S.setProbe(p[k], 'S2'); continue; } st[k] = p[k]; if (sl[k]) sl[k].set(p[k]); } selEl.set(st.element); segCut.set(st.cut); segSc.set(st.scale); cv.dirty(); }
    return { set: upd, get: () => Object.assign({}, st), canvas: cv.el, focus() { UI.flash(root); }, metrics: () => ({ elementAtProbe: fe(S.probe), afAtProbe: af(S.probe), totalAtProbe: fe(S.probe) * af(S.probe) }) };
  };
})();

/* ==== sb_b.js ==== */
/* S3 相量链 · S4 可见区滑窗 */
(function () {
  'use strict';
  const K = window.EM, UI = window.UI, h = UI.h, S = UI.store, f2 = UI.fmt, PI = Math.PI, TAU = 2 * PI;
  const piLabel = (v) => { const k = Math.round(v / (PI / 2)); if (Math.abs(v - k * PI / 2) > 1e-6) return ''; if (k === 0) return '0'; if (k % 2 === 0) { const m = k / 2; return (m === 1 ? '' : m === -1 ? '−' : String(m).replace('-', '−')) + 'π'; } return (k < 0 ? '−' : '') + (Math.abs(k) === 1 ? '' : Math.abs(k)) + 'π/2'; };

  /* ================= S3：相量链 ================= */
  UI.SB.S3 = function (root, opts) {
    const st = Object.assign({ N: 8, psi_cursor: 0.4, reference: 'first', weight: 'uniform', show_nulls: false, psi_range: [-PI, PI], scale: 'lin' }, opts.state || {}), preset = JSON.parse(JSON.stringify(st));
    const fr = UI.frame(root, { id: 'S3', title: '相量链', sub: 'N 个小箭头首尾相接；拖动右图的游标，把链条卷起来', cols: 'cols-2' }), main = h('div', { class: 'sb-main' }), side = h('div', { class: 'sb-side' }); fr.body.appendChild(main); fr.body.appendChild(side);
    const cv = UI.canvas(main, { h: (w) => (w < 620 ? 580 : 380), label: '相量链与阵因子曲线' });
    let hl = null, lock = null;
    const sl = { N: UI.slider({ label: '<i>N</i> 阵元数', tok: 'index', min: 2, max: 32, step: 1, value: st.N, on: (v) => upd({ N: v }) }), psi: UI.slider({ label: '<i>ψ</i> 相邻相位差', tok: 'phase', min: -180, max: 180, step: 0.1, value: K.deg(st.psi_cursor), fmt: (v) => v.toFixed(1) + '°', on: (v) => upd({ psi_cursor: K.rad(v) }) }) };
    const segRef = UI.seg([{ v: 'first', label: '第 0 个阵元' }, { v: 'center', label: '阵列中心' }], st.reference, (v) => upd({ reference: v })), segSc = UI.seg([{ v: 'lin', label: '线性' }, { v: 'db', label: 'dB' }], st.scale, (v) => upd({ scale: v })), ckN = UI.check('标出零点', st.show_nulls, (v) => upd({ show_nulls: v })), segR = UI.seg([{ v: 1, label: '一个周期' }, { v: 3, label: '三个周期' }], 1, (v) => upd({ psi_range: [-v * PI, v * PI] }));
    side.appendChild(UI.group('参数', sl.N, sl.psi, UI.row('相位参考', segRef)));
    side.appendChild(UI.group('显示', UI.row('纵轴', segSc), UI.row('横轴', segR), ckN));
    const ro = UI.readouts([{ k: 'af', label: '游标处 |AF| / N' }, { k: 'hp', label: 'HPBW（半功率宽度）' }, { k: 'fn', label: 'FNBW（零点间宽度）' }, { k: 'sl', label: '第一副瓣' }]); ro.el.classList.add('ro-grid'); main.appendChild(ro.el);
    const myD = UI.slider({ label: '<i>d</i>/λ', tok: 'geom', min: 0.25, max: 1, step: 0.05, value: S.my.d, fmt: (v) => v.toFixed(2), on: (v) => { S.setMy({ d: v }); cv.dirty(); } });
    const myMsg = h('div', { class: 'lockmsg' }), setMy = UI.btn('把它设为我的阵列', () => { S.setMy({ N: st.N, weight: 'uniform' }); myNote(); UI.flash(root); });
    const myNote = () => { myMsg.innerHTML = '我的阵列：<b>' + S.myLabel() + '</b>。后续实验若另有起始条件，点“用我的阵列”即可载入。'; };
    side.appendChild(UI.group('我的阵列', myD, UI.row(null, setMy), myMsg)); myNote(); S.on('my', () => { myD.set(S.my.d); myNote(); cv.dirty(); });
    fr.tools.appendChild(UI.btn('用我的阵列', () => upd({ N: Math.min(32, S.my.N) }), 'sm ghost')); fr.tools.appendChild(UI.btn(UI.icon('rotate-ccw') + '本节预设', () => upd(JSON.parse(JSON.stringify(preset))), 'sm ghost'));
    const amps = () => K.weights(st.weight, st.N, { sll: S.my.sll, nbar: S.my.nbar });
    function afn(psi, a, sum) { if (st.weight === 'uniform') return K.afUniform(st.N, psi); let re = 0, im = 0; const N = st.N; for (let n = 0; n < N; n++) { const p = (n - (N - 1) / 2) * psi; re += a[n] * Math.cos(p); im += a[n] * Math.sin(p); } return Math.hypot(re, im) / sum; }
    cv.draw = function (ctx, w, hh) {
      const c = UI.C(), stack = w < 620, N = st.N, a = amps(), sum = a.reduce((p, q) => p + q, 0), psi = st.psi_cursor, val = afn(psi, a, sum);
      const cw = stack ? w : Math.round(w * 0.42), ch = stack ? 250 : hh, bx = { x: stack ? 44 : cw + 46, y: stack ? 276 : 30, w: (stack ? w : w - cw) - 62, h: (stack ? hh - 276 : hh) - 122 };
      /* --- 左：相量链 --- */
      const L = Math.min((cw - 30) / (1.2 * N), 420 / N, 52, (ch / 2 - 24) / (0.33 * N)), ox = 16 + 0.19 * N * L, oy = ch / 2 + (stack ? 0 : 6), rot = st.reference === 'center' ? -(N - 1) * psi / 2 : 0;
      ctx.strokeStyle = c.rule; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(8, oy + 0.5); ctx.lineTo(cw - 6, oy + 0.5); ctx.moveTo(ox + 0.5, 14); ctx.lineTo(ox + 0.5, ch - 14); ctx.stroke();
      if (!stack) { ctx.strokeStyle = c.rule; ctx.beginPath(); ctx.moveTo(cw + 0.5, 0); ctx.lineTo(cw + 0.5, hh); ctx.stroke(); }
      const pts = [[ox, oy]]; let x = ox, y = oy; for (let n = 0; n < N; n++) { const ang = n * psi + rot, sc = st.weight === 'uniform' ? 1 : a[n] * N / sum; x += L * sc * Math.cos(ang); y -= L * sc * Math.sin(ang); pts.push([x, y]); }
      const closed = val < 1e-10;
      if (closed || hl === 'closed_polygon') { ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.closePath(); ctx.fillStyle = c.visible; ctx.fill(); }
      if (st.reference === 'center' || hl === 'symmetry_axis') { ctx.save(); ctx.strokeStyle = c.phase; ctx.setLineDash([5, 4]); ctx.lineWidth = hl === 'symmetry_axis' ? 2 : 1; ctx.beginPath(); ctx.moveTo(8, oy); ctx.lineTo(cw - 6, oy); ctx.stroke(); ctx.restore(); if (st.reference === 'center') UI.label(ctx, '对称轴：合成矢量落在实轴上', cw - 10, oy - 12, { align: 'right', color: c.phase, mono: false, bg: false }); }
      for (let n = 0; n < N; n++) UI.arrow(ctx, pts[n][0], pts[n][1], pts[n + 1][0], pts[n + 1][1], c.amp, N > 20 ? 1.2 : 1.6, Math.min(7, L * 0.45));
      if (N >= 2 && Math.abs(psi) > 0.03 && L > 9) { // 标出第一个转角
        const p = pts[1], r = Math.min(22, L * 0.6); ctx.save(); ctx.strokeStyle = c.phase; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(p[0], p[1], r, -rot, -(rot + psi), psi > 0); ctx.stroke(); ctx.setLineDash([2, 3]); ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(p[0] + (r + 12) * Math.cos(rot), p[1] - (r + 12) * Math.sin(rot)); ctx.stroke(); ctx.restore();
        UI.label(ctx, 'ψ', p[0] + (r + 9) * Math.cos(rot + psi / 2), p[1] - (r + 9) * Math.sin(rot + psi / 2), { align: 'center', color: c.phase, px: 13, mono: false, bg: false });
      }
      if (!closed) UI.arrow(ctx, ox, oy, x, y, c.beam, 3, 10); else { ctx.fillStyle = c.ok; ctx.beginPath(); ctx.arc(ox, oy, 5, 0, 7); ctx.fill(); }
      ctx.fillStyle = c.ink; ctx.beginPath(); ctx.arc(ox, oy, 2.5, 0, 7); ctx.fill();
      UI.label(ctx, closed ? '首尾相接：合成为零' : '合成长度 = ' + f2(val * N, 2) + '（最大 ' + N + '）', 12, ch - 16, { color: closed ? c.ok : c.beam, mono: false, px: 12 });
      UI.label(ctx, '复平面', 12, 16, { color: c.ink3, mono: false, bg: false });
      /* --- 右：|AF(ψ)| --- */
      const db = st.scale === 'db', r0 = st.psi_range[0], r1 = st.psi_range[1], xt = []; for (let t = Math.ceil(r0 / (PI / 2) - 1e-9); t * PI / 2 <= r1 + 1e-9; t++) if ((r1 - r0) <= TAU + 0.1 || t % 2 === 0) xt.push(t * PI / 2);
      const A = UI.rect(ctx, bx, { xmin: r0, xmax: r1, ymin: db ? -40 : 0, ymax: db ? 0 : 1.05, xticks: xt, yticks: db ? [-40, -30, -20, -10, 0] : [0, 0.25, 0.5, 0.75, 1], xfmt: piLabel, ylabel: db ? '|AF| / N（dB）' : '|AF| / N', xlabel: 'ψ（弧度）' });
      const yv = (v) => A.Y(db ? Math.max(-40, K.dB20(v)) : v);
      ctx.save(); UI.clipBox(ctx, bx); ctx.beginPath(); const M = Math.round(bx.w); for (let i = 0; i <= M; i++) { const p = r0 + (r1 - r0) * i / M, yy = yv(afn(p, a, sum)); i ? ctx.lineTo(bx.x + i, yy) : ctx.moveTo(bx.x + i, yy); } ctx.strokeStyle = c.beam; ctx.lineWidth = 2; ctx.lineJoin = 'round'; ctx.stroke();
      ctx.lineTo(bx.x + bx.w, A.Y(db ? -40 : 0)); ctx.lineTo(bx.x, A.Y(db ? -40 : 0)); ctx.closePath(); ctx.fillStyle = UI.a(c.beam, 0.07); ctx.fill();
      if (st.show_nulls && st.weight === 'uniform') for (let m = -3 * N; m <= 3 * N; m++) { if (m % N === 0) continue; const p = TAU * m / N; if (p < r0 || p > r1) continue; ctx.fillStyle = c.panel; ctx.strokeStyle = c.ink2; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(A.X(p), A.Y(db ? -40 : 0) - 1, 3, 0, 7); ctx.fill(); ctx.stroke(); }
      if (hl === 'first_sidelobe') { const p = 3 * PI / N; ctx.strokeStyle = c.grating; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(A.X(p), yv(afn(p, a, sum)), 9, 0, 7); ctx.stroke(); }
      ctx.restore();
      const cx = A.X(K.clamp(psi, r0, r1)); UI.probeLine(ctx, cx, bx.y + bx.h, cx, bx.y, false); ctx.fillStyle = c.beam; ctx.beginPath(); ctx.arc(cx, yv(val), 4.5, 0, 7); ctx.fill();
      ctx.fillStyle = c.panel; ctx.strokeStyle = c.geom; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(cx, bx.y + bx.h, 6, 0, 7); ctx.fill(); ctx.stroke();
      UI.label(ctx, f2(val, 3) + (db ? '（' + f2(K.dB20(val), 1) + ' dB）' : ''), cx + 8, Math.max(bx.y + 10, yv(val) - 12), { color: c.beam });
      // 第二横轴：对应的 θ（我的阵列的 d，β = 0）
      const d = S.my.d, kd = TAU * d, ay = bx.y + bx.h + 44; ctx.strokeStyle = c.rule2; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(bx.x, ay + 0.5); ctx.lineTo(bx.x + bx.w, ay + 0.5); ctx.stroke();
      const wl = Math.max(r0, -kd), wr = Math.min(r1, kd); if (wr > wl) { ctx.fillStyle = c.visible; ctx.fillRect(A.X(wl), bx.y, A.X(wr) - A.X(wl), bx.h); ctx.strokeStyle = c.geom; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(A.X(wl), ay); ctx.lineTo(A.X(wr), ay); ctx.stroke(); }
      if (-kd > r0) UI.hatch(ctx, bx.x, ay - 5, A.X(-kd) - bx.x, 10, UI.a(c.ink3, 0.5)); if (kd < r1) UI.hatch(ctx, A.X(kd), ay - 5, bx.x + bx.w - A.X(kd), 10, UI.a(c.ink3, 0.5));
      ctx.font = UI.font(10, true); ctx.textAlign = 'center'; ctx.textBaseline = 'top'; ctx.fillStyle = c.geom; [-90, -60, -30, 0, 30, 60, 90].forEach((t) => { const p = kd * Math.sin(K.rad(t)); if (p < r0 - 1e-9 || p > r1 + 1e-9) return; const X = A.X(p); ctx.beginPath(); ctx.moveTo(X, ay - 3); ctx.lineTo(X, ay + 3); ctx.strokeStyle = c.geom; ctx.lineWidth = 1; ctx.stroke(); ctx.fillText(t + '°', X, ay + 6); });
      ctx.textAlign = 'right'; ctx.fillStyle = c.ink3; ctx.font = UI.font(11); ctx.fillText('对应的 θ（d = ' + d.toFixed(2) + 'λ，β = 0）；斜纹处没有真实方向', bx.x + bx.w, ay + 22);
      st._A = A; st._bx = bx;
      // 读数
      ro.set('af', f2(val, 3), f2(K.dB20(val), 2) + ' dB · ψ = ' + f2(psi, 3) + ' rad');
      const r = K.evalLinear({ N, d, amp: a }), Lw = N * d, hpA = 50.76 / Lw, e = (ap, ex) => '近似 ' + f2(ap, 2) + '°（误差 ' + f2(Math.abs(ap - ex) / ex * 100, 1) + '%）';
      ro.set('hp', f2(r.mt.hpbw, 2) + '°', st.weight === 'uniform' ? e(hpA, r.mt.hpbw) : null, null, Math.abs(hpA - r.mt.hpbw) / r.mt.hpbw > 0.05);
      ro.set('fn', isFinite(r.mt.fnbw) ? f2(r.mt.fnbw, 2) + '°' : '—', st.weight === 'uniform' && N * d > 1 ? '2·arcsin(λ/Nd) = ' + f2(2 * K.deg(Math.asin(Math.min(1, 1 / Lw))), 2) + '°' : null);
      ro.set('sl', N > 2 && isFinite(r.mt.sllDb) ? f2(r.mt.sllDb, 2) + ' <small>dB</small>' : '无', st.weight === 'uniform' ? 'N→∞ 极限 −13.26 dB' : null);
    };
    function upd(p) { for (const k in p) st[k] = p[k]; if ('N' in p) sl.N.set(st.N); if ('psi_cursor' in p) sl.psi.set(K.deg(K.clamp(st.psi_cursor, -PI, PI))); if (p.reference) segRef.set(st.reference); if (p.scale) segSc.set(st.scale); if ('show_nulls' in p) ckN.set(st.show_nulls); if (p.psi_range) segR.set(Math.round(st.psi_range[1] / PI) >= 3 ? 3 : 1); cv.dirty(); S.emit('sb', api); }
    UI.drag(cv.el, {
      start(x, y) { const b = st._bx; return (b && x > b.x - 10 && x < b.x + b.w + 10 && y > b.y - 10 && y < b.y + b.h + 20) ? 1 : null; },
      move(hd, x) { const b = st._bx, r0 = st.psi_range[0], r1 = st.psi_range[1]; let p = r0 + (K.clamp(x, b.x, b.x + b.w) - b.x) / b.w * (r1 - r0); if (st.weight === 'uniform') { const m = Math.round(p * st.N / TAU), pn = TAU * m / st.N; if (m % st.N !== 0 && Math.abs(pn - p) < (r1 - r0) * 0.012) p = pn; } upd({ psi_cursor: p }); },
      hover(x, y) { const b = st._bx; return (b && x > b.x && x < b.x + b.w && y > b.y && y < b.y + b.h + 12) ? 'ew-resize' : ''; }
    });
    const api = {
      set(p) { if (p.weight && ['uniform', 'cheb', 'taylor', 'binomial', 'cosine', 'hann'].indexOf(p.weight) < 0) delete p.weight; upd(p); }, get: () => Object.assign({}, st), canvas: cv.el,
      focus(k) { hl = k; cv.dirty(); UI.flash(root); setTimeout(() => { if (hl === k) { hl = null; cv.dirty(); } }, 2200); },
      lock(keys) { lock = keys; sl.N.enable(!keys || keys.indexOf('N') >= 0); },
      metrics() { const a = amps(), sum = a.reduce((p, q) => p + q, 0), v = afn(st.psi_cursor, a, sum); return { psiCursorDeg: K.deg(st.psi_cursor), afNorm: v, afDb: K.dB20(v), firstNullPsiDeg: 360 / st.N, chainClosed: v < 1e-10 }; }
    };
    return api;
  };

  /* ================= S4：可见区滑窗 ================= */
  UI.SB.S4 = function (root, opts) {
    const st = Object.assign({ N: 10, d: 0.5, beta: 0, theta0: 0, beta_mode: 'manual', psi_range: [-3 * PI, 3 * PI] }, opts.state || {}); if (opts.state && 'theta0' in opts.state && !('beta' in opts.state)) st.beta_mode = 'scan';
    const preset = JSON.parse(JSON.stringify(st));
    const fr = UI.frame(root, { id: 'S4', title: '可见区滑窗', sub: '曲线不动，动的是窗口：拖窗口中部改 β，拖窗口边缘改 d', cols: 'cols-2' }), main = h('div', { class: 'sb-main' }), side = h('div', { class: 'sb-side' }); fr.body.appendChild(main); fr.body.appendChild(side);
    const cv = UI.canvas(main, { h: 372, label: 'ψ 空间的周期曲线与可见区窗口' });
    let hl = null, lock = null, marks = [];
    const sl = {
      N: UI.slider({ label: '<i>N</i>', tok: 'index', min: 2, max: 32, step: 1, value: st.N, on: (v) => upd({ N: v }) }),
      d: UI.slider({ label: '<i>d</i>/λ 窗口半宽', tok: 'geom', min: 0.1, max: 1.5, step: 0.001, exact: true, value: st.d, fmt: (v) => Math.abs(v - 2 / 3) < 1e-10 ? '2/3' : v.toFixed(3), on: (v) => upd({ d: v }) }),
      beta: UI.slider({ label: '<i>β</i> 窗口中心', tok: 'phase', min: -360, max: 360, exact: true, step: 0.5, value: st.beta, fmt: (v) => v.toFixed(1) + '°', on: (v) => upd({ beta: v, beta_mode: 'manual' }) }),
      theta0: UI.slider({ label: '<i>θ</i>₀ 扫描角', tok: 'geom', min: -90, max: 90, step: 0.5, value: st.theta0, fmt: (v) => v.toFixed(1) + '°', on: (v) => upd({ theta0: v, beta_mode: 'scan' }) })
    };
    const ctl = h('div', { style: 'display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:8px 24px;padding:12px 16px;border-top:1px solid var(--c-rule)' }, sl.d.el, sl.beta.el, sl.theta0.el, sl.N.el); main.appendChild(ctl);
    const pol = h('div'); side.appendChild(UI.group('真实空间的方向图', pol)); const pcv = UI.canvas(pol, { h: 158, label: '极坐标方向图' });
    const ro = UI.readouts([{ k: 'win', label: '窗口 [β−kd, β+kd]' }, { k: 'per', label: '窗口装进了几个周期' }, { k: 'pk', label: '主瓣方向' }, { k: 'hp', label: 'HPBW' }, { k: 'D', label: '方向性系数 D' }, { k: 'gl', label: '栅瓣' }, { k: 'dm', label: '无栅瓣间距上限' }]); side.appendChild(ro.el);
    const P = (lab, o) => UI.btn(lab, () => upd(o));
    side.appendChild(UI.group('三种经典阵（N = 10）', h('div', { class: 'presets' }, P('边射', { N: 10, d: 0.5, beta: 0, beta_mode: 'manual' }), P('普通端射', { N: 10, d: 0.25, beta_mode: 'endfire' }), P('汉森–伍德亚德', { N: 10, d: 0.25, beta_mode: 'hansen_woodyard' }), P('栅瓣', { N: 10, d: 0.7, theta0: 30, beta_mode: 'scan' }))));
    fr.tools.appendChild(UI.btn('用我的阵列', () => upd({ N: Math.min(32, S.my.N), d: S.my.d }), 'sm ghost')); fr.tools.appendChild(UI.btn(UI.icon('rotate-ccw') + '本节预设', () => upd(JSON.parse(JSON.stringify(preset))), 'sm ghost'));
    function sync() { const kd = 360 * st.d; if (st.beta_mode === 'scan') st.beta = -kd * Math.sin(K.rad(st.theta0)); else if (st.beta_mode === 'endfire') st.beta = -kd; else if (st.beta_mode === 'hansen_woodyard') st.beta = -(kd + K.deg(2.92 / st.N)); const s = -st.beta / kd; st.theta0v = Math.abs(s) <= 1 ? K.deg(Math.asin(s)) : null; if (st.beta_mode !== 'scan' && st.theta0v != null) st.theta0 = st.theta0v; }
    function calc() {
      sync(); const N = st.N, d = st.d, x = K.pos(N, d), ph = new Float64Array(N), br = K.rad(st.beta); for (let n = 0; n < N; n++) ph[n] = br * (n - (N - 1) / 2);
      const w = K.withPhase(new Float64Array(N).fill(1), ph), u0 = -st.beta / (360 * d), cands = []; for (let m = -5; m <= 5; m++) { const um = u0 + m / d; if (Math.abs(um) <= 1 + 1e-9) cands.push({ m, um }); }
      let main = null; if (cands.some((q) => q.m === 0)) main = u0; else if (cands.length) { cands.sort((p, q) => Math.abs(p.m) - Math.abs(q.m)); main = cands[0].um; }
      const near = main != null ? K.clamp(main, -1, 1) : K.clamp(u0, -1, 1), mt = K.metrics(w, x, { near, d, u0: main != null ? main : u0 }), D = K.directivity(w, x, mt.uPeak);
      const gl = main != null ? mt.grating.filter((g) => g.peakInside) : [], skirt = main != null ? mt.grating.filter((g) => !g.peakInside && g.levelDb > -13) : [];
      return { x, w, mt, D, gl, skirt, mainOutside: main == null, u0 };
    }
    let R = null;
    cv.draw = function (ctx, w, hh) {
      if (!R) R = calc(); const c = UI.C(), N = st.N, r0 = st.psi_range[0], r1 = st.psi_range[1], b = { x: 34, y: 26, w: w - 52, h: 112 }, kd = TAU * st.d, be = K.rad(st.beta), wl = be - kd, wr = be + kd;
      const xt = []; for (let t = Math.ceil(r0 / PI); t * PI <= r1 + 1e-9; t++) xt.push(t * PI);
      const A = UI.rect(ctx, b, { xmin: r0, xmax: r1, ymin: 0, ymax: 1.08, xticks: xt, yticks: [0, 0.5, 1], xfmt: piLabel, ylabel: '|AF(ψ)| / N —— 周期 2π，永远重复' });
      const gl = R.gl.length > 0, warn = !gl && R.skirt.length > 0, wc = gl ? c.grating : c.beam;
      ctx.save(); UI.clipBox(ctx, b);
      ctx.fillStyle = gl ? UI.a(c.grating, 0.07) : c.visible; ctx.fillRect(A.X(wl), b.y, A.X(wr) - A.X(wl), b.h);
      const curve = (a0, a1) => { ctx.beginPath(); const i0 = Math.max(0, Math.floor((a0 - r0) / (r1 - r0) * b.w)), i1 = Math.min(b.w, Math.ceil((a1 - r0) / (r1 - r0) * b.w)); for (let i = i0; i <= i1; i++) { const p = r0 + (r1 - r0) * i / b.w, y = A.Y(K.afUniform(N, p)); i === i0 ? ctx.moveTo(b.x + i, y) : ctx.lineTo(b.x + i, y); } };
      curve(r0, r1); ctx.strokeStyle = c.approx; ctx.lineWidth = 1.5; ctx.lineJoin = 'round'; ctx.stroke();
      curve(wl, wr); ctx.strokeStyle = wc; ctx.lineWidth = 2.6; ctx.stroke();
      for (let m = -2; m <= 2; m++) { if (!m) continue; const p = TAU * m; if (p < r0 || p > r1) continue; const inside = p >= wl && p <= wr; ctx.save(); ctx.strokeStyle = c.grating; ctx.lineWidth = inside ? 2 : 1.2; ctx.setLineDash(inside ? [] : [4, 3]); ctx.globalAlpha = inside ? 1 : 0.6; ctx.beginPath(); ctx.ellipse(A.X(p), A.Y(0.94), 15, 13, 0, 0, 7); ctx.stroke(); ctx.restore(); if (inside) UI.label(ctx, 'GL', A.X(p), b.y + 9, { align: 'center', color: c.grating, bold: true, bg: false }); }
      ctx.restore();
      ctx.save(); ctx.strokeStyle = wc; ctx.lineWidth = hl === 'window' || hl === 'window_edge' ? 3 : 1.6; if (warn) ctx.setLineDash([6, 4]); if (warn) ctx.strokeStyle = c.grating; ctx.strokeRect(Math.max(b.x - 20, A.X(wl)), b.y, Math.min(b.x + b.w + 20, A.X(wr)) - Math.max(b.x - 20, A.X(wl)), b.h); ctx.restore();
      [wl, wr].forEach((p) => { const X = A.X(p); if (X < b.x - 4 || X > b.x + b.w + 4) return; ctx.fillStyle = c.panel; ctx.strokeStyle = wc; ctx.lineWidth = 2; ctx.beginPath(); ctx.rect(X - 3.5, b.y + b.h / 2 - 12, 7, 24); ctx.fill(); ctx.stroke(); });
      UI.label(ctx, gl ? '可见区：吞进了一个主峰副本' : warn ? '可见区：副本的裙边已经进来了' : '可见区', K.clamp(A.X(be), b.x + 60, b.x + b.w - 60), b.y - 10, { align: 'center', color: gl || warn ? c.grating : c.beam, mono: false, bg: false, bold: true });
      /* --- 中层：投影作图 --- */
      const ya = b.y + b.h + 30, ppr = b.w / (r1 - r0), rad = kd * ppr, ry = Math.min(rad, hh - ya - 34), cx = A.X(be);
      ctx.strokeStyle = c.rule2; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(b.x, ya + 0.5); ctx.lineTo(b.x + b.w, ya + 0.5); ctx.stroke();
      ctx.save(); ctx.beginPath(); ctx.rect(b.x - 4, ya - 2, b.w + 8, hh - ya); ctx.clip();
      ctx.beginPath(); ctx.ellipse(cx, ya, rad, ry, 0, 0, PI); ctx.fillStyle = UI.a(c.geom, 0.05); ctx.fill(); ctx.strokeStyle = hl === 'projection_circle' ? c.geom : UI.a(c.geom, 0.7); ctx.lineWidth = hl === 'projection_circle' ? 2.5 : 1.3; ctx.stroke();
      ctx.font = UI.font(10, true); ctx.fillStyle = c.geom; ctx.textAlign = 'center';
      for (let t = -90; t <= 90; t += 30) { const s = Math.sin(K.rad(t)), co = Math.cos(K.rad(t)), px = cx + rad * s, py = ya + ry * co; ctx.beginPath(); ctx.moveTo(cx + (rad - 5) * s, ya + (ry - 5) * co); ctx.lineTo(px, py); ctx.strokeStyle = c.geom; ctx.lineWidth = 1; ctx.stroke(); ctx.textBaseline = Math.abs(t) === 90 ? 'top' : 'top'; ctx.fillText((t > 0 ? '+' : '') + t + '°', cx + (rad + 15) * s * (Math.abs(t) === 90 ? 0.94 : 1), ya + (ry + 4) * co + (Math.abs(t) === 90 ? 4 : 0)); }
      const pr = K.rad(S.probe), px = cx + rad * Math.sin(pr), py = ya + ry * Math.cos(pr);
      ctx.restore();
      ctx.save(); ctx.setLineDash([3, 3]); ctx.strokeStyle = c.geom; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px, b.y); ctx.stroke(); ctx.restore();
      UI.probeLine(ctx, cx, ya, px, py); const pv = K.afUniform(N, be + kd * Math.sin(pr)); ctx.fillStyle = c.geom; ctx.beginPath(); ctx.arc(px, A.Y(pv), 4, 0, 7); ctx.fill();
      UI.label(ctx, 'θ = ' + f2(S.probe, 1) + '° → ψ = ' + f2(st.beta + 360 * st.d * Math.sin(pr), 1) + '°', px + (S.probe > 40 ? -10 : 10), Math.min(hh - 14, py + 4), { align: S.probe > 40 ? 'right' : 'left', color: c.geom });
      ctx.fillStyle = c.phase; ctx.beginPath(); ctx.arc(cx, ya, 3.5, 0, 7); ctx.fill(); UI.label(ctx, 'ψ = β', cx, ya - 11, { align: 'center', color: c.phase, bg: true });
      ctx.fillStyle = c.ink3; ctx.font = UI.font(11); ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.fillText('投影作图：半径 kd' + (ry < rad - 1 ? '（纵向已压扁，刻度位置仍准确）' : '') + '；θ 射线的垂足就是它对应的 ψ', b.x, hh - 8);
      marks.forEach((m) => { const X = A.X(m.psi); ctx.strokeStyle = c.ok; ctx.setLineDash([2, 3]); ctx.beginPath(); ctx.moveTo(X, b.y); ctx.lineTo(X, b.y + b.h); ctx.stroke(); ctx.setLineDash([]); UI.label(ctx, m.label, X, b.y + b.h - 10, { align: 'center', color: c.ok, mono: false }); });
      st._g = { A, b, wl, wr, cx, ya, rad, ry }; side_();
    };
    pcv.draw = function (ctx, w, hh) {
      if (!R) return; const c = UI.C(), Rr = Math.min(hh - 30, w / 2 - 34), cx = w / 2, cy = hh - 10, Pp = UI.polar(ctx, cx, cy, Rr, { floor: -30 }), g = R.mt.grid, pk = R.mt.peak;
      UI.polarCurve(ctx, Pp, (t) => UI.gridAt(g, Math.sin(K.rad(t))) / pk, { stroke: c.beam, fill: UI.a(c.beam, 0.08) });
      R.gl.forEach((q) => { const p = Pp.pt(q.theta, 0); ctx.strokeStyle = c.grating; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(p[0], p[1]); ctx.stroke(); UI.label(ctx, 'GL', p[0], p[1] - 9, { align: 'center', color: c.grating, bold: true, bg: false }); });
      const p = Pp.pt(S.probe, 0); UI.probeLine(ctx, cx, cy, p[0], p[1], false);
    };
    function side_() {
      const kd = 360 * st.d, dm = K.dMax(st.theta0v == null ? 90 : st.theta0v, st.N);
      ro.set('win', '<span class="c-phase">' + f2(st.beta - kd, 0) + '° … ' + f2(st.beta + kd, 0) + '°</span>'); ro.set('per', f2(2 * st.d, 2), '宽度 2kd ÷ 2π = 2d/λ');
      ro.set('pk', R.mainOutside ? '—' : f2(R.mt.thetaPeak, 1) + '°', R.mainOutside ? '主峰不在可见区内；看到的是它的裙边' : null); ro.set('hp', R.mt.clipped ? f2(R.mt.hpbw, 1) + '° <small>单侧</small>' : f2(R.mt.hpbw, 2) + '°'); ro.set('D', f2(R.D, 2), f2(K.dB10(R.D), 2) + ' dBi');
      ro.set('gl', R.gl.length ? '<span class="pill gl">GL ' + R.gl.map((g) => f2(g.theta, 1) + '°').join('、') + '</span>' : (R.skirt.length ? '<span class="pill gl">裙边 ' + f2(R.skirt[0].levelDb, 1) + ' dB</span>' : '<span class="pill ok">无</span>'), null, R.gl.length ? 'bad' : '');
      ro.set('dm', f2(dm.center, 3) + ' <small>λ</small>' + (Math.abs(dm.center - st.d) < 1e-10 ? '（触边）' : ''), '连裙边也不进：' + f2(dm.strict, 3) + ' λ');
    }
    function upd(p) {
      if ('theta0' in p && !('beta_mode' in p) && !('beta' in p)) p.beta_mode = 'scan'; if ('beta' in p && !('beta_mode' in p)) p.beta_mode = 'manual';
      for (const k in p) if (k !== 'probeTheta') st[k] = p[k]; else S.setProbe(p[k], 'S4');
      st.d = K.clamp(st.d, 0.1, 1.5); st.beta = K.clamp(st.beta, -400, 400); sync(); sl.N.set(st.N); sl.d.set(st.d); sl.beta.set(K.clamp(st.beta, -360, 360)); sl.theta0.set(st.theta0); R = calc(); cv.dirty(); pcv.dirty(); S.emit('sb', api);
    }
    UI.drag(cv.el, {
      start(x, y) { const g = st._g; if (!g) return null; const px = g.cx + g.rad * Math.sin(K.rad(S.probe)), py = g.ya + g.ry * Math.cos(K.rad(S.probe)); if (Math.hypot(x - px, y - py) < 20) return { t: 'probe' }; if (y > g.b.y - 4 && y < g.b.y + g.b.h + 4) { const xl = g.A.X(g.wl), xr = g.A.X(g.wr), cd = !(lock && lock.indexOf('d') < 0), cb = !(lock && lock.indexOf('beta') < 0); if (cd && (Math.abs(x - xl) < 9 || Math.abs(x - xr) < 9)) return { t: 'edge' }; if (cb && x > xl && x < xr) return { t: 'mid', x0: x, b0: st.beta }; } if (y > g.ya) return { t: 'probe' }; return null; },
      move(hd, x, y) { const g = st._g, ppr = g.b.w / (st.psi_range[1] - st.psi_range[0]); if (hd.t === 'probe') { const t = K.deg(Math.atan2((x - g.cx) / Math.max(g.rad, 1), Math.max(0, (y - g.ya)) / Math.max(g.ry, 1))); S.setProbe(K.clamp(t, -90, 90), 'S4'); } else if (hd.t === 'edge') { const kd = Math.abs(x - g.cx) / ppr; upd({ d: Math.round(kd / TAU * 200) / 200 }); } else { upd({ beta: Math.round((hd.b0 + K.deg((x - hd.x0) / ppr)) * 2) / 2, beta_mode: 'manual' }); } },
      hover(x, y) { const g = st._g; if (!g) return ''; if (y > g.b.y && y < g.b.y + g.b.h) { const xl = g.A.X(g.wl), xr = g.A.X(g.wr); if (Math.abs(x - xl) < 9 || Math.abs(x - xr) < 9) return 'ew-resize'; if (x > xl && x < xr) return 'grab'; } return y > g.ya ? 'crosshair' : ''; }
    });
    S.on('probe', () => { cv.dirty(); pcv.dirty(); });
    const api = {
      set(p) { upd(Object.assign({}, p)); }, get: () => { sync(); return Object.assign({}, st); }, canvas: cv.el, result: () => R || calc(),
      lock(keys) { lock = keys; ['N', 'd', 'beta', 'theta0'].forEach((k) => sl[k].enable(!keys || keys.indexOf(k) >= 0)); }, mark(m) { marks = m || []; cv.dirty(); },
      focus(k) { hl = k; cv.dirty(); UI.flash(root); setTimeout(() => { if (hl === k) { hl = null; cv.dirty(); } }, 2200); },
      metrics() { const r = R || calc(), kd = 360 * st.d; return { windowDeg: [st.beta - kd, st.beta + kd], windowOverPeriod: 2 * st.d, peakThetaDeg: r.mt.thetaPeak, hpbwDeg: r.mt.hpbw, directivity: r.D, gratingLobes: r.gl.map((g) => g.theta), dMaxCenter: K.dMax(st.theta0v || 0, st.N).center }; }
    };
    return api;
  };
})();

/* ==== sb_c.js ==== */
/* S5 波束成形主控台（线阵 / 平面阵） */
(function () {
  'use strict';
  const K = window.EM, UI = window.UI, h = UI.h, S = UI.store, f2 = UI.fmt, PI = Math.PI, TAU = 2 * PI;
  const GROUPS = { scan: '5.5', array: '5.6', read: '5.7', taper: '5.8', planar: '5.9', nonideal: '5.10', nulls: '5.11' };
  const WN = [{ v: 'uniform', label: '均匀' }, { v: 'cosine', label: '余弦' }, { v: 'hann', label: '汉宁' }, { v: 'cheb', label: '道尔夫–切比雪夫' }, { v: 'taylor', label: '泰勒' }];
  const PRESETS = {
    my: { label: '我的阵列', get: () => ({ mode: 'linear', N: S.my.N, d: S.my.d, weight: S.my.weight, sll: S.my.sll, nbar: S.my.nbar, theta0: 0, P: 0, nulls: [], f_ratio: 1, sigma_a_db: 0, sigma_phi_deg: 0, fail_pct: 0, failed: [] }) },
    gl: { label: '栅瓣演示', note: '10 元、间距 0.7λ、扫 30°：−68.2° 处站着一个与主瓣等高的瓣。', get: () => ({ mode: 'linear', N: 10, d: 0.7, theta0: 30, weight: 'uniform', P: 0, nulls: [] }) },
    gltaper: { label: '栅瓣 + 低副瓣加权', note: '同一个阵列加 −40 dB 泰勒加权：副瓣趴下，栅瓣不动。', get: () => ({ mode: 'linear', N: 10, d: 0.7, theta0: 30, weight: 'taylor', sll: 40, nbar: 6, P: 0, nulls: [] }) },
    hw: { label: '密排端射', note: '10 元、间距 0.25λ、扫到 90°：圆锥收成了一根"铅笔"。', get: () => ({ mode: 'linear', N: 10, d: 0.25, theta0: 90, weight: 'uniform', view3d: true, P: 0, nulls: [] }) },
    mmw: { label: '5G 毫米波阵列', note: '8×8、半波长间距、贴片单元、6 位移相器（28 GHz 时整块板约 4.3 cm 见方）。', get: () => ({ mode: 'planar', Nx: 8, Ny: 8, d: 0.5, theta0: 30, phi0: 0, weight: 'uniform', element: 'patch', q: 1.2, P: 6 }) },
    aesa: { label: '机载有源相控阵（一个切面）', note: '40 元、泰勒 −35 dB、n̄=5。这是 W3 的参考解。', get: () => ({ mode: 'linear', N: 40, d: 0.5, theta0: 0, weight: 'taylor', sll: 35, nbar: 5, P: 0, nulls: [] }) },
    ris: { label: '一比特反射面', note: '本例为正入射，单元同相受照、反射相位只取 0 或 π。比较 +30° 与 −30° 两个等高峰。第 7.6 节把入射角改到 10°，再看两个峰的位置。', get: () => ({ mode: 'linear', N: 16, d: 0.5, theta0: 30, weight: 'uniform', element: 'isotropic', P: 1, nulls: [], dual: 0, f_ratio: 1, ttd: false, fail_pct: 0, failed: [], sigma_a_db: 0, sigma_phi_deg: 0 }) },
    dual: { label: '双波束', note: '数字波束成形：把指向 +20° 与 −20° 的两组权值相加，同一时刻两个波束。', get: () => ({ mode: 'linear', N: 32, d: 0.5, theta0: 0, weight: 'uniform', P: 0, nulls: [], dual: 20 }) },
    dense: { label: '密排阵', note: '64 元、间距 0.1λ：阵列退化成一段连续口径，窗口只截到主瓣附近的一小段。', get: () => ({ mode: 'linear', N: 64, d: 0.1, theta0: 0, weight: 'uniform', P: 0, nulls: [] }) },
    plane16: { label: '16×16 平板', note: '开篇那块平板：贴片单元、单侧辐射。', get: () => ({ mode: 'planar', Nx: 16, Ny: 16, d: 0.5, theta0: 0, phi0: 0, weight: 'uniform', element: 'patch', q: 1.2, P: 0 }) }
  };
  /* 5.11 的可编辑线阵。坐标单位为设计波长，offset 以标称间距 d 计。
     先合成连续复权，再施加逐元修改、量化、误差和故障。因而量化能填平理论零陷。 */
  function synthesize(s) {
    const { N, d, theta0, trims, f_ratio: ratio } = s, u0 = Math.sin(K.rad(theta0));
    const nominal = K.pos(N, d), x0 = Float64Array.from(nominal, (v, i) => v + (trims[i]?.offset || 0) * d);
    const nonuniform = x0.some((v, i) => Math.abs(v - nominal[i] - (x0[0] - nominal[0])) > 1e-10);
    const x = Float64Array.from(x0, v => v * ratio);
    const a = K.weights(s.weight, N, s), base = K.steerPhase0(N, d, u0);
    const initial = K.withPhase(a, base);
    const nullInfo = s.nulls.length ? K.nullProject(initial, x0, s.nulls.map(t => Math.sin(K.rad(t)))) : null;
    const design = nullInfo ? nullInfo.w : initial;
    const amp = new Float64Array(N), phase = new Float64Array(N), offsetPhase = new Float64Array(N);
    for (let n = 0; n < N; n++) {
      amp[n] = trims[n]?.amp ?? Math.hypot(design.re[n], design.im[n]);
      const p = nullInfo ? Math.atan2(design.im[n], design.re[n]) : base[n];
      phase[n] = p + K.rad(trims[n]?.phase || 0);
      offsetPhase[n] = s.ttd ? base[n] * (ratio - 1) : 0;
    }
    const hardware = s.P ? K.quantize(phase, s.P, s) : phase;
    let w = K.withPhase(amp, hardware);
    if (s.sigma_a_db || s.sigma_phi_deg || s.fail_pct) {
      w = K.randomErrors(w, s.sigma_a_db * Math.LN10 / 20, K.rad(s.sigma_phi_deg), s.fail_pct / 100, K.mulberry32(s.seed || 1));
    }
    if (s.ttd && ratio !== 1) w = K.mulPhase(w, offsetPhase);
    for (const i of s.failed) { w.re[i] = 0; w.im[i] = 0; }
    const active = Array.from(w.re, (re, i) => Math.hypot(re, w.im[i])).filter(v => v > 1e-10);
    const p2 = active.reduce((sum, v) => sum + v * v, 0);
    const invalid = nullInfo && !nullInfo.ok ? '零陷约束重复或方向等效，请移开或删除一个零陷。'
      : active.length < 2 ? '有效阵元不足两个，无法确定主瓣。请恢复馈电或移开零陷。' : '';
    const result = { x, x0, w, a, amp, phase, nullInfo, invalid, nonuniform, sparse: active.length < N, glIn: [], skirt: [] };
    if (invalid) return result;

    // 任意复权可能使最高峰移出目标附近，不能继续在 θ₀ 附近强认主瓣。
    const near = s.ttd ? u0 : u0 / ratio, spacing = nonuniform || result.sparse ? undefined : d * ratio;
    let mt = K.metrics(w, x, { near, d: spacing, u0: near });
    if (mt.grid.some(v => v > mt.peak * (1 + 1e-7))) mt = K.metrics(w, x);
    if (spacing && Math.abs(mt.uPeak - near) > 1e-6) mt = K.metrics(w, x, { d: spacing, near: mt.uPeak, u0: mt.uPeak });
    const D = K.directivity(w, x, mt.uPeak);
    const glIn = mt.grating.filter(g => g.peakInside && g.levelDb > -6);
    const skirt = mt.grating.filter(g => !g.peakInside && g.levelDb > -13);
    const tied = glIn.length > 0 || mt.sllDb >= -0.005;
    return Object.assign(result, {
      mt, D, DdBi: K.dB10(D), targetD: K.directivity(w, x, u0), etaT: active.reduce((sum, v) => sum + v, 0) ** 2 / (N * p2), frac: K.lobeFractions(mt),
      glIn, skirt, tied,
    });
  }

  function designCheck(s, current) {
    const broad = s.theta0 === 0 && s.f_ratio === 1 ? current : synthesize({ ...s, theta0: 0, f_ratio: 1 });
    const limit = K.dMax(60).center;
    const regular = !broad.invalid && !broad.nonuniform && !broad.sparse;
    const centered = !broad.invalid && !broad.tied && Math.abs(broad.mt.thetaPeak) <= 0.05;
    const hpbw = centered && !broad.mt.clipped ? broad.mt.hpbw : null;
    const sll = centered && isFinite(broad.mt.sllDb) ? broad.mt.sllDb : null;
    return { hpbw, sll, limit, clear: regular ? s.d < limit : null, centered, invalid: broad.invalid };
  }


  UI.SB.S5 = function (root, opts) {
    const clean = { trims: {}, failed: [], fail_pct: 0, sigma_a_db: 0, sigma_phi_deg: 0, seed: 1, f_ratio: 1, ttd: false, dual: 0, dither: false };
    const st = Object.assign({ mode: 'linear', N: S.my.N, d: S.my.d, theta0: 0, phi0: 0, x_axis: 'theta', view3d: false, weight: S.my.weight, sll: S.my.sll, nbar: S.my.nbar, element: 'isotropic', q: 1.2, e_rad: 1, P: 0, dither: false, seed: 1, sigma_a_db: 0, sigma_phi_deg: 0, fail_pct: 0, failed: [], f_ratio: 1, ttd: false, nulls: [], show_energy_pie: false, show_ideal: true, Nx: 16, Ny: 16, dual: 0 }, opts.state || {});
    const studio = (opts.groups || []).includes('nulls');
    st.trims = {};
    if (studio && root.closest('.sec')?.querySelector('[data-array-reading="design"]')) {
      Object.assign(st, { mode: 'linear', N: 16, d: .5, theta0: 0, weight: 'uniform', task: null });
    }
    const open = {}; (opts.groups || ['scan']).forEach((g) => { open[g] = 1; }); if (!open.read && !(opts.state && 'view3d' in opts.state)) st.view3d = true; const preset0 = JSON.parse(JSON.stringify(st)); let follow = !studio && !(opts.state && ('N' in opts.state || 'mode' in opts.state));
    const fr = UI.frame(root, { id: 'S5', title: '波束成形主控台', sub: opts.sub || '', cols: 'cols-3' }), left = h('div', { class: 'sb-side' }), main = h('div', { class: 'sb-main' }), right = h('div', { class: 'sb-side' }); fr.body.appendChild(left); fr.body.appendChild(main); fr.body.appendChild(right);
    const c1w = h('div'), c2w = h('div'), c3w = h('div'); main.appendChild(c1w); main.appendChild(c2w); main.appendChild(c3w);
    const cv1 = UI.canvas(c1w, { h: 268, label: '直角坐标方向图' }), cv2 = UI.canvas(c2w, { h: (w) => (w < 520 ? 400 : 196), label: '极坐标与三维视图' }), cv3 = UI.canvas(c3w, { h: () => (st.mode === 'planar' ? 8 : 62), label: '阵列几何：方块大小为幅度，颜色为相位' });
    const noteEl = fr.foot(''); noteEl.style.display = 'none';
    let R = null, morph = st.x_axis === 'u' ? 1 : 0, view = { az: -0.55, el: 0.42 }, hl = null, ddCache = null, lock = null;
    /* ---------- 控件 ---------- */
    const C = {}, G = {};
    const mkGroup = (key, title, kids) => { const g = UI.group(title); kids.forEach((k) => k && g.body.appendChild(k.el || k)); const lm = h('div', { class: 'lockmsg', html: '<span>' + GROUPS[key] + ' 出现</span>' }); lm.appendChild(UI.btn('展开', () => { open[key] = 1; layout(); }, 'sm ghost')); g.appendChild(lm); g._lm = lm; G[key] = g; left.appendChild(g); return g; };
    C.theta0 = UI.slider({ label: '<i>θ</i>₀ 扫描角', tok: 'geom', min: -90, max: 90, step: 0.5, value: st.theta0, fmt: (v) => v.toFixed(1) + '°', on: (v) => upd({ theta0: v }) });
    C.phi0 = UI.slider({ label: '<i>φ</i>₀ 方位', tok: 'geom', min: 0, max: 360, step: 1, value: st.phi0, fmt: (v) => v + '°', on: (v) => upd({ phi0: v }) });
    C.axis = UI.seg([{ v: 'theta', label: '角度 θ' }, { v: 'u', label: 'u = sinθ' }], st.x_axis, (v) => upd({ x_axis: v }));
    C.v3 = UI.check('三维视图（可拖动旋转）', st.view3d, (v) => upd({ view3d: v }));
    mkGroup('scan', '扫描', [C.theta0, C.phi0, UI.row('横轴', C.axis), C.v3]);
    C.mode = UI.seg([{ v: 'linear', label: '线阵' }, { v: 'planar', label: '平面阵' }], st.mode, (v) => upd({ mode: v }));
    C.N = UI.slider({ label: '<i>N</i> 阵元数', tok: 'index', min: 2, max: 64, step: 1, value: st.N, on: (v) => upd({ N: v }) });
    C.Nx = UI.slider({ label: '<i>N</i>ₓ = <i>N</i>ᵧ', tok: 'index', min: 2, max: 40, step: 1, value: st.Nx, on: (v) => upd({ Nx: v, Ny: v }) });
    C.d = UI.slider({ label: '<i>d</i>/λ 间距', tok: 'geom', min: 0.1, max: 1.5, step: 0.005, value: st.d, fmt: (v) => v.toFixed(3), on: (v) => upd({ d: v }) });
    mkGroup('array', '阵列', [opts.planar ? UI.row(null, C.mode) : null, C.N, C.Nx, C.d]);
    C.weight = UI.select(WN, st.weight === 'custom' || st.weight === 'binomial' ? 'uniform' : st.weight, (v) => upd({ weight: v }), '加权');
    C.sll = UI.slider({ label: '副瓣电平', tok: 'amp', min: 15, max: 60, step: 1, value: st.sll, fmt: (v) => '−' + v + ' dB', on: (v) => upd({ sll: v }) });
    C.nbar = UI.slider({ label: '<i>n̄</i>', tok: 'amp', min: 2, max: 10, step: 1, value: st.nbar, on: (v) => upd({ nbar: v }) });
    mkGroup('taper', '幅度加权', [UI.row(null, C.weight), C.sll, C.nbar]);
    C.elem = UI.seg([{ v: 'isotropic', label: '各向同性' }, { v: 'patch', label: '贴片 cos^q θ' }], st.element, (v) => upd({ element: v }));
    C.q = UI.slider({ label: '<i>q</i>', tok: 'efield', min: 0.5, max: 2, step: 0.1, value: st.q, fmt: (v) => v.toFixed(1), on: (v) => upd({ q: v }) });
    mkGroup('planar', '单元（平面阵）', [UI.row(null, C.elem), C.q]);
    C.P = UI.select([{ v: 0, label: '理想（连续相位）' }].concat([1, 2, 3, 4, 5, 6, 7, 8].map((p) => ({ v: p, label: p + ' 位移相器' }))), st.P, (v) => upd({ P: +v }), '移相器位数');
    C.sa = UI.slider({ label: '幅度误差 σ', tok: 'amp', min: 0, max: 2, step: 0.05, value: st.sigma_a_db, fmt: (v) => v.toFixed(2) + ' dB', on: (v) => upd({ sigma_a_db: v }) });
    C.sp = UI.slider({ label: '相位误差 σ', tok: 'phase', min: 0, max: 20, step: 0.5, value: st.sigma_phi_deg, fmt: (v) => v.toFixed(1) + '°', on: (v) => upd({ sigma_phi_deg: v }) });
    C.fr = UI.slider({ label: '<i>f</i>/<i>f</i>₀', tok: 'geom', min: 0.8, max: 1.25, step: 0.005, value: st.f_ratio, fmt: (v) => v.toFixed(3), on: (v) => upd({ f_ratio: v }) });
    C.ttd = UI.check('真时延导向', st.ttd, (v) => upd({ ttd: v }));
    mkGroup('nonideal', '非理想', [UI.row(null, C.P), C.sa, C.sp, UI.row(null, UI.btn('换一组随机误差', () => upd({ seed: st.seed + 1 })), UI.btn('清除失效阵元', () => upd({ failed: [] }))), C.fr, C.ttd]);
    const nullBox = h('div', { class: 'grp' }); mkGroup('nulls', '零陷', [nullBox, UI.btn(UI.icon('plus') + '加一个零陷', () => { if (st.nulls.length < 3) upd({ nulls: st.nulls.concat([st.theta0 + 20 > 85 ? st.theta0 - 20 : st.theta0 + 20]) }); })]);
    function paintNulls() { nullBox.innerHTML = ''; st.nulls.forEach((t, i) => { const s = UI.slider({ label: '零陷 ' + (i + 1), tok: 'grating', min: -90, max: 90, step: 0.5, value: t, fmt: (v) => v.toFixed(1) + '°', on: (v) => { st.nulls[i] = v; upd({}); } }); const row = h('div', { style: 'display:grid;grid-template-columns:1fr auto;gap:4px;align-items:center' }, s.el, Object.assign(UI.btn(UI.icon('x'), () => { st.nulls.splice(i, 1); upd({ nulls: st.nulls.slice() }); }, 'sm ghost sq'), { title: '删除这个零陷' })); nullBox.appendChild(row); }); }
    if (opts.presets) { const pb = h('div', { class: 'presets' }); opts.presets.forEach((k) => { const p = PRESETS[k]; if (p) pb.appendChild(UI.btn(p.label, () => { follow = k === 'my'; const o = { ...clean, nulls: [], ...p.get() }; if (!('dual' in o)) o.dual = 0; if (!('failed' in o)) o.failed = []; if (o.mode === 'linear') Object.assign(o, { sigma_a_db: o.sigma_a_db || 0, sigma_phi_deg: o.sigma_phi_deg || 0, f_ratio: o.f_ratio || 1 }); upd(o); note(p.note); })); }); const g = UI.group('预设', pb); left.appendChild(g); }
    const note = (t) => { noteEl.style.display = t ? '' : 'none'; noteEl.textContent = t || ''; };
    const RO = [['pk', '主瓣方向'], ['hp', 'HPBW'], ['fn', 'FNBW'], ['sl', '最高副瓣'], ['D', '方向性系数 D'], ['eta', '锥削效率 η<sub>t</sub>'], ['frac', '主瓣占辐射功率'], ['loss', '扫描损失（单元）'], ['gl', '栅瓣'], ['nu', '零陷'], ['bw', '瞬时带宽（移相器）']], ro = UI.readouts(RO.map((r) => ({ k: r[0], label: r[1] }))); right.appendChild(ro.el);
    const powerAudit = !!root.closest('#s5-7'), squintAudit = !!root.closest('#s5-12');
    const auditLine = h('div', { class: 'sb-foot' });
    if (powerAudit || squintAudit) main.prepend(auditLine);
    function updatePowerLine() {
      if (!powerAudit && !squintAudit) return;
      auditLine.hidden = !!(R.planar || R.invalid || st.dual || !(R.mt.peak > 0 && R.D > 0));
      if (auditLine.hidden) return;
      const m = K.targetPower(R, st.theta0);
      if (powerAudit) {
        auditLine.textContent = '与 ' + st.N + ' 路单位等幅半波阵相比，当前总辐射功率为 ' + f2(m.total * 100, 1) +
          '%。若将总功率调回参照值，' + f2(st.theta0, 1) + '° 处的强度为参照阵目标强度的 ' + f2(m.sameTotal * 100, 1) + '%。';
      } else {
        auditLine.textContent = st.N + ' 元 · ' + f2(10 * st.f_ratio, 2) + ' GHz · ' + (st.ttd ? '真时延' : '固定相移') +
          '　' + f2(st.theta0, 1) + '° 处强度为本次峰值的 ' + f2(100 * m.relative, 2) + '%' + (m.relative < 1e-12 ? '（零点）' : '');
      }
    }
    fr.tools.appendChild(UI.btn('用我的阵列', () => { follow = true; upd({ ...clean, ...PRESETS.my.get() }); note(''); }, 'sm ghost')); fr.tools.appendChild(UI.btn(UI.icon('rotate-ccw') + '本节预设', () => { follow = false; upd(JSON.parse(JSON.stringify(preset0))); note(''); }, 'sm ghost'));
    /* 5.11 在原仪器中进行核验、逐元实验与对照。其余五处 S5 仍按各节解锁。 */
    let current = 0, reference = null, controls = null, audit = null;
    const wrap = deg => {
      const value = deg - 360 * Math.floor((deg + 180) / 360);
      return Math.abs(value) < 1e-8 ? 0 : value;
    };
    const phi = (w, i) => K.deg(Math.atan2(w.im[i], w.re[i]));
    function setupStudio() {
      root.classList.add('s5-lab'); left.classList.add('s5-array');
      const line = h('div', { class: 's5-bench' });
      const checkpoint = h('div', { class: 's5-conditions' });
      const design = h('div', { class: 's5-criteria', 'aria-live': 'polite' });
      const guide = h('div', { class: 's5-guide' });
      const compare = h('div', { class: 's5-compare' });
      const snapText = h('span');
      const angles = UI.seg([-60, 0, 60].map(v => ({ v, label: (v > 0 ? '+' : '') + f2(v, 0) + '°' })), st.theta0, v => upd({ theta0: v, f_ratio: 1 }), '在 10 GHz 切换扫描角');
      const save = UI.btn('留作对照', () => {
        reference = { state: api.get(), result: R };
        sync(); cv1.dirty();
      });
      const restore = UI.btn('恢复方案', () => { follow = false; upd(JSON.parse(JSON.stringify(reference.state))); note(''); });
      const clear = UI.btn('清除对照', () => { reference = null; sync(); cv1.dirty(); }, 'sm ghost');
      const heading = h('strong'), goal = h('span');
      const stop = UI.btn('退出任务', () => upd({ task: null }));
      checkpoint.append(heading, goal, angles.el, stop, save);
      compare.append(snapText, restore, clear);
      line.append(checkpoint, design, guide, compare);
      root.insertBefore(line, fr.body);

      const tabs = UI.seg([{ v: 'all', label: '调阵列' }, { v: 'one', label: '逐元调节' }, { v: 'read', label: '读数' }], 'all', v => { root.dataset.view = v; }, '控制台视图');
      tabs.el.classList.add('s5-tabs'); fr.body.prepend(tabs.el); root.dataset.view = 'all';
      c1w.className = 's5-pattern'; c2w.className = 's5-polar';
      const chart = h('div', { class: 's5-chart' });
      const holder = h('div');
      const trace = h('div', { class: 's5-trace' });
      const canvas = UI.canvas(holder, { h: 186, label: '逐元幅相分布。拖动上排幅度柱或下排相位点，也可选阵元后用滑块调节。' });
      const legend = h('span');
      const phaseView = UI.seg([{ v: 'feed', label: '馈电相位' }, { v: 'arrival', label: '到达相位' }], 'feed', () => canvas.dirty(), '相位点含义');
      const travel = i => 360 * (R.x[i] + (st.N - 1) * st.d * st.f_ratio / 2) * Math.sin(K.rad(S.probe));
      const head = h('div', { class: 's5-chart-title' }, h('strong', { text: '逐元调节' }), phaseView.el, legend,
        Object.assign(UI.btn('探针对准 θ₀', () => { phaseView.set('arrival'); S.setProbe(st.theta0, 'S5'); }), { ariaLabel: '探针对准 θ₀' }));
      cv1.el.tabIndex = 0;
      cv1.el.setAttribute('role', 'slider');
      cv1.el.setAttribute('aria-label', '方向图探针角，左右方向键每次改变半度');
      cv1.el.setAttribute('aria-valuemin', '-90');
      cv1.el.setAttribute('aria-valuemax', '90');
      cv1.el.addEventListener('keydown', e => {
        const steps = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 };
        if (!(e.key in steps)) return;
        e.preventDefault();
        S.setProbe(S.probe + steps[e.key] * (e.shiftKey ? 5 : .5), 'S5');
      });
      chart.append(head, holder, trace);
      main.insertBefore(chart, c2w);
      const index = UI.select([], 0, v => select(+v), '选取阵元');
      const trim = change => upd({ trims: { ...st.trims, [current]: { ...st.trims[current], ...change } } });
      const gain = UI.slider({ label: '幅度', tok: 'amp', min: 0, max: 1.5, step: .01, exact: true, value: 1, fmt: v => f2(v, 2), on: amp => trim({ amp }) });
      const delay = UI.slider({ label: '附加相位', tok: 'phase', min: -180, max: 180, step: 1, value: 0, fmt: v => UI.sgn(v, 0) + '°', on: phase => trim({ phase }) });
      const shift = UI.slider({ label: '位置偏移', tok: 'geom', min: -.4, max: .4, step: .01, value: 0, fmt: v => UI.sgn(v, 2) + 'd', on: offset => trim({ offset }) });
      const toggle = UI.btn('模拟失效', () => {
        const failed = st.failed.filter(i => i !== current);
        if (failed.length === st.failed.length) failed.push(current);
        upd({ failed });
      });
      const reset = UI.btn('复位本元', () => {
        const trims = { ...st.trims }; delete trims[current];
        upd({ trims, failed: st.failed.filter(i => i !== current) });
      });
      const resetAll = UI.btn('复位全部阵元', () => upd({ trims: {}, failed: [] }), 'sm ghost');
      const info = h('div', { class: 's5-info' });
      const select = i => { current = i; syncOne(); canvas.dirty(); };
      const pane = UI.group('单个阵元', UI.row(null, index, toggle), gain, delay, shift, UI.row(null, reset, resetAll), info);
      pane.classList.add('s5-element'); right.prepend(pane);
      const explain = h('details', { class: 's5-methods' }, h('summary', { text: '幅相和位置怎样计入？' }),
        h('div', { text: '从左起 n = 0。先按标称位置导向、施加零陷，再覆盖选中阵元的相对幅度、叠加相位，最后计入量化、随机误差和失效。幅度 1 取均匀阵单元的激励幅度。' }),
        h('div', { text: '位置偏移按间距 d 计，改变传播路程，保持标称导向相位。附加相位取正表示超前。到达相位要再加上传播相位，以 0 号阵元的标称位置为参考。图中实心为设定值，空心为有偏差的实际值，叉号表示无电流。' }),
        h('div', { text: '方向图按各自峰值归一。锥削效率只看有效幅度分布。单元取各向同性，忽略互耦、馈线和安装损耗。非等距或缺元时，逐点算方向图，不套用等距阵的栅瓣上限。' }));
      pane.append(explain);
      let bars;
      canvas.draw = (ctx, width) => {
        if (!R || R.planar) return;
        const c = UI.C(), pitch = (width - 58) / st.N, maxAmp = Math.max(1.2, ...R.amp, ...R.w.re.map((v, i) => Math.hypot(v, R.w.im[i])));
        const xs = Array.from(R.x0, v => 42 + pitch * (v / st.d + st.N / 2));
        const yA = a => 75 - 63 * a / maxAmp, yP = a => 129 - 33 * a / 180;
        bars = { xs, maxAmp };
        ctx.fillStyle = UI.a(c.beam, .09); ctx.fillRect(xs[current] - pitch * .44, 3, pitch * .88, 161);
        ctx.font = UI.font(11, true); ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
        for (const [y, text] of [[yA(1), '1'], [75, '0'], [96, '+180°'], [129, '0°'], [162, '−180°']]) {
          ctx.fillStyle = y <= 75 ? c.amp : c.phase; ctx.fillText(text, 36, y);
          ctx.strokeStyle = c.rule; ctx.beginPath(); ctx.moveTo(42, y); ctx.lineTo(width - 16, y); ctx.stroke();
        }
        const dot = (x, y, hollow = false) => {
          ctx.beginPath(); ctx.arc(x, y, Math.min(4, Math.max(1.6, pitch * .25)), 0, TAU);
          ctx.fillStyle = hollow ? c.panel : c.phase; ctx.fill();
          if (hollow) { ctx.strokeStyle = c.ink; ctx.lineWidth = 1.3; ctx.stroke(); }
        };
        const skip = Math.ceil(24 / pitch);
        ctx.textAlign = 'center';
        xs.forEach((x, n) => {
          const bw = Math.min(24, pitch * .56), y = yA(R.amp[n]);
          const actual = Math.hypot(R.w.re[n], R.w.im[n]);
          ctx.fillStyle = UI.a(c.amp, n === current ? .8 : .43);
          ctx.fillRect(x - bw / 2, y, bw, 75 - y);
          ctx.fillStyle = c.amp; ctx.fillRect(x - bw / 2, y - 1.5, bw, 3);
          if (actual < 1e-10) {
            ctx.fillStyle = c.grating; ctx.font = UI.font(17, true, true); ctx.fillText('×', x, 129);
          } else {
            const p = K.deg(R.phase[n]), path = phaseView.get() === 'arrival' ? travel(n) : 0;
            dot(x, yP(wrap(p + path)));
            if (Math.abs(actual - R.amp[n]) > .005) dot(x, yA(actual), true);
            if (Math.abs(wrap(phi(R.w, n) - p)) > .1) dot(x, yP(wrap(phi(R.w, n) + path)), true);
          }
          if (n === current || (!(n % skip) && Math.abs(x - xs[current]) > 18)) {
            ctx.fillStyle = n === current ? c.beam : c.ink2; ctx.font = UI.font(11, true, n === current);
            ctx.fillText(String(n), x, 177);
          }
        });
        ctx.fillStyle = c.ink2; ctx.fillText('n', 31, 177);
      };
      UI.drag(canvas.el, {
        start(x, y) {
          if (!bars || x < 40 || y > 184) return null;
          const best = bars.xs.reduce((a, b, n) => Math.abs(b - x) < Math.abs(bars.xs[a] - x) ? n : a, 0);
          select(best);
          return { y, amp: R.amp[best], phase: st.trims[best]?.phase || 0, maxAmp: bars.maxAmp };
        },
        move(hd, x, y) {
          if (Math.abs(hd.y - y) < 2 || hd.y >= 168) return;
          if (hd.y < 85) trim({ amp: K.clamp(Math.round(100 * (hd.amp + (hd.y - y) * hd.maxAmp / 63)) / 100, 0, 1.5) });
          else trim({ phase: Math.round(wrap(hd.phase + 180 * (hd.y - y) / 33)) });
        }, hover: (x, y) => x < 40 ? '' : y >= 168 ? 'pointer' : 'ns-resize'
      });
      function updateTrace() {
        if (!R || R.planar) return;
        cv1.el.setAttribute('aria-valuenow', String(S.probe));
        const i = current, a = Math.hypot(R.w.re[i], R.w.im[i]), p = phi(R.w, i);
        const phase = wrap(p + travel(i));
        if (phaseView.get() === 'arrival') canvas.dirty();
        const feed = a < 1e-10 ? '无电流' : '实际幅度 ' + f2(a, 2) + '，相位 ' + f2(wrap(p), 1) + '°';
        trace.textContent = 'n = ' + i + '　' + feed + (a < 1e-10 ? '' : '　→　' + f2(S.probe, 1) + '° 探针处相位 ' + f2(phase, 1) + '°');
      }
      function syncOne() {
        current = Math.min(current, st.N - 1);
        if (index.el.options.length !== st.N) {
          index.el.replaceChildren(...Array.from({ length: st.N }, (_, i) => h('option', { value: i, text: 'n = ' + i })));
        }
        const t = st.trims[current] || {}, off = st.failed.includes(current);
        index.set(current); gain.range(0, Math.max(1.5, Math.ceil(R.amp[current] * 100) / 100));
        gain.set(R.amp[current]); delay.set(t.phase || 0); shift.set(t.offset || 0);
        toggle.textContent = off ? '恢复馈电' : '模拟失效';
        toggle.setAttribute('aria-pressed', String(off));
        const position = '位置 ' + f2(R.x0[current], 3) + ' λ₀';
        const phase = '设定相位 ' + f2(wrap(K.deg(R.phase[current])), 1) + '°';
        info.textContent = position + '，' + phase + '。' + (off ? '本元失效，调整要等恢复馈电后才生效。' : '');
        updateTrace();
      }
      function sync() {
        line.hidden = pane.hidden = chart.hidden = R.planar;
        if (R.planar) return;
        syncOne(); canvas.dirty();
        legend.textContent = st.P || st.sigma_a_db || st.sigma_phi_deg || (st.ttd && st.f_ratio !== 1)
          ? '拖动实心标记，空心为实际值' : '上下拖动幅度柱或相位点';
        audit = designCheck(st, R);
        angles.set(st.f_ratio === 1 ? st.theta0 : null);
        heading.textContent = st.task ? '工作坊 · ' + st.task : '核验 ±60°';
        goal.textContent = st.task ? '下方实时核验' : '10 GHz 屋顶终端';
        stop.hidden = !st.task; angles.el.hidden = design.hidden = !!st.task;
        const pass = (label, value, ok) => h('div', { class: ok === null ? 'uncertain' : ok ? 'met' : 'miss' },
          h('span', { text: label }), h('b', { text: (ok === null ? '' : ok ? '✓ ' : '× ') + value }));
        const { hpbw, sll, clear, limit } = audit;
        design.replaceChildren(
          pass('±60° 等距阵无栅瓣', clear === null ? '需复核' : f2(st.d, 3) + ' λ₀', clear),
          pass('法向 HPBW ≤ 8°', hpbw === null ? '未判定' : f2(hpbw, 2) + '°', hpbw === null ? null : hpbw <= 8),
          pass('法向最高副瓣 ≤ −25 dB', sll === null ? '未判定' : f2(sll, 2) + ' dB', sll === null ? null : sll <= -25 + 1e-7)
        );
        const scan = R.invalid ? R.invalid : R.tied ? '存在多个近等高峰，不能唯一确定指向。'
          : '当前指向偏差 ' + (Math.abs(R.mt.thetaPeak - st.theta0) < .005 ? '0.00' : UI.sgn(R.mt.thetaPeak - st.theta0, 2)) + '°。';
        const rule = clear === null ? '非等距、缺元或约束冲突，等距阵判据不适用。'
          : '间距须小于 ' + f2(limit, 5) + ' λ₀。';
        const span = (R.x0[st.N - 1] - R.x0[0]) * K.C0 / 1e7;
        guide.textContent = '首尾跨度 ' + f2(span, 1) + ' mm（' + f2(span / (K.C0 / 1e7), 2) + ' λ₀）。' + rule + (st.f_ratio !== 1 ? '上方按设计频率核验。' : '') + scan +
          (!audit.centered && !R.invalid ? '法向设置未得到唯一的居中主瓣。' : '');
        if (st.task) guide.textContent = scan;
        if (!R.invalid) {
          const target = R.targetD < 1e-12 ? '< −120' : f2(K.dB10(R.targetD), 2);
          guide.textContent += ' 方向性系数（dBi）　目标方向 ' + target + '　峰值 ' + f2(R.DdBi, 2) + '。';
        }
        compare.hidden = !reference; save.disabled = !!R.invalid;
        save.textContent = reference ? '更新对照' : '留作对照';
        if (reference) {
          const s = reference.state, mt = reference.result.mt;
          snapText.textContent = '虚线对照　' + s.N + ' 元 · ' + f2(s.d, 3) + ' λ₀ · ' + (s.P ? s.P + ' 位' : '连续') +
            '　峰值 ' + f2(mt.thetaPeak, 2) + '° · HPBW ' + (mt.clipped ? '不完整' : f2(mt.hpbw, 2) + '°') +
            ' · 副瓣 ' + (isFinite(mt.sllDb) ? f2(mt.sllDb, 2) + ' dB' : '未测得');
        }
      }
      return { sync, updateTrace, select };
    }
    if (studio) controls = setupStudio();


    function layout() {
      const pl = st.mode === 'planar'; for (const k in G) { const on = !!open[k]; G[k].classList.toggle('locked', !on); G[k]._lm.style.display = on ? 'none' : ''; }
      C.phi0.el.style.display = pl ? '' : 'none'; C.N.el.style.display = pl ? 'none' : ''; C.Nx.el.style.display = pl ? '' : 'none'; C.axis.el.parentNode.style.display = pl ? 'none' : '';
      C.sll.el.style.display = (st.weight === 'cheb' || st.weight === 'taylor') ? '' : 'none'; C.nbar.el.style.display = st.weight === 'taylor' ? '' : 'none'; C.q.el.style.display = st.element === 'patch' ? '' : 'none';
      G.planar.style.display = pl ? '' : 'none'; G.nulls.style.display = pl ? 'none' : ''; [C.sa, C.sp, C.fr].forEach((x) => x.enable(!pl)); C.theta0.range(pl ? 0 : -90, 90);
      const full = !!open.read; ['fn', 'eta', 'frac'].forEach((k) => ro.show(k, full && !pl)); ro.show('loss', pl); ro.show('nu', !pl && st.nulls.length > 0); ro.show('bw', !!open.nonideal && !pl); ro.show('gl', !!open.array || pl || (R && R.glIn && R.glIn.length > 0));
      cv3.el.parentNode.style.display = pl ? 'none' : '';
    }
    /* ---------- 计算 ---------- */
    function amps(N) { return K.weights(st.weight, N, { sll: st.sll, nbar: st.nbar }); }
    function calcLinear() {
      if (studio) {
        const r = synthesize(st);
        const dirty = st.P || st.sigma_a_db || st.sigma_phi_deg || st.fail_pct || st.failed.length || st.f_ratio !== 1 || st.nulls.length || Object.keys(st.trims).length;
        r.ideal = dirty ? K.evalLinear({ N: st.N, d: st.d, theta0: st.theta0, amp: r.a }) : null;
        return r;
      }
      const N = st.N, cfg = { N, d: st.d, theta0: st.theta0, amp: amps(N), P: st.P || null, dither: st.dither, seed: st.seed, nulls: st.nulls, sigAdB: st.sigma_a_db, sigPhiDeg: st.sigma_phi_deg, pFail: st.fail_pct / 100, failed: st.failed, fRatio: st.f_ratio, ttd: st.ttd };
      let r; if (st.dual) { const x = K.pos(N, d_()), u = Math.sin(K.rad(st.dual)), a = amps(N), w1 = K.steer(a, x, u), w2 = K.steer(a, x, -u), w = K.cvec(N); for (let i = 0; i < N; i++) { w.re[i] = w1.re[i] + w2.re[i]; w.im[i] = w1.im[i] + w2.im[i]; } const mt = K.metrics(w, x, { near: u, d: st.d, u0: u }); r = { x, w, a, mt, D: K.directivity(w, x, mt.uPeak), etaT: K.taperEff(a), frac: K.lobeFractions(mt), nullInfo: null }; r.DdBi = K.dB10(r.D); } else r = K.evalLinear(cfg);
      const dirty = st.P || st.sigma_a_db || st.sigma_phi_deg || st.fail_pct || st.failed.length || st.f_ratio !== 1 || st.nulls.length; r.ideal = dirty && !st.dual ? K.evalLinear({ N, d: st.d, theta0: st.theta0, amp: cfg.amp }) : null;
      r.glIn = r.mt.grating.filter((g) => g.peakInside && g.levelDb > -6); r.skirt = r.mt.grating.filter((g) => !g.peakInside && g.levelDb > -13); return r;
    }
    const d_ = () => st.d;
    function calcPlanar() {
      const Nx = st.Nx, Ny = st.Ny, d = st.d, ax = amps(Nx), ay = amps(Ny), th = K.rad(st.theta0), u0 = Math.sin(th) * Math.cos(K.rad(st.phi0)), v0 = Math.sin(th) * Math.sin(K.rad(st.phi0)), xs = K.pos(Nx, d), ys = K.pos(Ny, d), M = 4097;
      const quant = st.P > 0 && Nx * Ny <= 400; let F;
      if (!quant) { const gx = K.afGrid(K.steer(ax, xs, u0), xs, -1.6, 1.6, M), gy = K.afGrid(K.steer(ay, ys, v0), ys, -1.6, 1.6, M), sx = ax.reduce((p, q) => p + q, 0), sy = ay.reduce((p, q) => p + q, 0), lk = (g, u) => { const t = (K.clamp(u, -1.6, 1.6) + 1.6) * (M - 1) / 3.2, k = Math.min(M - 2, Math.floor(t)), f = t - k; return g[k] * (1 - f) + g[k + 1] * f; }; F = (u, v) => lk(gx, u) * lk(gy, v) / (sx * sy); }
      else { const n = Nx * Ny, X = new Float64Array(n), Y = new Float64Array(n), A = new Float64Array(n), al = new Float64Array(n); let k = 0, sum = 0; for (let i = 0; i < Nx; i++) for (let j = 0; j < Ny; j++, k++) { X[k] = xs[i]; Y[k] = ys[j]; A[k] = ax[i] * ay[j]; sum += A[k]; al[k] = -TAU * (i * d * u0 + j * d * v0); } const qp = K.quantize(al, st.P), cr = new Float64Array(n), ci = new Float64Array(n); for (k = 0; k < n; k++) { cr[k] = A[k] * Math.cos(qp[k] - al[k]); ci[k] = A[k] * Math.sin(qp[k] - al[k]); } F = (u, v) => { let re = 0, im = 0; for (let k2 = 0; k2 < n; k2++) { const p = TAU * (X[k2] * (u - u0) + Y[k2] * (v - v0)), c = Math.cos(p), s = Math.sin(p); re += cr[k2] * c - ci[k2] * s; im += cr[k2] * s + ci[k2] * c; } return Math.hypot(re, im) / sum; }; }
      const ep = (t) => K.elementPower(st.element === 'patch' ? 'patch' : 'isotropic', t, 0, st.q), cp = Math.cos(K.rad(st.phi0)), sp = Math.sin(K.rad(st.phi0)), nC = 1441, cut = new Float64Array(nC);
      for (let i = 0; i < nC; i++) { const t = K.rad(-90 + i * 0.125), s = Math.sin(t); cut[i] = F(s * cp, s * sp) * Math.sqrt(ep(Math.abs(t))); }
      // 切面指标
      let ip = Math.round((st.theta0 + 90) / 0.125), lo = Math.max(0, ip - 60), hi = Math.min(nC - 1, ip + 60); for (let i = lo; i <= hi; i++) if (cut[i] > cut[ip]) ip = i; const pk = cut[ip], half = pk / Math.SQRT2; let a = ip, b = ip; while (a > 0 && cut[a] > half) a--; while (b < nC - 1 && cut[b] > half) b++;
      const xa = a + (half - cut[a]) / (cut[a + 1] - cut[a] || 1), xb = b - (half - cut[b]) / (cut[b - 1] - cut[b] || 1), hp = (xb - xa) * 0.125; let nl = ip, nr = ip; while (nl > 1 && !(cut[nl] <= cut[nl - 1] && cut[nl] <= cut[nl + 1])) nl--; while (nr < nC - 2 && !(cut[nr] <= cut[nr - 1] && cut[nr] <= cut[nr + 1])) nr++; let sl = 0; for (let i = 0; i < nC; i++) if ((i < nl || i > nr) && cut[i] > sl) sl = cut[i];
      const gls = K.gratingPoints('rect', d, d, u0, v0, 1.6), glIn = gls.filter((g) => g.inside);
      const pd = quant ? null : K.planarDirectivity(ax, ay, d, d, u0, v0, st.element === 'patch' ? 'patch' : 'isotropic', st.q);
      return { planar: true, F, ep, cut, nC, pk, thetaPeak: -90 + ip * 0.125, hpbw: hp, sllDb: K.dB20(sl / pk), u0, v0, gls, glIn, D: pd ? pd.D : null, etaT: K.taperEff(ax) * K.taperEff(ay), quant, quantSkipped: st.P > 0 && !quant };
    }
    function calc() { R = st.mode === 'planar' ? calcPlanar() : calcLinear(); return R; }
    /* ---------- 图 1：直角坐标 ---------- */
    cv1.draw = function (ctx, w, hh) {
      if (!R) calc();
      if (R.invalid) {
        UI.label(ctx, '暂无可判读的方向图', w / 2, hh / 2, { align: 'center', mono: false, color: UI.C().ink, bg: false });
        st._b1 = null; return;
      }
      const c = UI.C(), floor = (st.weight === 'cheb' || st.weight === 'taylor') && st.sll > 33 ? -60 : -40, b = { x: 44, y: 18, w: w - 60, h: hh - 60 }, yt = []; for (let v = 0; v >= floor; v -= 10) yt.push(v);
      const Xm = (u) => { const t = K.deg(Math.asin(K.clamp(u, -1, 1))) / 90; return b.x + ((t * (1 - morph) + u * morph) + 1) / 2 * b.w; };
      const A = UI.rect(ctx, b, { xmin: -1, xmax: 1, ymin: floor, ymax: 0, yticks: yt, ylabel: R.planar ? '总方向图（dB），过主瓣的切面 φ = ' + f2(st.phi0, 0) + '°' : '|AF|（dB，对峰值归一）' }), Y = (v) => A.Y(Math.max(floor, v));
      // 两套刻度交叉淡入
      ctx.font = UI.font(10.5, true); ctx.textAlign = 'center'; ctx.textBaseline = 'top';
      const tick = (u, lab, al) => { const x = Math.round(Xm(u)) + 0.5; ctx.globalAlpha = al; ctx.strokeStyle = c.rule; ctx.beginPath(); ctx.moveTo(x, b.y); ctx.lineTo(x, b.y + b.h); ctx.stroke(); ctx.fillStyle = c.ink3; ctx.fillText(lab, x, b.y + b.h + 5); ctx.globalAlpha = 1; };
      if (R.planar) { for (let t = -90; t <= 90; t += 30) tick(Math.sin(K.rad(t)), t + '°', 1); }
      else { if (morph < 0.98) for (let t = -90; t <= 90; t += 15) tick(Math.sin(K.rad(t)), (t % 30 === 0 ? t + '°' : ''), (1 - morph) * (t % 30 === 0 ? 1 : 0.5)); if (morph > 0.02) for (let u = -1; u <= 1.001; u += 0.25) tick(u, (Math.abs(u * 2 % 1) < 1e-6 ? u.toFixed(1) : ''), morph * (Math.abs(u * 2 % 1) < 1e-6 ? 1 : 0.5)); }
      ctx.fillStyle = c.ink2; ctx.font = UI.font(11); ctx.textAlign = 'right'; ctx.fillText(R.planar ? '切面内的角度 θ' : (morph > 0.5 ? 'u = sin θ' : 'θ（度）'), b.x + b.w, b.y + b.h + 20);
      ctx.save(); UI.clipBox(ctx, b);
      if (R.planar) {
        ctx.beginPath(); for (let i = 0; i < R.nC; i++) { const t = -90 + i * 0.125, x = b.x + (t + 90) / 180 * b.w, y = Y(K.dB20(R.cut[i] / R.pk)); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.strokeStyle = c.beam; ctx.lineWidth = 2; ctx.lineJoin = 'round'; ctx.stroke(); ctx.lineTo(b.x + b.w, b.y + b.h); ctx.lineTo(b.x, b.y + b.h); ctx.closePath(); ctx.fillStyle = UI.a(c.beam, 0.07); ctx.fill();
        if (st.element === 'patch') { ctx.beginPath(); for (let t = -90; t <= 90; t += 1) { const x = b.x + (t + 90) / 180 * b.w, y = Y(K.dB10(R.ep(K.rad(Math.abs(t))) + 1e-9) - K.dB20(R.pk)); t > -90 ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.strokeStyle = c.efield; ctx.setLineDash([5, 4]); ctx.lineWidth = 1.2; ctx.stroke(); ctx.setLineDash([]); }
      } else {
        const g = R.mt.grid, M = g.length, pk = R.mt.peak, path = (gr, p0) => { ctx.beginPath(); for (let k = 0; k < M; k += 2) { const u = -1 + 2 * k / (M - 1), y = Y(K.dB20(gr[k] / p0)), x = Xm(u); k ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } };
        // 栅瓣区
        R.mt.grating.forEach((q) => { if (!q.peakInside && q.levelDb < -13) return; const e = R.mt.excl[1 + R.mt.grating.indexOf(q)]; if (!e) return; const xa = Xm(e[0]), xb = Xm(e[1]); ctx.fillStyle = UI.a(c.grating, 0.07); ctx.fillRect(xa, b.y, xb - xa, b.h); UI.hatch(ctx, xa, b.y, xb - xa, b.h, UI.a(c.grating, 0.16)); });
        const baseline = reference ? reference.result : R.ideal;
        if (baseline && (reference || st.show_ideal)) { path(baseline.mt.grid, baseline.mt.peak); ctx.strokeStyle = c.approx; ctx.setLineDash([4, 3]); ctx.lineWidth = 1.2; ctx.stroke(); ctx.setLineDash([]); }
        path(g, pk); ctx.strokeStyle = c.beam; ctx.lineWidth = 2; ctx.lineJoin = 'round'; ctx.stroke(); ctx.lineTo(b.x + b.w, b.y + b.h); ctx.lineTo(b.x, b.y + b.h); ctx.closePath(); ctx.fillStyle = UI.a(c.beam, 0.07); ctx.fill();
      }
      ctx.restore();
      if (!R.planar) {
        const mt = R.mt;
        // HPBW 括线
        const xa = Xm(mt.uHalf[0]), xb = Xm(mt.uHalf[1]), y3 = Y(-3.01); ctx.strokeStyle = c.ink; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(xa, y3); ctx.lineTo(xb, y3); ctx.moveTo(xa, y3 - 4); ctx.lineTo(xa, y3 + 4); ctx.moveTo(xb, y3 - 4); ctx.lineTo(xb, y3 + 4); ctx.stroke();
        UI.label(ctx, 'HPBW ' + f2(mt.hpbw, 2) + '°', xb + 8 > b.x + b.w - 90 ? xa - 8 : xb + 8, y3, { align: xb + 8 > b.x + b.w - 90 ? 'right' : 'left', color: c.ink });
        if (isFinite(mt.sllDb) && mt.sllDb > floor) { const xs = Xm(mt.uSll), ys = Y(mt.sllDb); ctx.strokeStyle = c.ink3; ctx.setLineDash([2, 3]); ctx.beginPath(); ctx.moveTo(b.x, ys); ctx.lineTo(b.x + b.w, ys); ctx.stroke(); ctx.setLineDash([]); ctx.fillStyle = c.ink2; ctx.beginPath(); ctx.arc(xs, ys, 3, 0, 7); ctx.fill(); UI.label(ctx, '副瓣 ' + f2(mt.sllDb, 1) + ' dB', b.x + 6, ys - 10, { color: c.ink2 }); }
        R.glIn.forEach((q) => { UI.label(ctx, 'GL ' + f2(q.theta, 1) + '°', Xm(q.u), b.y + 10, { align: 'center', color: c.grating, bold: true }); });
        st.nulls.forEach((t) => { const x = Xm(Math.sin(K.rad(t))); ctx.fillStyle = c.grating; ctx.beginPath(); ctx.moveTo(x, b.y + b.h); ctx.lineTo(x - 5, b.y + b.h + 9); ctx.lineTo(x + 5, b.y + b.h + 9); ctx.closePath(); ctx.fill(); ctx.strokeStyle = UI.a(c.grating, 0.5); ctx.setLineDash([2, 3]); ctx.beginPath(); ctx.moveTo(x, b.y); ctx.lineTo(x, b.y + b.h); ctx.stroke(); ctx.setLineDash([]); });
        const x0 = Xm(Math.sin(K.rad(st.theta0))); if (!st.dual) { ctx.strokeStyle = UI.a(c.geom, 0.7); ctx.setLineDash([5, 3]); ctx.beginPath(); ctx.moveTo(x0, b.y); ctx.lineTo(x0, b.y + b.h); ctx.stroke(); ctx.setLineDash([]); }
        const px = Xm(Math.sin(K.rad(S.probe))), pv = K.dB20(K.afAbs(R.w, R.x, Math.sin(K.rad(S.probe))) / mt.peak); UI.probeLine(ctx, px, b.y + b.h, px, b.y, false); ctx.fillStyle = c.geom; ctx.beginPath(); ctx.arc(px, Y(pv), 3.5, 0, 7); ctx.fill(); UI.label(ctx, f2(S.probe, 1) + '° · ' + (pv < -60 ? '< −60' : f2(pv, 1)) + ' dB', px + (px > b.x + b.w - 120 ? -8 : 8), b.y + b.h - 12, { align: px > b.x + b.w - 120 ? 'right' : 'left', color: c.geom });
        if (reference || (R.ideal && st.show_ideal)) UI.label(ctx, reference ? '--- 对照' : '--- 理想设计', b.x + b.w - 6, b.y + 10, { align: 'right', color: c.ink3, mono: false, bg: false });
      } else if (st.element === 'patch') UI.label(ctx, '--- 单元包络 cos^q θ', b.x + b.w - 6, b.y + 10, { align: 'right', color: c.efield, mono: false, bg: false });
      st._b1 = b; st._Xm = Xm;
    };
    /* ---------- 图 2：极坐标 + 三维 / 能量账 ---------- */
    function draw3d(ctx, x0, y0, w, hh) {
      const c = UI.C(), V = { az: view.az, el: view.el, s: Math.min(w / 2.7, hh / 2.45), cx: x0 + w / 2, cy: y0 + hh * 0.56 }, P = UI.proj(V), qs = [], bm = UI.rgb(c.beam), gr = UI.rgb(c.grating), bg = UI.rgb(c.panel), col = (v, sh, g) => { const k = g ? gr : bm, t = 0.25 + 0.75 * v; return 'rgb(' + Math.round((bg[0] + (k[0] - bg[0]) * t) * (0.55 + 0.45 * sh) + bg[0] * 0) + ',' + Math.round((bg[1] + (k[1] - bg[1]) * t) * (0.55 + 0.45 * sh)) + ',' + Math.round((bg[2] + (k[2] - bg[2]) * t) * (0.55 + 0.45 * sh)) + ')'; };
      let nt, np, verts, val;
      if (R.planar) { nt = 44; np = 96; verts = new Float64Array((nt + 1) * (np + 1) * 3); val = new Float64Array((nt + 1) * (np + 1)); const two = st.element !== 'patch', tm = two ? PI : PI / 2; let k = 0; for (let i = 0; i <= nt; i++) { const t = i / nt * tm, s = Math.sin(t), ct = Math.cos(t); for (let j = 0; j <= np; j++, k++) { const p = j / np * TAU, u = s * Math.cos(p), v = s * Math.sin(p), f = R.F(u, v) * Math.sqrt(R.ep(t)) / R.pk, r = Math.max(0, 1 + K.dB20(f + 1e-9) / 30); val[k] = r; verts[3 * k] = r * u; verts[3 * k + 1] = r * v; verts[3 * k + 2] = r * ct; } } }
      else { nt = 150; np = 30; verts = new Float64Array((nt + 1) * (np + 1) * 3); val = new Float64Array((nt + 1) * (np + 1)); const g = R.mt.grid, pk = R.mt.peak; let k = 0; for (let i = 0; i <= nt; i++) { const ga = i / nt * PI, u = Math.cos(ga), sg = Math.sin(ga), r = Math.max(0, 1 + K.dB20(UI.gridAt(g, u) / pk + 1e-9) / 30); for (let j = 0; j <= np; j++, k++) { const rho = j / np * TAU; val[k] = r; verts[3 * k] = r * u; verts[3 * k + 1] = r * sg * Math.cos(rho); verts[3 * k + 2] = r * sg * Math.sin(rho); } } }
      UI.surfaceQuads(P, verts, val, nt, np, (v, sh) => col(v, sh, false), qs);
      // 阵列轴线 / 阵面
      const a0 = P(-1.25, 0, 0), a1 = P(1.25, 0, 0); ctx.strokeStyle = c.rule2; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(a0[0], a0[1]); ctx.lineTo(a1[0], a1[1]); ctx.stroke(); const z1 = P(0, 0, 1.15), o = P(0, 0, 0); ctx.setLineDash([3, 3]); ctx.beginPath(); ctx.moveTo(o[0], o[1]); ctx.lineTo(z1[0], z1[1]); ctx.stroke(); ctx.setLineDash([]);
      UI.paintQuads(ctx, qs);
      ctx.font = UI.font(10.5, true); ctx.fillStyle = c.ink3; ctx.textAlign = 'center'; ctx.fillText('x（阵轴）', a1[0] + 4, a1[1] + 14); ctx.fillText('z（法线）', z1[0], z1[1] - 6);
      const shape = R.planar ? '铅笔波束' : (Math.abs(st.theta0) < 4 ? '圆盘' : Math.abs(st.theta0) > 80 ? '铅笔' : '圆锥面'); UI.label(ctx, '形状：' + shape, x0 + 12, y0 + hh - (R.planar ? 12 : 28), { color: c.ink2, mono: false, bg: false }); if (!R.planar) UI.label(ctx, '绕阵轴旋转对称', x0 + 12, y0 + hh - 12, { color: c.ink3, mono: false, bg: false });
      st._v3 = { x0, y0, w, hh };
    }
    function drawLedger(ctx, x0, y0, w, hh) {
      const c = UI.C(); if (R.planar || !open.read) { UI.label(ctx, R.planar ? '打开"三维视图"看铅笔波束' : '', x0 + 10, y0 + 16, { mono: false, bg: false, color: c.ink3 }); return; }
      // 能量环
      const fr2 = R.frac, cx = x0 + 62, cy = y0 + hh / 2 + 4, r1 = 46, r0 = 30; let a = -PI / 2; [[fr2.main, c.beam], [fr2.grating, c.grating], [fr2.side, c.approx]].forEach((s) => { if (s[0] <= 0) return; const b2 = a + TAU * s[0]; ctx.beginPath(); ctx.arc(cx, cy, r1, a, b2); ctx.arc(cx, cy, r0, b2, a, true); ctx.closePath(); ctx.fillStyle = s[1]; ctx.fill(); a = b2; });
      ctx.fillStyle = c.ink; ctx.font = UI.font(13, true, true); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('D=' + f2(R.D, 1), cx, cy); ctx.font = UI.font(10.5); ctx.textBaseline = 'alphabetic';
      ctx.textAlign = 'left'; const lg = [['主瓣 ' + f2(fr2.main * 100, 1) + '%', c.beam], ['副瓣 ' + f2(fr2.side * 100, 1) + '%', c.approx]]; if (fr2.grating > 0.001) lg.push([(R.glIn.length ? '栅瓣 ' : '裙边 ') + f2(fr2.grating * 100, 1) + '%', c.grating]); let lx = x0 + 6; ctx.font = UI.font(10.5); lg.forEach((l) => { ctx.fillStyle = l[1]; ctx.fillRect(lx, y0 + hh - 13, 8, 8); ctx.fillStyle = c.ink2; ctx.fillText(l[0], lx + 11, y0 + hh - 5); lx += ctx.measureText(l[0]).width + 22; });
      UI.label(ctx, '辐射功率的去向', x0 + 6, y0 + 10, { mono: false, bg: false, color: c.ink3 });
      // D–d 曲线
      if (studio && (R.nonuniform || R.sparse || Object.keys(st.trims).length || st.P || st.nulls.length || st.f_ratio !== 1 || st.sigma_a_db || st.sigma_phi_deg)) {
        if (w > 266) {
          UI.label(ctx, '改变馈电或位置后，', x0 + 131, y0 + 74, { color: c.ink2, mono: false, bg: false });
          UI.label(ctx, '按实际权值积分。', x0 + 131, y0 + 94, { color: c.ink2, mono: false, bg: false });
        }
        return;
      }
      const key = [st.N, st.theta0, st.weight, st.sll, st.nbar].join('|'); if (!ddCache || ddCache.key !== key) { const pts = [], a2 = amps(st.N), u0 = Math.sin(K.rad(st.theta0)); for (let d = 0.2; d <= 1.3001; d += 0.02) { const x = K.pos(st.N, d), wv = K.steer(a2, x, u0); pts.push([d, K.directivity(wv, x, u0)]); } ddCache = { key, pts, mx: Math.max.apply(null, pts.map((p) => p[1])) }; }
      const b = { x: x0 + 150, y: y0 + 22, w: w - 166, h: hh - 58 }; if (b.w < 90) return; const ym = Math.ceil(ddCache.mx * 1.1 / 5) * 5, A = UI.rect(ctx, b, { xmin: 0.2, xmax: 1.3, ymin: 0, ymax: ym, xticks: [0.25, 0.5, 0.75, 1.0, 1.25], yticks: [0, ym / 2, ym], ylabel: 'D 随间距 d/λ 的变化（N、θ₀ 同当前）' });
      ctx.beginPath(); ddCache.pts.forEach((p, i) => { i ? ctx.lineTo(A.X(p[0]), A.Y(p[1])) : ctx.moveTo(A.X(p[0]), A.Y(p[1])); }); ctx.strokeStyle = c.ink2; ctx.lineWidth = 1.5; ctx.stroke();
      const dm = K.dMax(st.theta0).center; if (dm < 1.3) { ctx.strokeStyle = c.grating; ctx.setLineDash([3, 3]); ctx.beginPath(); ctx.moveTo(A.X(dm), b.y); ctx.lineTo(A.X(dm), b.y + b.h); ctx.stroke(); ctx.setLineDash([]); UI.label(ctx, '栅瓣进入', A.X(dm) + 4, b.y + 9, { color: c.grating, mono: false, bg: false, px: 10 }); }
      if (st.d >= 0.2 && st.d <= 1.3) { ctx.fillStyle = c.beam; ctx.beginPath(); ctx.arc(A.X(st.d), A.Y(Math.min(ym, R.D)), 4.5, 0, 7); ctx.fill(); }
    }
    function drawUV(ctx, x0, y0, w, hh) {
      const c = UI.C(), sz = Math.min(w - 20, hh - 26), cx = x0 + w / 2, cy = y0 + hh / 2 + 6, sc = sz / 2 / 1.5, n = 96, img = ctx.createImageData(n, n), bm = UI.rgb(c.beam), bg = UI.rgb(c.panel), gy = UI.rgb(c.ink3);
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const u = (i + 0.5) / n * 3 - 1.5, v = 1.5 - (j + 0.5) / n * 3, r2 = u * u + v * v, f = R.F(u, v) * (r2 <= 1 ? Math.sqrt(R.ep(Math.asin(Math.sqrt(r2)))) : 1), t = K.clamp(1 + K.dB20(f / (r2 <= 1 ? R.pk : 1) + 1e-9) / 30, 0, 1), k = (j * n + i) * 4, col = r2 <= 1 ? bm : gy, al = r2 <= 1 ? t : t * 0.45; img.data[k] = bg[0] + (col[0] - bg[0]) * al; img.data[k + 1] = bg[1] + (col[1] - bg[1]) * al; img.data[k + 2] = bg[2] + (col[2] - bg[2]) * al; img.data[k + 3] = 255; }
      const tmp = document.createElement('canvas'); tmp.width = n; tmp.height = n; tmp.getContext('2d').putImageData(img, 0, 0); ctx.imageSmoothingEnabled = true; ctx.drawImage(tmp, cx - 1.5 * sc, cy - 1.5 * sc, 3 * sc, 3 * sc);
      ctx.strokeStyle = c.ink; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(cx, cy, sc, 0, TAU); ctx.stroke();
      R.gls.forEach((g) => { if (Math.abs(g.u) > 1.5 || Math.abs(g.v) > 1.5) return; ctx.strokeStyle = c.grating; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(cx + g.u * sc, cy - g.v * sc, 5, 0, TAU); if (g.inside) { ctx.fillStyle = c.grating; ctx.fill(); } ctx.stroke(); });
      ctx.fillStyle = c.panel; ctx.strokeStyle = c.geom; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(cx + R.u0 * sc, cy - R.v0 * sc, 6, 0, TAU); ctx.fill(); ctx.stroke();
      UI.label(ctx, 'u-v 平面：圆内是可见区；拖动金色圆点扫描', x0 + 8, y0 + 10, { mono: false, bg: false, color: c.ink3 }); st._uv = { cx, cy, sc };
    }
    cv2.draw = function (ctx, w, hh) {
      if (!R) calc(); if (R.invalid) { st._c2 = null; return; } const c = UI.C(), stack = w < 520, pw = stack ? w : Math.round(w * 0.46), ph = stack ? 200 : hh;
      ctx.strokeStyle = c.rule; ctx.beginPath(); ctx.moveTo(0, 0.5); ctx.lineTo(w, 0.5); if (!stack) { ctx.moveTo(pw + 0.5, 0); ctx.lineTo(pw + 0.5, hh); } ctx.stroke();
      if (R.planar) drawUV(ctx, 0, 0, pw, ph); else { const Rr = Math.min(ph - 44, pw / 2 - 30), cx = pw / 2, cy = ph - 14, Pp = UI.polar(ctx, cx, cy, Rr, { floor: -40 }), g = R.mt.grid, pk = R.mt.peak; UI.polarCurve(ctx, Pp, (t) => UI.gridAt(g, Math.sin(K.rad(t))) / pk, { stroke: c.beam, fill: UI.a(c.beam, 0.08) }); R.glIn.forEach((q) => { const p = Pp.pt(q.theta, 0); ctx.strokeStyle = c.grating; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(p[0], p[1]); ctx.stroke(); UI.label(ctx, 'GL', p[0], p[1] - 9, { align: 'center', color: c.grating, bold: true, bg: false }); }); const p = Pp.pt(S.probe, 0); UI.probeLine(ctx, cx, cy, p[0], p[1], false); st._pol = { cx, cy }; }
      const x0 = stack ? 0 : pw + 1, y0 = stack ? ph : 0, ww = stack ? w : w - pw - 1, h2 = stack ? hh - ph : hh; if (st.view3d) draw3d(ctx, x0, y0, ww, h2); else drawLedger(ctx, x0, y0, ww, h2); st._c2 = { pw, ph, stack };
    };
    /* ---------- 图 3：阵列几何 ---------- */
    cv3.draw = function (ctx, w, hh) {
      if (!R || R.planar) return; const c = UI.C(), N = st.N, cell = Math.min(26, (w - 40) / N), x0 = (w - cell * N) / 2, y0 = hh / 2 + 2; let mx = 0; for (let n = 0; n < N; n++) mx = Math.max(mx, Math.hypot(R.w.re[n], R.w.im[n]));
      ctx.strokeStyle = c.rule; ctx.beginPath(); ctx.moveTo(0, 0.5); ctx.lineTo(w, 0.5); ctx.stroke(); const ph0 = Math.atan2(R.w.im[0], R.w.re[0]), pcol = UI.rgb(c.phase), bg = UI.rgb(c.panel);
      for (let n = 0; n < N; n++) { const a = Math.hypot(R.w.re[n], R.w.im[n]) / (mx || 1), xc = x0 + (studio ? R.x0[n] / st.d + N / 2 : n + 0.5) * cell, sz = Math.max(3, (cell - 3) * Math.sqrt(a)); if (a < 1e-6) { ctx.strokeStyle = c.grating; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(xc - 4, y0 - 4); ctx.lineTo(xc + 4, y0 + 4); ctx.moveTo(xc + 4, y0 - 4); ctx.lineTo(xc - 4, y0 + 4); ctx.stroke(); continue; } const p = Math.atan2(R.w.im[n], R.w.re[n]), t = 0.25 + 0.75 * (0.5 + 0.5 * Math.cos(p)); ctx.fillStyle = 'rgb(' + Math.round(bg[0] + (pcol[0] - bg[0]) * t) + ',' + Math.round(bg[1] + (pcol[1] - bg[1]) * t) + ',' + Math.round(bg[2] + (pcol[2] - bg[2]) * t) + ')'; ctx.fillRect(xc - sz / 2, y0 - sz / 2, sz, sz); ctx.strokeStyle = c.phase; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(xc, y0); ctx.lineTo(xc + (sz / 2) * Math.cos(p), y0 - (sz / 2) * Math.sin(p)); ctx.stroke(); }
      ctx.font = UI.font(10.5); ctx.fillStyle = c.ink3; ctx.textAlign = 'left'; ctx.textBaseline = 'top'; ctx.fillText('阵元：方块大小 = 幅度，短线与深浅 = 相位' + (open.nonideal ? '；点击阵元让它失效' : ''), 10, 5); st._g3 = { x0, cell, y0 };
    };
    /* ---------- 读数 ---------- */
    function readouts() {
      updatePowerLine();
      if (R.invalid) { RO.forEach(([key]) => ro.set(key, '—')); return; }
      if (R.planar) {
        ro.set('pk', f2(R.thetaPeak, 1) + '°', '目标 θ₀ = ' + f2(st.theta0, 1) + '°，φ₀ = ' + f2(st.phi0, 0) + '°'); ro.set('hp', f2(R.hpbw, 2) + '°', '过主瓣的切面'); ro.set('sl', f2(R.sllDb, 2) + ' <small>dB</small>', '该切面内（含栅瓣）');
        ro.set('D', R.D == null ? '—' : f2(K.dB10(R.D * st.e_rad), 2) + ' <small>dBi</small>', R.D == null ? '量化时不做全空间积分' : 'D = ' + f2(R.D, 1) + '（数值积分，' + (st.element === 'patch' ? '单侧' : '双侧') + '辐射）');
        ro.set('loss', st.element === 'patch' ? f2(K.dB10(R.ep(K.rad(st.theta0)) + 1e-12), 2) + ' <small>dB</small>' : '0.00 <small>dB</small>', st.element === 'patch' ? 'cos^' + st.q.toFixed(1) + ' θ₀' : '各向同性单元没有扫描损失'); ro.set('gl', R.glIn.length ? '<span class="pill gl">已进入可见区</span>' : '<span class="pill ok">无</span>', R.quantSkipped ? '阵元数超过 400，平面模式不计算量化' : (st.P ? st.P + ' 位量化（逐元计算）' :
            Math.abs(R.v0) < 1e-10 && st.phi0 === 0 && R.u0 >= 0 ? '左侧副本 u = ' + f2(R.u0 - 1 / st.d, 3) +
              (Math.abs(R.u0 - 1 / st.d) <= 1 ? '，约 ' + f2(K.deg(Math.asin(R.u0 - 1 / st.d)), 1) + '°' : '，中心在圆外') : null), R.glIn.length ? 'bad' : ''); return;
      }
      const mt = R.mt, L = st.N * st.d, off = mt.thetaPeak - st.theta0, apx = 50.76 / (L * Math.cos(K.rad(st.theta0))), err = Math.abs(apx - mt.hpbw) / mt.hpbw;
      ro.set('pk', f2(mt.thetaPeak, 2) + '°', R.tied ? '多个近等高峰，方向不唯一' : st.dual ? '另一个波束在 ' + f2(-mt.thetaPeak, 1) + '°' : (Math.abs(off) > 0.02 ? '偏离目标 ' + UI.sgn(off, 2) + '°' : '与目标 θ₀ 一致'), null, Math.abs(off) > 0.5 && !st.dual);
      ro.set('hp', (mt.clipped ? f2(mt.hpbw, 1) + '° <small>单侧</small>' : f2(mt.hpbw, 2) + '°'), !R.ideal && st.weight === 'uniform' && Math.abs(st.theta0) < 85 ? '0.886λ/(L·cosθ₀) = ' + f2(apx, 2) + '°（差 ' + f2(err * 100, 1) + '%）' : null, null, err > 0.05);
      const deep = K.hasZeroPair(R);
      ro.set('fn', isFinite(mt.fnbw) && deep ? f2(mt.fnbw, 2) + '°' : '—', !deep ? '未找到两个可辨零点' : null); ro.set('sl', isFinite(mt.sllDb) ? f2(mt.sllDb, 2) + ' <small>dB</small>' : '无', isFinite(mt.sllDb) ? '在 ' + f2(mt.thetaSll, 1) + '°' + (R.glIn.length ? '（栅瓣不计入）' : '') : null);
      ro.set('D', f2(R.D, 2), f2(R.DdBi, 2) + ' dBi · 闭式（D8）' + (Math.abs(st.d - 0.5) < 1e-9 && !st.dual && !R.ideal ? ' · N·η = ' + f2(st.N * R.etaT, 2) : '')); ro.set('eta', f2(R.etaT, 4)); ro.set('frac', f2(R.frac.main * 100, 1) + '<small>%</small>', R.frac.grating > 0.001 ? (R.glIn.length ? '栅瓣占 ' : '栅瓣裙边占 ') + f2(R.frac.grating * 100, 1) + '%' : null, null, R.frac.grating > 0.2);
      ro.set('gl', R.glIn.length ? '<span class="pill gl">GL ' + R.glIn.map((g) => f2(g.theta, 1) + '°').join('、') + '</span>' : (R.skirt.length ? '<span class="pill gl">裙边 ' + f2(R.skirt[0].levelDb, 1) + ' dB</span>' : '<span class="pill ok">无</span>'), studio || st.f_ratio !== 1 ? '当前电间距 ' + f2(st.d * st.f_ratio, 3) + 'λ，按峰值方向须小于 ' + f2(K.dMax(mt.thetaPeak).center, 4) + 'λ' : '间距上限 ' + f2(K.dMax(st.theta0).center, 3) + 'λ（θ₀ = ' + f2(Math.abs(st.theta0), 0) + '°）', R.glIn.length ? 'bad' : '');
      if (R.nonuniform || R.sparse) ro.set('gl', '需复核', '非等距或缺元，请查方向图中的峰');
      if (st.nulls.length) { const dep = st.nulls.map((t) => { const v = K.dB20(K.afAbs(R.w, R.x, Math.sin(K.rad(t))) / mt.peak); return v < -120 ? '< −120' : f2(v, 0); }), ch = R.nullInfo ? R.nullInfo.change : 0; ro.set('nu', dep.join(' / ') + ' <small>dB</small>', '‖Δw‖/‖w‖ = ' + f2(ch, 3) + (ch > 0.3 ? ' —— 零陷在主瓣内，代价很大' : ''), ch > 0.3 ? 'bad' : '', ch > 0.3); }
      if (R.nonuniform || R.sparse || (studio && (Object.keys(st.trims).length || st.weight !== 'uniform' || st.nulls.length))) ro.set('bw', '—', '均匀阵近似不适用');
      else ro.set('bw', st.ttd ? '无斜视限制' : (Math.abs(st.theta0) < 1 ? '—' : '±' + f2(K.instBandwidth(L, st.theta0) * 100, 2) + '<small>%</small>'), st.ttd ? '真时延保持指向，仍须检查栅瓣' : '0.443λ/(L·sinθ₀)');
    }
    function upd(p) {
      if (p) { delete p._my; for (const k in p) { if (k === 'probeTheta') S.setProbe(p[k], 'S5'); else st[k] = p[k]; } }
      st.N = K.clamp(Math.round(st.N), 2, 64); st.d = K.clamp(st.d, 0.1, 1.5); if (st.mode === 'planar') st.theta0 = K.clamp(st.theta0, 0, 90); if (st.failed.length) st.failed = st.failed.filter((i) => i < st.N);
      if (st.weight === 'custom' || st.weight === 'binomial') st.weight = 'uniform';
      C.theta0.set(st.theta0); C.phi0.set(st.phi0); C.axis.set(st.x_axis); C.v3.set(st.view3d); C.mode.set(st.mode); C.N.set(st.N); C.Nx.set(st.Nx); C.d.set(st.d); C.weight.set(st.weight); C.sll.set(st.sll); C.nbar.set(st.nbar); C.elem.set(st.element); C.q.set(st.q); C.P.set(st.P); C.sa.set(st.sigma_a_db); C.sp.set(st.sigma_phi_deg); C.fr.set(st.f_ratio); C.ttd.set(st.ttd);
      if (!p || 'nulls' in p) paintNulls(); if (p && 'weight' in p && (st.weight !== 'uniform')) open.taper = 1; if (p && ('P' in p) && st.P) open.nonideal = 1; if (p && p.nulls && p.nulls.length) open.nulls = 1; if (p && p.mode === 'planar') open.planar = 1; if (p && ('d' in p)) open.array = 1;
      if (studio) {
        const trims = {};
        for (const [key, v] of Object.entries(st.trims)) {
          if (!Number.isInteger(+key) || +key < 0 || +key >= st.N || !v) continue;
          const t = {};
          if (Number.isFinite(v.amp)) t.amp = K.clamp(v.amp, 0, 1.5);
          if (Number.isFinite(v.phase) && v.phase) t.phase = K.clamp(v.phase, -180, 180);
          if (Number.isFinite(v.offset) && v.offset) t.offset = K.clamp(v.offset, -.4, .4);
          if (Object.keys(t).length) trims[key] = t;
        }
        st.trims = trims;
      }
      calc(); layout(); readouts(); if (controls) controls.sync(); const tgt = st.x_axis === 'u' ? 1 : 0; if (Math.abs(tgt - morph) > 0.01 && !UI.reduced()) animMorph(tgt); else morph = tgt; cv1.dirty(); cv2.dirty(); cv3.dirty(); S.emit('sb', api);
    }
    let anim = 0; function animMorph(tgt) { cancelAnimationFrame(anim); const m0 = morph, t0 = performance.now(); (function step(ts) { const t = Math.min(1, (ts - t0) / 450), e = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; morph = m0 + (tgt - m0) * e; cv1.dirty(); if (t < 1) anim = requestAnimationFrame(step); })(t0); }
    UI.drag(cv1.el, { start: (x, y) => (st._b1 && !R.planar && y < st._b1.y + st._b1.h + 16) ? 1 : null, move(hd, x) { const b = st._b1, t = (K.clamp(x, b.x, b.x + b.w) - b.x) / b.w * 2 - 1; let lo = -1, hi = 1; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2, tm = (K.deg(Math.asin(m)) / 90) * (1 - morph) + m * morph; if (tm < t) lo = m; else hi = m; } S.setProbe(K.deg(Math.asin((lo + hi) / 2)), 'S5'); }, hover: () => (R && !R.planar ? 'crosshair' : '') });
    UI.drag(cv2.el, {
      start(x, y) { const c2 = st._c2; if (!c2) return null; const in3 = c2.stack ? y > c2.ph : x > c2.pw; if (in3 && st.view3d) return { t: 'rot', x, y, az: view.az, el: view.el }; if (!in3 && R.planar && st._uv) return { t: 'uv' }; if (!in3 && !R.planar) return { t: 'probe' }; return null; },
      move(hd, x, y) { if (hd.t === 'rot') { view.az = hd.az - (x - hd.x) * 0.012; view.el = K.clamp(hd.el + (y - hd.y) * 0.01, -0.2, 1.4); cv2.dirty(); } else if (hd.t === 'uv') { const g = st._uv; let u = (x - g.cx) / g.sc, v = (g.cy - y) / g.sc; const m = Math.hypot(u, v), mx = Math.sin(K.rad(85)); if (m > mx) { u *= mx / m; v *= mx / m; } upd({ theta0: Math.round(K.deg(Math.asin(Math.min(1, Math.hypot(u, v)))) * 2) / 2, phi0: Math.round((K.deg(Math.atan2(v, u)) + 360) % 360) }); } else { const g = st._pol; S.setProbe(K.clamp(K.deg(Math.atan2(x - g.cx, g.cy - y)), -90, 90), 'S5'); } },
      hover(x, y) { const c2 = st._c2; if (!c2) return ''; const in3 = c2.stack ? y > c2.ph : x > c2.pw; return in3 ? (st.view3d ? 'grab' : '') : 'crosshair'; }
    });
    cv3.el.addEventListener('click', (e) => { if (!open.nonideal || !st._g3 || R.planar) return; const r = cv3.el.getBoundingClientRect(), i = Math.floor((e.clientX - r.left - st._g3.x0) / st._g3.cell); if (i < 0 || i >= st.N) return; if (controls) controls.select(i); const f = st.failed.slice(), k = f.indexOf(i); if (k >= 0) f.splice(k, 1); else f.push(i); upd({ failed: f }); });
    S.on('probe', () => { if (R && !R.planar) { cv1.dirty(); cv2.dirty(); if (controls) controls.updateTrace(); } });
    S.on('my', () => { if (follow) upd(Object.assign({ _my: 1 }, { N: S.my.N, d: S.my.d, weight: S.my.weight, sll: S.my.sll, nbar: S.my.nbar })); });
    const api = {
      set(p) {
        if (studio && 'N' in p && 'd' in p && 'theta0' in p && 'weight' in p) {
          p = { ...clean, P: 0, task: null, nulls: [], ...p }; note('');
        }
        p = Object.assign({}, p); if ('N' in p || 'd' in p) follow = false; if (p.weights && !p.weight) p.weight = p.weights; if (p.P == null && 'P' in p) p.P = 0; upd(p); }, get: () => JSON.parse(JSON.stringify(st)), result: () => R || calc(), canvas: cv1.el,
      focus(k) { hl = k; if (k === 'cone') upd({ view3d: true }); if (k === 'energy_pie') { open.read = 1; upd({ view3d: false }); } UI.flash(root); }, lock(keys) { lock = keys; },
      review: () => audit,
      metrics() { const r = R || calc(); if (r.invalid) return { invalid: r.invalid }; if (r.planar) return { mode: 'planar', peakThetaDeg: r.thetaPeak, hpbwDeg: r.hpbw, maxSllDb: r.sllDb, directivityDbi: r.D ? K.dB10(r.D) : null, hasGratingLobe: r.glIn.length > 0 }; return { peakThetaDeg: r.mt.thetaPeak, hpbwDeg: r.mt.hpbw, fnbwDeg: r.mt.fnbw, maxSllDb: r.mt.sllDb, directivity: r.D, directivityDbi: r.DdBi, taperEfficiency: r.etaT, mainLobeFraction: r.frac.main, gratingFraction: r.frac.grating, gratingApplicable: !r.nonuniform && !r.sparse, gratingLobes: r.glIn.map((g) => ({ thetaDeg: g.theta, levelDb: g.levelDb })) }; }
    };
    upd(null); if (opts.note) note(opts.note);
    return api;
  };
})();

/* ==== sb_d.js ==== */
/* S6 加权实验室 · S7 u-v 空间栅瓣图 */
(function () {
  'use strict';
  const K = window.EM, UI = window.UI, h = UI.h, S = UI.store, f2 = UI.fmt, PI = Math.PI, TAU = 2 * PI;

  /* ================= S6：加权实验室 ================= */
  UI.SB.S6 = function (root, opts) {
    const st = Object.assign({ N: S.my.N, d: 0.5, weight: 'uniform', sll: 30, nbar: 4, symmetric_lock: true, view: 'bars', show_cheb_map: false, custom: null }, opts.state || {}); st.N = K.clamp(st.N, 4, 32);
    const preset = JSON.parse(JSON.stringify(st));
    const fr = UI.frame(root, { id: 'S6', title: '加权实验室', sub: '拖动柱子改变各阵元的幅度；看副瓣、主瓣宽度、效率三者怎样互相牵制', cols: 'cols-2' }), main = h('div', { class: 'sb-main' }), side = h('div', { class: 'sb-side' }); fr.body.appendChild(main); fr.body.appendChild(side);
    const w1 = h('div'), w2 = h('div'); main.appendChild(w1); main.appendChild(w2);
    const cv1 = UI.canvas(w1, { h: (w) => (w < 620 ? 470 : 250), label: '幅度柱状图与方向图' }), cv2 = UI.canvas(w2, { h: 232, label: '帕累托图' });
    let R = null, dragged = false, lock = null, trail = [], front = null, zpsi = null, hl = null;
    const WN = [{ v: 'uniform', label: '均匀' }, { v: 'binomial', label: '二项式' }, { v: 'cosine', label: '余弦' }, { v: 'hann', label: '汉宁' }, { v: 'cheb', label: '道尔夫–切比雪夫' }, { v: 'taylor', label: '泰勒' }, { v: 'custom', label: '自定义（手拖）' }];
    const C = {
      weight: UI.select(WN, st.weight, (v) => upd({ weight: v }), '加权类型'),
      N: UI.slider({ label: '<i>N</i> 阵元数', tok: 'index', min: 4, max: 32, step: 1, value: st.N, on: (v) => upd({ N: v }) }),
      sll: UI.slider({ label: '设计副瓣', tok: 'amp', min: 15, max: 60, step: 1, value: st.sll, fmt: (v) => '−' + v + ' dB', on: (v) => upd({ sll: v }) }),
      nbar: UI.slider({ label: '<i>n̄</i>', tok: 'amp', min: 2, max: 10, step: 1, value: st.nbar, on: (v) => upd({ nbar: v }) }),
      sym: UI.check('对称锁定', st.symmetric_lock, (v) => upd({ symmetric_lock: v })),
      view: UI.seg([{ v: 'bars', label: '幅度柱' }, { v: 'zeros', label: '零点（单位圆）' }], st.view, (v) => upd({ view: v })),
      map: UI.check('看切比雪夫多项式怎样"折"进来', st.show_cheb_map, (v) => upd({ show_cheb_map: v }))
    };
    const gW = UI.group('加权', UI.row(null, C.weight), C.sll, C.nbar, C.N, C.sym); side.appendChild(gW);
    side.appendChild(UI.group('视图', UI.row(null, C.view), C.map));
    const ro = UI.readouts([{ k: 'hp', label: '● 半功率宽度 HPBW' }, { k: 'fn', label: '□ 首零点间宽度' }, { k: 'sl', label: '最高副瓣' }, { k: 'eta', label: '锥削效率 η<sub>t</sub>' }, { k: 'D', label: '方向性系数 D' }, { k: 'gap', label: '离切比雪夫前沿' }]); side.appendChild(ro.el);
    fr.tools.appendChild(UI.btn('用我的阵列', () => upd({ N: K.clamp(S.my.N, 4, 32) }), 'sm ghost')); fr.tools.appendChild(UI.btn(UI.icon('rotate-ccw') + '本节预设', () => { dragged = false; trail = []; upd(JSON.parse(JSON.stringify(preset))); }, 'sm ghost'));
    function amps() { if (st.weight === 'custom') { if (!st.custom || st.custom.length !== st.N) st.custom = Array.from(new Float64Array(st.N).fill(1)); return Float64Array.from(st.custom); } return K.weights(st.weight, st.N, { sll: st.sll, nbar: st.nbar }); }
    function frontier() { const key = st.N + '|' + st.d; if (front && front.key === key) return front; const ch = [], ty = []; for (let s = 14; s <= 60; s += 2) { const r = K.evalLinear({ N: st.N, d: st.d, weight: 'cheb', sll: s }); ch.push([-s, r.mt.hpbw, r.etaT]); const t = K.evalLinear({ N: st.N, d: st.d, weight: 'taylor', sll: s, nbar: 4 }); ty.push([t.mt.sllDb, t.mt.hpbw]); } const u = K.evalLinear({ N: st.N, d: st.d }); front = { key, ch, ty, u: [u.mt.sllDb, u.mt.hpbw] }; return front; }
    function chebAt(sll) { const f = frontier().ch; if (sll >= f[0][0]) return f[0][1]; for (let i = 1; i < f.length; i++) if (sll >= f[i][0]) { const t = (sll - f[i][0]) / (f[i - 1][0] - f[i][0]); return f[i][1] + t * (f[i - 1][1] - f[i][1]); } return f[f.length - 1][1]; }
    function calc() { const a = amps(); R = K.evalLinear({ N: st.N, d: st.d, amp: a }); R.a = a; R.manual = st.weight === 'custom' && dragged; R.uni = K.evalLinear({ N: st.N, d: st.d }); R.neg = Array.from(a).some((v) => v < -1e-6); return R; }
    cv1.draw = function (ctx, w, hh) {
      if (!R) calc(); const c = UI.C(), stack = w < 620, bw = stack ? w : Math.round(w * 0.43), bh = stack ? 220 : hh, N = st.N, a = R.a;
      ctx.strokeStyle = c.rule; ctx.beginPath(); if (!stack) { ctx.moveTo(bw + 0.5, 0); ctx.lineTo(bw + 0.5, hh); } ctx.stroke();
      if (st.view === 'bars') {
        const bx = 34, by = 26, ww = bw - 50, hb = bh - 62, cw = ww / N, mx = Math.max.apply(null, Array.from(a).map(Math.abs)) || 1;
        ctx.strokeStyle = c.rule; ctx.fillStyle = c.ink3; ctx.font = UI.font(10, true); ctx.textAlign = 'right'; ctx.textBaseline = 'middle';[0, 0.5, 1].forEach((v) => { const y = Math.round(by + hb * (1 - v)) + 0.5; ctx.beginPath(); ctx.moveTo(bx, y); ctx.lineTo(bx + ww, y); ctx.stroke(); ctx.fillText(v.toFixed(1), bx - 5, y); });
        for (let n = 0; n < N; n++) { const v = Math.abs(a[n]) / mx, x = bx + n * cw + cw * 0.12, y = by + hb * (1 - v); ctx.fillStyle = UI.a(c.amp, 0.82); ctx.fillRect(x, y, cw * 0.76, hb * v); if (a[n] < 0) UI.hatch(ctx, x, y, cw * 0.76, hb * v, c.panel); ctx.fillStyle = c.amp; ctx.fillRect(x, y - 1.5, cw * 0.76, 3); }
        // 等效均匀阵
        let s = 0, s2 = 0; for (let n = 0; n < N; n++) { s += Math.abs(a[n]) / mx; s2 += a[n] * a[n] / (mx * mx); } const neq = s * s / s2, heq = s2 / s, x0 = bx + (N - neq) / 2 * cw; ctx.save(); ctx.strokeStyle = hl === 'equivalent_uniform' ? c.ink : c.ink2; ctx.lineWidth = hl === 'equivalent_uniform' ? 2 : 1.2; ctx.setLineDash([5, 4]); ctx.strokeRect(x0, by + hb * (1 - heq), neq * cw, hb * heq); ctx.restore();
        UI.label(ctx, '等效均匀阵：' + f2(neq, 1) + ' 个阵元（η = ' + f2(neq / N, 3) + '）', bx, by - 12, { color: c.ink2, mono: false, bg: false });
        ctx.fillStyle = c.ink3; ctx.font = UI.font(11); ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.fillText(lock ? '上下拖动柱子（预设已锁定）' : '幅度 aₙ：上下拖动任意一根柱子', bx, bh - 12);
        st._bars = { bx, by, ww, hb, cw, mx };
      } else {
        const cx = bw / 2, cy = bh / 2 + 6, r = Math.min(bw, bh) / 2 - 34, kd = TAU * st.d; if (!zpsi) zpsi = K.zerosFromWeights(a).map((z) => z.psi);
        ctx.strokeStyle = c.rule2; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.stroke(); ctx.beginPath(); ctx.moveTo(cx - r - 12, cy); ctx.lineTo(cx + r + 12, cy); ctx.moveTo(cx, cy - r - 12); ctx.lineTo(cx, cy + r + 12); ctx.strokeStyle = c.rule; ctx.stroke();
        ctx.strokeStyle = c.beam; ctx.lineWidth = 3; ctx.beginPath(); if (kd >= PI) ctx.arc(cx, cy, r, 0, TAU); else ctx.arc(cx, cy, r, -kd, kd); ctx.stroke();
        const pp = TAU * st.d * Math.sin(K.rad(S.probe)), px = cx + r * Math.cos(pp), py = cy - r * Math.sin(pp);
        zpsi.forEach((p) => { const zx = cx + r * Math.cos(p), zy = cy - r * Math.sin(p); ctx.strokeStyle = UI.a(c.geom, 0.35); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(zx, zy); ctx.stroke(); });
        zpsi.forEach((p) => { const zx = cx + r * Math.cos(p), zy = cy - r * Math.sin(p); ctx.fillStyle = c.panel; ctx.strokeStyle = c.phase; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(zx, zy, 5.5, 0, TAU); ctx.fill(); ctx.stroke(); });
        ctx.fillStyle = c.geom; ctx.beginPath(); ctx.arc(px, py, 4.5, 0, TAU); ctx.fill(); ctx.fillStyle = c.ink; ctx.beginPath(); ctx.arc(cx + r, cy, 3, 0, TAU); ctx.fill();
        UI.label(ctx, 'z = 1：主瓣', cx + r + 6, cy - 10, { color: c.ink2, mono: false, bg: false, px: 10.5 }); UI.label(ctx, 'z = e^{jψ}', px + 8, py - 8, { color: c.geom, bg: false, px: 10.5 });
        UI.label(ctx, (N - 1) + ' 个零点（空心圆，可沿圆周拖动）；金点到各零点的连线长度之积 = |AF|', 10, 14, { color: c.ink3, mono: false, bg: false, px: 11 });
        if (R.neg) UI.label(ctx, '这组零点需要反相（负的）权值', 10, bh - 12, { color: c.grating, mono: false, bg: false });
        st._zc = { cx, cy, r };
      }
      /* 方向图 */
      const floor = -60, b = stack ? { x: 44, y: bh + 18, w: w - 60, h: hh - bh - 56 } : { x: bw + 46, y: 20, w: w - bw - 62, h: hh - 60 }, yt = [0, -10, -20, -30, -40, -50, -60];
      const A = UI.rect(ctx, b, { xmin: -90, xmax: 90, ymin: floor, ymax: 0, xticks: [-90, -60, -30, 0, 30, 60, 90], yticks: yt, xfmt: (t) => t + '°', ylabel: '|AF|（dB）' });
      const curve = (r, col, dash, lw) => { ctx.save(); UI.clipBox(ctx, b); ctx.beginPath(); const g = r.mt.grid, M = g.length; for (let k = 0; k < M; k += 2) { const u = -1 + 2 * k / (M - 1), x = A.X(K.deg(Math.asin(u))), y = A.Y(Math.max(floor, K.dB20(g[k] / r.mt.peak))); k ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.strokeStyle = col; ctx.lineWidth = lw; if (dash) ctx.setLineDash(dash); ctx.lineJoin = 'round'; ctx.stroke(); ctx.restore(); };
      if (st.weight !== 'uniform') curve(R.uni, c.approx, [4, 3], 1.2); curve(R, c.beam, null, 2);
      ctx.save();
      if (!R.mt.clipped) {
        ctx.fillStyle = c.phase;
        R.mt.uHalf.forEach(u => {
          ctx.beginPath(); ctx.arc(A.X(K.deg(Math.asin(u))), A.Y(-10 * Math.log10(2)), 3.3, 0, TAU); ctx.fill();
        });
      }
      if (st.weight !== 'uniform' && K.hasZeroPair(R.uni)) {
        ctx.strokeStyle = c.approx; ctx.lineWidth = 1.7;
        R.uni.mt.uNull.forEach(u => {
          const x = A.X(K.deg(Math.asin(u))), y = A.Y(floor);
          ctx.beginPath(); ctx.moveTo(x - 3, y - 2); ctx.lineTo(x, y - 6);
          ctx.lineTo(x + 3, y - 2); ctx.closePath(); ctx.stroke();
        });
      }
      if (K.hasZeroPair(R)) {
        ctx.strokeStyle = c.geom; ctx.fillStyle = c.panel; ctx.lineWidth = 1.8;
        R.mt.uNull.forEach(u => {
          const x = A.X(K.deg(Math.asin(u))) - 3, y = A.Y(floor) - 3;
          ctx.fillRect(x, y, 6, 6); ctx.strokeRect(x, y, 6, 6);
        });
      }
      ctx.restore();
      if (isFinite(R.mt.sllDb) && R.mt.sllDb > floor) { const y = A.Y(R.mt.sllDb); ctx.strokeStyle = c.ink3; ctx.setLineDash([2, 3]); ctx.beginPath(); ctx.moveTo(b.x, y); ctx.lineTo(b.x + b.w, y); ctx.stroke(); ctx.setLineDash([]); UI.label(ctx, '最高副瓣 ' + f2(R.mt.sllDb, 1) + ' dB', b.x + 6, y - 10, { color: c.ink2 }); }
      if (st.weight !== 'uniform') UI.label(ctx, '--- 均匀加权', b.x + b.w - 6, b.y + 10, { align: 'right', color: c.ink3, mono: false, bg: false });
      const px = A.X(S.probe); UI.probeLine(ctx, px, b.y + b.h, px, b.y, false); st._bw = bw; st._bh = bh; st._pb = b;
    };
    cv2.draw = function (ctx, w, hh) {
      if (!R) calc(); const c = UI.C(); ctx.strokeStyle = c.rule; ctx.beginPath(); ctx.moveTo(0, 0.5); ctx.lineTo(w, 0.5); ctx.stroke();
      if (st.show_cheb_map) {
        const N = st.N, m = N - 1, x0 = K.chebX0(N, st.sll), Rv = Math.pow(10, st.sll / 20), b = { x: 50, y: 26, w: w - 80, h: hh - 66 }, xr = Math.max(1.3, x0 + 0.08), A = UI.rect(ctx, b, { xmin: -1.15, xmax: xr, ymin: -1.8, ymax: 5, xticks: [-1, -0.5, 0, 0.5, 1], yticks: [-1, 0, 1, 3, 5], ylabel: 'T' + m + '(x)：在 |x| ≤ 1 内等幅振荡，出了区间就猛涨' });
        ctx.fillStyle = c.visible; ctx.fillRect(A.X(-1), b.y, A.X(1) - A.X(-1), b.h); ctx.save(); UI.clipBox(ctx, b); ctx.beginPath(); for (let i = 0; i <= b.w; i++) { const x = -1.15 + (xr + 1.15) * i / b.w, y = A.Y(K.clamp(K.chebT(m, x), -3, 7)); i ? ctx.lineTo(b.x + i, y) : ctx.moveTo(b.x + i, y); } ctx.strokeStyle = c.beam; ctx.lineWidth = 2; ctx.stroke(); ctx.restore();
        ctx.strokeStyle = c.amp; ctx.setLineDash([5, 3]); ctx.beginPath(); ctx.moveTo(A.X(x0), b.y); ctx.lineTo(A.X(x0), b.y + b.h); ctx.stroke(); ctx.setLineDash([]);
        UI.label(ctx, 'x₀ = ' + f2(x0, 4) + '：T = R = ' + f2(Rv, 1) + '（主瓣，在图框之上）', A.X(x0) - 6, b.y + 12, { align: 'right', color: c.amp }); UI.label(ctx, '振荡区 → 副瓣（全部等高，= 1）', A.X(0), b.y + b.h - 12, { align: 'center', color: c.beam, mono: false });
        const pp = TAU * st.d * Math.sin(K.rad(S.probe)), xx = x0 * Math.cos(pp / 2); ctx.fillStyle = c.geom; ctx.beginPath(); ctx.arc(A.X(xx), A.Y(K.clamp(K.chebT(m, xx), -1.8, 5)), 4.5, 0, TAU); ctx.fill();
        ctx.fillStyle = c.ink3; ctx.font = UI.font(11); ctx.textAlign = 'left'; ctx.fillText('映射 x = x₀·cos(ψ/2)：金点是探针方向落在多项式上的位置（拖上图的探针）', b.x, hh - 8); return;
      }
      const F = frontier(), uH = F.u[1], b = { x: 50, y: 24, w: w - 80, h: hh - 62 }, ymin = Math.floor(uH * 0.9 * 2) / 2, ymax = Math.ceil(uH * 1.75 * 2) / 2, yt = []; for (let y = Math.ceil(ymin); y <= ymax; y += Math.max(1, Math.round((ymax - ymin) / 5))) yt.push(y);
      const A = UI.rect(ctx, b, { xmin: -62, xmax: -10, ymin, ymax, xticks: [-60, -50, -40, -30, -20, -13.3], yticks: yt, xfmt: (t) => (t === -13.3 ? '−13' : String(t).replace('-', '−')), yfmt: (t) => t + '°', ylabel: 'HPBW（越小越好）', xlabel: '最高副瓣（dB，越左越好）' });
      ctx.save(); UI.clipBox(ctx, b);
      // 不可达区域
      ctx.beginPath(); ctx.moveTo(A.X(-62), A.Y(ymin)); F.ch.slice().reverse().forEach((p) => ctx.lineTo(A.X(p[0]), A.Y(p[1]))); ctx.lineTo(A.X(F.ch[0][0]), A.Y(ymin)); ctx.closePath(); ctx.save(); ctx.clip(); UI.hatch(ctx, b.x, b.y, b.w, b.h, UI.a(c.ink3, 0.28)); ctx.restore();
      ctx.beginPath(); F.ch.forEach((p, i) => { i ? ctx.lineTo(A.X(p[0]), A.Y(p[1])) : ctx.moveTo(A.X(p[0]), A.Y(p[1])); }); ctx.strokeStyle = c.ink; ctx.lineWidth = hl === 'pareto_front' ? 3 : 1.6; ctx.stroke();
      ctx.beginPath(); F.ty.forEach((p, i) => { i ? ctx.lineTo(A.X(p[0]), A.Y(p[1])) : ctx.moveTo(A.X(p[0]), A.Y(p[1])); }); ctx.strokeStyle = c.ink3; ctx.setLineDash([4, 3]); ctx.lineWidth = 1.2; ctx.stroke(); ctx.setLineDash([]);
      trail.forEach((p, i) => { ctx.fillStyle = UI.a(c.beam, 0.15 + 0.4 * i / trail.length); ctx.beginPath(); ctx.arc(A.X(p[0]), A.Y(p[1]), 2.5, 0, TAU); ctx.fill(); });
      ctx.restore();
      ctx.fillStyle = c.ink2; ctx.beginPath(); ctx.arc(A.X(F.u[0]), A.Y(F.u[1]), 3.5, 0, TAU); ctx.fill(); UI.label(ctx, '均匀', A.X(F.u[0]) - 7, A.Y(F.u[1]) + 12, { align: 'right', color: c.ink2, mono: false, bg: false });
      const sx = K.clamp(isFinite(R.mt.sllDb) ? R.mt.sllDb : -62, -62, -10), sy = K.clamp(R.mt.hpbw, ymin, ymax); ctx.fillStyle = c.beam; ctx.strokeStyle = c.panel; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(A.X(sx), A.Y(sy), 6.5, 0, TAU); ctx.fill(); ctx.stroke(); UI.label(ctx, '你的设计', A.X(sx) + 10, A.Y(sy) - 10, { color: c.beam, mono: false });
      UI.label(ctx, '— 切比雪夫前沿（给定副瓣下最窄的主瓣）', b.x + b.w - 6, b.y + 10, { align: 'right', color: c.ink, mono: false, bg: false }); UI.label(ctx, '--- 泰勒 n̄ = 4', b.x + b.w - 6, b.y + 26, { align: 'right', color: c.ink3, mono: false, bg: false }); UI.label(ctx, '斜纹：任何 ' + st.N + ' 元阵都到不了', b.x + 8, b.y + b.h - 12, { color: c.ink3, mono: false, bg: false });
    };
    function readouts() {
      const g = isFinite(R.mt.sllDb) ? R.mt.hpbw - chebAt(R.mt.sllDb) : null, u = R.uni;
      ro.set('fn', K.hasZeroPair(R) ? f2(R.mt.fnbw, 2) + '°' : '—', K.hasZeroPair(R)
        ? (st.weight !== 'uniform' && K.hasZeroPair(u) ? '△ 等幅 ' + f2(u.mt.fnbw, 2) + '°，□ 当前。图底符号只标角度' : '零点低于图底，方框只标角度')
        : '没有找到两个零点');
      ro.set('hp', R.mt.clipped ? '超出可见区' : f2(R.mt.hpbw, 2) + '°', R.mt.clipped ? null : '均匀加权 ' + f2(u.mt.hpbw, 2) + '°（×' + f2(R.mt.hpbw / u.mt.hpbw, 2) + '）'); ro.set('sl', isFinite(R.mt.sllDb) ? f2(R.mt.sllDb, 2) + ' <small>dB</small>' : '无副瓣'); ro.set('eta', f2(R.etaT, 4)); ro.set('D', f2(R.D, 2), f2(R.DdBi, 2) + ' dBi');
      ro.set('gap', g == null ? '—' : (g < 0.02 ? '<span class="pill ok">在前沿上</span>' : '+' + f2(g, 2) + '°'), g != null && g >= 0.02 ? '同样的副瓣，主瓣本可以再窄这么多' : null);
    }
    function upd(p) {
      p = p || {}; if (p.reset_custom) { st.custom = Array.from(new Float64Array(p.N || st.N).fill(1)); dragged = false; trail = []; delete p.reset_custom; }
      if (p.weights && !p.weight) p.weight = p.weights; if (lock && p.weight && p.weight !== 'custom') delete p.weight;
      if ('N' in p && p.N !== st.N) { st.custom = null; zpsi = null; } if (p.custom_weights) { st.custom = Array.from(p.custom_weights); p.weight = 'custom'; }
      const wasCustom = st.weight === 'custom'; for (const k in p) st[k] = p[k]; st.N = K.clamp(Math.round(st.N), 4, 32);
      if (p.weight || 'sll' in p || 'nbar' in p || 'N' in p) { if (st.weight !== 'custom' || !wasCustom) zpsi = null; if (st.weight === 'custom' && !wasCustom && !p.custom_weights && !st.custom) st.custom = null; }
      C.weight.set(st.weight); C.N.set(st.N); C.sll.set(st.sll); C.nbar.set(st.nbar); C.sym.set(st.symmetric_lock); C.view.set(st.view); C.map.set(st.show_cheb_map);
      C.sll.el.style.display = (st.weight === 'cheb' || st.weight === 'taylor' || st.show_cheb_map) ? '' : 'none'; C.nbar.el.style.display = st.weight === 'taylor' ? '' : 'none'; C.weight.el.disabled = !!lock;
      calc(); readouts(); cv1.dirty(); cv2.dirty(); S.emit('sb', api);
    }
    function toCustom() { if (st.weight !== 'custom') { const a = amps(), mx = Math.max.apply(null, Array.from(a)); st.custom = Array.from(a).map((v) => v / mx); st.weight = 'custom'; C.weight.set('custom'); } }
    UI.drag(cv1.el, {
      start(x, y) {
        if (x > st._bw || y > st._bh) { return st._pb && x > st._pb.x ? { t: 'probe' } : null; }
        if (st.view === 'bars') { const g = st._bars; if (!g || x < g.bx || x > g.bx + g.ww) return null; toCustom(); return { t: 'bar' }; }
        const g = st._zc; if (!g || !zpsi) return null; let best = -1, bd = 18; zpsi.forEach((p, i) => { const dd = Math.hypot(x - (g.cx + g.r * Math.cos(p)), y - (g.cy - g.r * Math.sin(p))); if (dd < bd) { bd = dd; best = i; } }); if (best < 0) return null; if (Math.abs(Math.abs(zpsi[best]) - PI) < 0.02 && (st.N - 1) % 2 === 1) { const cnt = zpsi.filter((p) => Math.abs(Math.abs(p) - PI) < 0.02).length; if (cnt % 2 === 1) return null; }
        let mate = -1, md = 1e9; zpsi.forEach((p, i) => { if (i === best) return; const dd = Math.abs(Math.atan2(Math.sin(p + zpsi[best]), Math.cos(p + zpsi[best]))); if (dd < md) { md = dd; mate = i; } }); toCustom(); return { t: 'zero', i: best, mate };
      },
      move(hd, x, y) {
        if (hd.t === 'probe') { const b = st._pb; S.setProbe(K.clamp((x - b.x) / b.w * 180 - 90, -90, 90), 'S6'); return; }
        if (hd.t === 'bar') { const g = st._bars, n = K.clamp(Math.floor((x - g.bx) / g.cw), 0, st.N - 1), v = K.clamp(1 - (y - g.by) / g.hb, 0.02, 1); st.custom[n] = Math.round(v * 100) / 100; if (st.symmetric_lock) st.custom[st.N - 1 - n] = st.custom[n]; dragged = true; zpsi = null; }
        else { const g = st._zc; let p = Math.atan2(g.cy - y, x - g.cx); if (Math.abs(p) < 0.12) p = 0.12 * Math.sign(p || 1); zpsi[hd.i] = p; if (hd.mate >= 0) zpsi[hd.mate] = -p; const wv = K.weightsFromZeros(zpsi); st.custom = Array.from(wv.re); const sg = st.custom[Math.floor(st.N / 2)] < 0 ? -1 : 1; st.custom = st.custom.map((v) => Math.round(v * sg * 1000) / 1000); dragged = true; }
        calc(); readouts(); cv1.dirty(); cv2.dirty(); S.emit('sb', api);
      },
      end() { if (R && isFinite(R.mt.sllDb) && st.weight === 'custom') { trail.push([R.mt.sllDb, R.mt.hpbw]); if (trail.length > 30) trail.shift(); cv2.dirty(); } },
      hover(x, y) { if (x > st._bw || y > st._bh) return 'crosshair'; return st.view === 'bars' ? 'ns-resize' : 'grab'; }
    });
    S.on('probe', () => { cv1.dirty(); if (st.show_cheb_map) cv2.dirty(); });
    const api = {
      set(p) { upd(Object.assign({}, p)); }, get: () => JSON.parse(JSON.stringify(st)), result: () => R || calc(), canvas: cv1.el,
      lock(keys) { lock = keys; C.weight.el.disabled = !!keys; cv1.dirty(); },
      focus(k) { hl = k; if (k === 'cheb_polynomial') upd({ show_cheb_map: true }); else if (k && k.indexOf('zero') === 0) upd({ view: 'zeros' }); else cv1.dirty(); cv2.dirty(); UI.flash(root); setTimeout(() => { hl = null; cv1.dirty(); cv2.dirty(); }, 2400); },
      metrics() { const r = R || calc(); return { hpbwDeg: r.mt.hpbw, maxSllDb: r.mt.sllDb, taperEfficiency: r.etaT, directivity: r.D, gapToChebDeg: isFinite(r.mt.sllDb) ? r.mt.hpbw - chebAt(r.mt.sllDb) : null, weights: Array.from(r.a).map((v) => +v.toFixed(3)) }; }
    };
    upd({}); return api;
  };

  /* ================= S7：u-v 空间栅瓣图 ================= */
  UI.SB.S7 = function (root, opts) {
    const st = Object.assign({ lattice: 'rect', s: 0.5, theta_max: 60, theta0: 0, phi0: 0, Nx: 16, Ny: 16, show_heatmap: false }, opts.state || {}), preset = Object.assign({}, st);
    const fr = UI.frame(root, { id: 'S7', title: 'u-v 空间栅瓣图', sub: '单位圆是可见区；圆外排队的红点是主瓣的副本', cols: 'cols-2' }), main = h('div', { class: 'sb-main' }), side = h('div', { class: 'sb-side' }); fr.body.appendChild(main); fr.body.appendChild(side);
    const cv = UI.canvas(main, { h: (w) => Math.min(w * 0.66, 500), label: 'u-v 平面' }); let hl = null, hov = null;
    const C = {
      lat: UI.seg([{ v: 'rect', label: '正方栅格' }, { v: 'tri', label: '等边三角栅格' }], st.lattice, (v) => upd({ lattice: v })),
      s: UI.slider({ label: '近邻间距 <i>s</i>/λ', tok: 'geom', min: 0.3, max: 1.2, step: 0.002, value: st.s, fmt: (v) => v.toFixed(3), on: (v) => upd({ s: v }) }),
      tm: UI.slider({ label: '最大扫描角 <i>θ</i><sub>max</sub>', tok: 'geom', min: 0, max: 90, step: 1, value: st.theta_max, fmt: (v) => v + '°', on: (v) => upd({ theta_max: v }) }),
      heat: UI.check('叠加阵因子热图（' + st.Nx + '×' + st.Ny + '，正方栅格）', st.show_heatmap, (v) => upd({ show_heatmap: v }))
    };
    side.appendChild(UI.group('栅格', UI.row(null, C.lat), C.s, C.tm, C.heat));
    const lat = h('div'); side.appendChild(UI.group('阵面上的排法', lat)); const lcv = UI.canvas(lat, { h: 108, label: '栅格示意' });
    const ro = UI.readouts([{ k: 'ok', label: '扫描锥内有无栅瓣' }, { k: 'dm', label: '临界间距（须严格小于）' }, { k: 'den', label: '每平方波长的阵元数' }, { k: 'save', label: '三角栅格比正方栅格省' }, { k: 'dir', label: '主波束方向' }]); side.appendChild(ro.el);
    fr.tools.appendChild(UI.btn(UI.icon('rotate-ccw') + '本节预设', () => upd(Object.assign({}, preset)), 'sm ghost'));
    const dxy = () => st.lattice === 'tri' ? [st.s / 2, st.s * Math.sqrt(3) / 2] : [st.s, st.s], uv0 = () => { const t = Math.sin(K.rad(st.theta0)); return [t * Math.cos(K.rad(st.phi0)), t * Math.sin(K.rad(st.phi0))]; };
    cv.draw = function (ctx, w, hh) {
      const c = UI.C(), RNG = 2.6, sc = Math.min(w, hh * 1.5) / 2 / RNG * 0.97, cx = w / 2, cy = hh / 2, X = (u) => cx + u * sc, Y = (v) => cy - v * sc, d = dxy(), o = uv0(), sm = Math.sin(K.rad(st.theta_max));
      if (st.show_heatmap && st.lattice === 'rect') { const n = 150, img = ctx.createImageData(n, Math.round(n * hh / w)), nh = img.height, bg = UI.rgb(c.panel), bm = UI.rgb(c.beam), gy = UI.rgb(c.ink3), ur = w / 2 / sc, vr = hh / 2 / sc; for (let j = 0; j < nh; j++) for (let i = 0; i < n; i++) { const u = (i + 0.5) / n * 2 * ur - ur, v = vr - (j + 0.5) / nh * 2 * vr, f = K.afUniform(st.Nx, TAU * d[0] * (u - o[0])) * K.afUniform(st.Ny, TAU * d[1] * (v - o[1])), t = K.clamp(1 + K.dB20(f + 1e-9) / 40, 0, 1), ins = u * u + v * v <= 1, col = ins ? bm : gy, al = ins ? t * 0.9 : t * 0.5, k = (j * n + i) * 4; img.data[k] = bg[0] + (col[0] - bg[0]) * al; img.data[k + 1] = bg[1] + (col[1] - bg[1]) * al; img.data[k + 2] = bg[2] + (col[2] - bg[2]) * al; img.data[k + 3] = 255; } const tmp = document.createElement('canvas'); tmp.width = n; tmp.height = nh; tmp.getContext('2d').putImageData(img, 0, 0); ctx.drawImage(tmp, 0, 0, w, hh); }
      ctx.strokeStyle = c.rule; ctx.lineWidth = 1; ctx.fillStyle = c.ink3; ctx.font = UI.font(10, true); ctx.textAlign = 'center'; ctx.textBaseline = 'top';
      for (let t = -3; t <= 3; t++) { if (Math.abs(t) * sc > w / 2) continue; ctx.beginPath(); ctx.moveTo(Math.round(X(t)) + 0.5, 0); ctx.lineTo(Math.round(X(t)) + 0.5, hh); ctx.stroke(); if (t) ctx.fillText(String(t).replace('-', '−'), X(t), cy + 4); }
      for (let t = -2; t <= 2; t++) { if (Math.abs(t) * sc > hh / 2) continue; ctx.beginPath(); ctx.moveTo(0, Math.round(Y(t)) + 0.5); ctx.lineTo(w, Math.round(Y(t)) + 0.5); ctx.stroke(); }
      if (!st.show_heatmap) { ctx.fillStyle = c.visible; ctx.beginPath(); ctx.arc(cx, cy, sc, 0, TAU); ctx.fill(); }
      ctx.strokeStyle = c.ink; ctx.lineWidth = hl === 'unit_circle' ? 3 : 1.6; ctx.beginPath(); ctx.arc(cx, cy, sc, 0, TAU); ctx.stroke();
      ctx.strokeStyle = c.geom; ctx.setLineDash([5, 4]); ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(cx, cy, sc * sm, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
      // 副本的"活动范围"与当前位置
      const base = K.gratingPoints(st.lattice, d[0], d[1], 0, 0, RNG + 1); let enter = false;
      base.forEach((g) => { const dist = Math.hypot(g.u, g.v), hit = dist - sm <= 1 + 1e-12; if (hit) enter = true; ctx.beginPath(); ctx.arc(X(g.u), Y(g.v), sc * sm, 0, TAU); ctx.fillStyle = UI.a(c.grating, hit ? 0.09 : 0.03); ctx.fill(); ctx.strokeStyle = UI.a(c.grating, hit ? 0.7 : 0.22); ctx.lineWidth = hit ? 1.5 : 1; ctx.stroke(); });
      base.forEach((g) => { const u = g.u + o[0], v = g.v + o[1], ins = u * u + v * v <= 1; ctx.beginPath(); ctx.arc(X(u), Y(v), hl === 'gl_lattice' ? 7 : 5, 0, TAU); ctx.strokeStyle = c.grating; ctx.lineWidth = 2; ctx.fillStyle = ins ? c.grating : c.panel; ctx.fill(); ctx.stroke(); if (ins) UI.label(ctx, 'GL', X(u), Y(v) - 13, { align: 'center', color: c.grating, bold: true }); });
      ctx.fillStyle = c.panel; ctx.strokeStyle = c.geom; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(X(o[0]), Y(o[1]), hl === 'beam_point' ? 9 : 7, 0, TAU); ctx.fill(); ctx.stroke(); ctx.fillStyle = c.geom; ctx.beginPath(); ctx.arc(X(o[0]), Y(o[1]), 2.5, 0, TAU); ctx.fill();
      UI.label(ctx, '可见区（u² + v² ≤ 1）', cx, Y(1) - 11, { align: 'center', color: c.ink, mono: false }); UI.label(ctx, '扫描锥 θmax', X(sm * 0.71) + 6, Y(-sm * 0.71) + 8, { color: c.geom, mono: false, bg: false, px: 10.5 });
      ctx.fillStyle = c.ink2; ctx.font = UI.font(11); ctx.textAlign = 'right'; ctx.textBaseline = 'bottom'; ctx.fillText('u = sinθ·cosφ →', w - 8, cy - 4); ctx.save(); ctx.translate(cx + 14, 10); ctx.textAlign = 'left'; ctx.textBaseline = 'top'; ctx.fillText('↑ v = sinθ·sinφ', 0, 0); ctx.restore();
      if (hov) { const r2 = hov[0] * hov[0] + hov[1] * hov[1]; UI.label(ctx, r2 <= 1 ? 'θ = ' + f2(K.deg(Math.asin(Math.sqrt(r2))), 1) + '°，φ = ' + f2((K.deg(Math.atan2(hov[1], hov[0])) + 360) % 360, 0) + '°' : '圆外：没有任何真实方向与之对应', 10, hh - 12, { color: r2 <= 1 ? c.ink : c.ink3, mono: r2 <= 1 }); }
      st._g = { cx, cy, sc }; st._enter = enter;
      const lim = st.lattice === 'tri' ? 2 / (Math.sqrt(3) * (1 + sm)) : 1 / (1 + sm), den = st.lattice === 'tri' ? 2 / (Math.sqrt(3) * st.s * st.s) : 1 / (st.s * st.s), cur = base.some((g) => { const u = g.u + o[0], v = g.v + o[1]; return u * u + v * v <= 1; });
      ro.set('ok', enter ? '<span class="pill gl">会进来</span>' : '<span class="pill ok">不会</span>', cur ? '此刻就有一个副本在圆内' : (enter ? '扫到锥的边缘时，副本会碰到单位圆' : '所有红圈都碰不到单位圆'), enter ? 'bad' : 'good'); ro.set('dm', '≈ ' + f2(lim, 6) + ' <small>λ</small>', '当前 ' + f2(st.s, 3) + ' λ，余量 ' + UI.sgn(lim - st.s, 6)); ro.set('den', f2(den, 2), '在各自的间距上限处：正方 ' + f2(Math.pow(1 + sm, 2), 2) + '，三角 ' + f2(Math.sqrt(3) / 2 * Math.pow(1 + sm, 2), 2));
      ro.set('save', '13.4<small>%</small>', '阵元数之比 √3/2 = 0.866，与 θmax 无关'); ro.set('dir', 'θ₀ ' + f2(st.theta0, 1) + '°　φ₀ ' + f2(st.phi0, 0) + '°',
        st.lattice === 'rect' && Math.abs(o[1]) < 1e-10 ? 'u₀ = ' + f2(o[0], 3) + '，左侧副本 u = ' + f2(o[0] - 1 / st.s, 3) : 'u₀ = ' + f2(o[0], 3) + '，v₀ = ' + f2(o[1], 3));
    };
    lcv.draw = function (ctx, w, hh) { const c = UI.C(), d = dxy(), sc = 22; ctx.save(); ctx.beginPath(); ctx.rect(0, 0, w, hh); ctx.clip(); for (let m = -12; m <= 12; m++) for (let n = -6; n <= 6; n++) { if (st.lattice === 'tri' && ((m + n) & 1)) continue; const x = w / 2 + m * d[0] * sc * 2, y = hh / 2 + n * d[1] * sc * 2; if (x < -6 || x > w + 6 || y < -6 || y > hh + 6) continue; ctx.fillStyle = c.amp; ctx.fillRect(x - 3.5, y - 3.5, 7, 7); } ctx.restore(); const x0 = w / 2, x1 = st.lattice === 'tri' ? w / 2 + 2 * d[0] * sc * 2 : w / 2 + d[0] * sc * 2; ctx.strokeStyle = c.geom; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x0, hh / 2 - 9); ctx.lineTo(x1, hh / 2 - 9); ctx.stroke(); UI.label(ctx, 's', (x0 + x1) / 2, hh / 2 - 18, { align: 'center', color: c.geom, mono: false, px: 12 }); };
    function upd(p) { p = Object.assign({}, p); if ('dx' in p) { const lt = p.lattice || st.lattice; p.s = lt === 'tri' ? 2 * p.dx : p.dx; delete p.dx; delete p.dy; } for (const k in p) st[k] = p[k]; st.theta0 = K.clamp(st.theta0, 0, 89); C.lat.set(st.lattice); C.s.set(st.s); C.tm.set(st.theta_max); C.heat.set(st.show_heatmap); cv.dirty(); lcv.dirty(); S.emit('sb', api); }
    UI.drag(cv.el, { start(x, y) { const g = st._g, o = uv0(); return Math.hypot(x - (g.cx + o[0] * g.sc), y - (g.cy - o[1] * g.sc)) < 30 ? 1 : null; }, move(hd, x, y) { const g = st._g; let u = (x - g.cx) / g.sc, v = (g.cy - y) / g.sc; const m = Math.hypot(u, v), mx = Math.sin(K.rad(89)); if (m > mx) { u *= mx / m; v *= mx / m; } upd({ theta0: K.deg(Math.asin(Math.min(1, Math.hypot(u, v)))), phi0: (K.deg(Math.atan2(v, u)) + 360) % 360 }); }, hover(x, y) { const g = st._g; if (!g) return ''; hov = [(x - g.cx) / g.sc, (g.cy - y) / g.sc]; cv.dirty(); const o = uv0(); return Math.hypot(x - (g.cx + o[0] * g.sc), y - (g.cy - o[1] * g.sc)) < 30 ? 'grab' : 'crosshair'; }, leave() { hov = null; cv.dirty(); } });
    const api = { set: upd, get: () => Object.assign({}, st), canvas: cv.el, focus(k) { hl = k; cv.dirty(); UI.flash(root); setTimeout(() => { hl = null; cv.dirty(); }, 2400); }, metrics() { const sm = Math.sin(K.rad(st.theta_max)); return { hasGratingLobe: !!st._enter, dMax: st.lattice === 'tri' ? 2 / (Math.sqrt(3) * (1 + sm)) : 1 / (1 + sm), savingVsSquare: 0.134 }; } };
    upd({}); return api;
  };
})();

/* ==== sb_e.js ==== */
/* S8 非理想效应实验台 · S9 近场 / 远场误差计 · S10 同构翻译器 */
(function () {
  'use strict';
  const K = window.EM, UI = window.UI, h = UI.h, S = UI.store, f2 = UI.fmt, PI = Math.PI, TAU = 2 * PI, D = window.CH5;
  function thetaCurve(ctx, A, b, grid, pk, floor, col, lw, dash) { ctx.save(); UI.clipBox(ctx, b); ctx.beginPath(); const M = grid.length; for (let k = 0; k < M; k++) { const u = -1 + 2 * k / (M - 1), x = A.X(K.deg(Math.asin(u))), y = A.Y(Math.max(floor, K.dB20(grid[k] / pk))); k ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.lineJoin = 'round'; if (dash) ctx.setLineDash(dash); ctx.stroke(); ctx.restore(); }

  /* ================= S8 ================= */
  UI.SB.S8 = function (root, opts) {
    const TABS = [['quant', '① 移相器量化'], ['errors', '② 随机误差与失效'], ['squint', '③ 斜视与真时延'], ['coupling', '④ 互耦与扫描盲点'], ['scanloss', '⑤ 扫描损失']];
    const DEF = { quant: { N: 64, weight: 'taylor', sll: 40, nbar: 6, theta0: 10 }, errors: { N: 64, weight: 'taylor', sll: 40, nbar: 6, theta0: 10 }, squint: { N: 32, weight: 'uniform', theta0: 45 }, scanloss: { N: 16, weight: 'uniform', theta0: 60 }, coupling: {} };
    const st = Object.assign({ tab: 'quant', N: 64, d: 0.5, weight: 'taylor', sll: 40, nbar: 6, theta0: 10, P: 4, dither: false, seed: 1, sigma_a_db: 0.5, sigma_phi_deg: 5, fail_pct: 0, trials: 100, f_ratio: 1, ttd: false, q: 1.2 }, opts.state || {});
    const fr = UI.frame(root, { id: 'S8', title: '非理想效应实验台', sub: '给理想阵列的每一项假设标价' }); const tabs = h('div', { class: 'tabs', role: 'tablist' }); root.insertBefore(tabs, fr.body); fr.body.className = 'sb-body cols-2';
    const main = h('div', { class: 'sb-main' }), side = h('div', { class: 'sb-side' }); fr.body.appendChild(main); fr.body.appendChild(side);
    const cv = UI.canvas(main, { h: 340, label: '方向图对比' }), cap = h('div', { class: 'figcap' }); main.appendChild(cap);
    const tb = {}; TABS.forEach((t) => { const b = h('button', { type: 'button', role: 'tab', text: t[1], onclick: () => upd(Object.assign({ tab: t[0] }, DEF[t[0]])) }); tb[t[0]] = b; tabs.appendChild(b); });
    const C = {
      N: UI.slider({ label: '<i>N</i> 阵元数', tok: 'index', min: 8, max: 256, step: 1, value: st.N, on: (v) => upd({ N: v }) }),
      theta0: UI.slider({ label: '<i>θ</i>₀ 扫描角', tok: 'geom', min: 0, max: 75, step: 0.05, value: st.theta0, fmt: (v) => v.toFixed(2) + '°', on: (v) => upd({ theta0: v }) }),
      P: UI.slider({ label: '移相器位数 <i>P</i>', tok: 'phase', min: 1, max: 8, step: 1, value: st.P, fmt: (v) => v + ' 位（' + Math.pow(2, v) + ' 档）', on: (v) => upd({ P: v }) }),
      dither: UI.check('相位随机化（每个通道加一个已知的随机偏置，量化后再扣除）', st.dither, (v) => upd({ dither: v })),
      sa: UI.slider({ label: '幅度误差 σ', tok: 'amp', min: 0, max: 2, step: 0.05, value: st.sigma_a_db, fmt: (v) => v.toFixed(2) + ' dB', on: (v) => upd({ sigma_a_db: v }) }),
      sp: UI.slider({ label: '相位误差 σ', tok: 'phase', min: 0, max: 20, step: 0.5, value: st.sigma_phi_deg, fmt: (v) => v.toFixed(1) + '°', on: (v) => upd({ sigma_phi_deg: v }) }),
      fail: UI.slider({ label: '失效比例', tok: 'grating', min: 0, max: 20, step: 1, value: st.fail_pct, fmt: (v) => v + '%', on: (v) => upd({ fail_pct: v }) }),
      trials: UI.slider({ label: '试验次数', min: 20, max: 400, step: 20, value: st.trials, on: (v) => upd({ trials: v }) }),
      fr: UI.slider({ label: '<i>f</i>/<i>f</i>₀ 频率比', tok: 'geom', min: 0.8, max: 1.2, step: 0.005, value: st.f_ratio, fmt: (v) => v.toFixed(3), on: (v) => upd({ f_ratio: v }) }),
      ttd: UI.seg([{ v: false, label: '移相器' }, { v: true, label: '真时延' }], st.ttd, (v) => upd({ ttd: v })),
      q: UI.slider({ label: '单元指数 <i>q</i>', tok: 'efield', min: 0.5, max: 2, step: 0.1, value: st.q, fmt: (v) => v.toFixed(1), on: (v) => upd({ q: v }) })
    };
    const G = { quant: UI.group('量化', C.P, C.dither.el, UI.row(null, UI.btn('找"魔术角" 14.48°', () => upd({ theta0: K.deg(Math.asin(.25)) })), UI.btn('换一组随机偏置', () => upd({ seed: st.seed + 1 })))), errors: UI.group('误差', C.sa, C.sp, C.fail, C.trials, UI.row(null, UI.btn('换一组', () => upd({ seed: st.seed + 1 })), UI.btn('阵元数 ×4', () => upd({ N: Math.min(256, st.N * 4) })))), squint: UI.group('频率', C.fr, UI.row('导向方式', C.ttd)), scanloss: UI.group('单元', C.q) };
    const common = UI.group('阵列', C.N, C.theta0); side.appendChild(common); for (const k in G) side.appendChild(G[k]);
    const ro = UI.readouts([{ k: 'a', label: '' }, { k: 'b', label: '' }, { k: 'c', label: '' }, { k: 'd', label: '' }]), lab = (k, t) => { ro.el.children[['a', 'b', 'c', 'd'].indexOf(k)].firstChild.innerHTML = t; }; side.appendChild(ro.el);
    const concept = h('div', { style: 'padding:16px;display:none;font-size:14px;line-height:24px;color:var(--c-ink2)' }); main.appendChild(concept);
    concept.innerHTML = '<p style="margin:0 0 8px;font-family:var(--f-body);font-size:16px;color:var(--c-ink)">阵元并不孤立。一个阵元被激励时，邻居身上会感应出电流；它们的再辐射，改变了这个阵元"在阵列里"的方向图，也改变了它看到的阻抗。</p><ol style="margin:0;padding-left:20px"><li><b style="color:var(--c-ink)">乘积定理要修正</b>：把 f<sub>e</sub> 换成嵌入单元方向图（5.2 的抽屉）。</li><li><b style="color:var(--c-ink)">有源反射系数随扫描角变化</b>：扫到某些角度，阵元几乎把功率全部反射回去——扫描盲点，增益塌陷。</li></ol><p style="margin:8px 0 0;font-family:var(--f-mono);font-size:12px;color:var(--c-ink3)">本章只到这里；互耦的计算见 ▶ 8.1</p>';
    let R = null, mc = null, job = 0;
    const amps = (N) => K.weights(st.weight, N, { sll: st.sll, nbar: st.nbar });
    function runMC() {
      const N = st.N, x = K.pos(N, st.d), a = amps(N), u0 = Math.sin(K.rad(st.theta0)), w0 = K.steer(a, x, u0), M = 801, T = st.trials, my = ++job, rng = K.mulberry32(st.seed * 7919 + 13), all = [], sum = new Float64Array(M), g0 = K.afGrid(w0, x, -1, 1, M), pk0 = Math.max.apply(null, g0), sa = st.sigma_a_db * Math.LN10 / 20, sp = K.rad(st.sigma_phi_deg), pf = st.fail_pct / 100; mc = { done: 0, T, M, g0, pk0, first: null, mean: null, lo: null, hi: null, maxs: [] };
      (function chunk() { if (my !== job) return; const n = Math.min(T - mc.done, N > 128 ? 10 : 25); for (let t = 0; t < n; t++) { const g = K.afGrid(K.randomErrors(w0, sa, sp, pf, rng), x, -1, 1, M); if (!mc.first) mc.first = g; all.push(g); let mx = 0; for (let k = 0; k < M; k++) { sum[k] += g[k] * g[k]; const u = -1 + 2 * k / (M - 1); if (Math.abs(u - u0) > R.nullHalf && g[k] > mx) mx = g[k]; } mc.maxs.push(K.dB20(mx / pk0)); } mc.done += n;
        mc.mean = Float64Array.from(sum, (v) => Math.sqrt(v / mc.done)); if (mc.done >= T || mc.done % 50 === 0) { const lo = new Float64Array(M), hi = new Float64Array(M), col = new Float64Array(all.length); for (let k = 0; k < M; k++) { for (let t = 0; t < all.length; t++) col[t] = all[t][k]; const s = Array.from(col).sort((p, q) => p - q); lo[k] = s[Math.floor(0.1 * (s.length - 1))]; hi[k] = s[Math.floor(0.9 * (s.length - 1))]; } mc.lo = lo; mc.hi = hi; }
        paintRO(); cv.dirty(); if (mc.done < T) requestAnimationFrame(chunk); })();
    }
    function calc() {
      const N = st.N, a = amps(N), base = { N, d: st.d, theta0: st.theta0, amp: a };
      if (st.tab === 'quant') { R = { r0: K.evalLinear(base), r: K.evalLinear(Object.assign({ P: st.P, dither: st.dither, seed: st.seed }, base)) }; const al = K.steerPhase0(N, st.d, Math.sin(K.rad(st.theta0))), q = K.quantize(al, st.P, { dither: st.dither, seed: st.seed }); R.err = Float64Array.from(al, (v, i) => q[i] - v); let s2 = 0; R.err.forEach((e) => { s2 += e * e; }); R.rms = K.deg(Math.sqrt(s2 / N)); }
      else if (st.tab === 'errors') { const r0 = K.evalLinear(base); R = { r0, nullHalf: Math.max(r0.mt.uNull[1] - r0.mt.uPeak, r0.mt.uPeak - r0.mt.uNull[0]) * 1.02 }; runMC(); }
      else if (st.tab === 'squint') { R = { r0: K.evalLinear(base), r: K.evalLinear(Object.assign({ fRatio: st.f_ratio, ttd: st.ttd }, base)) }; }
      else if (st.tab === 'scanloss') { R = { lobes: [0, 30, 45, 60, 70].map((t) => ({ t, r: K.evalLinear({ N: 16, d: 0.5, theta0: t }) })) }; }
      else R = {};
    }
    cv.draw = function (ctx, w, hh) {
      if (!R) calc(); const c = UI.C(), tab = st.tab; if (tab === 'coupling') { // 示意曲线
        const b = { x: 50, y: 30, w: w - 80, h: hh - 80 }, A = UI.rect(ctx, b, { xmin: 0, xmax: 80, ymin: 0, ymax: 1, xticks: [0, 20, 40, 60, 80], yticks: [0, 0.5, 1], xfmt: (t) => t + '°', ylabel: '有源反射系数 |Γ|（示意，非计算结果）', xlabel: '扫描角 θ₀' }); ctx.beginPath(); for (let t = 0; t <= 80; t += 0.5) { const g = Math.min(1, 0.12 + 0.3 * (1 - Math.cos(K.rad(t))) + 0.62 / (1 + Math.pow((t - 61) / 2.2, 2))); t ? ctx.lineTo(A.X(t), A.Y(g)) : ctx.moveTo(A.X(t), A.Y(g)); } ctx.strokeStyle = c.hfield; ctx.lineWidth = 2; ctx.stroke(); UI.label(ctx, '扫描盲点：几乎全反射', A.X(61), A.Y(0.9) - 14, { align: 'center', color: c.grating, mono: false }); UI.hatch(ctx, b.x + b.w - 120, b.y + 8, 112, 20, UI.a(c.ink3, 0.3)); UI.label(ctx, '示意图', b.x + b.w - 64, b.y + 18, { align: 'center', color: c.ink2, mono: false, bg: true }); return; }
      const floor = tab === 'scanloss' ? -18 : -60, strip = tab === 'quant' ? 44 : 0, b = { x: 46, y: 20, w: w - 62, h: hh - 62 - strip }, yt = []; for (let v = 0; v >= floor; v -= (tab === 'scanloss' ? 3 : 10)) yt.push(v);
      const xr = tab === 'squint' ? [st.theta0 - 30, st.theta0 + 30] : [-90, 90], xt = []; for (let t = Math.ceil(xr[0] / (tab === 'squint' ? 10 : 30)) * (tab === 'squint' ? 10 : 30); t <= xr[1]; t += (tab === 'squint' ? 10 : 30)) xt.push(t);
      const A = UI.rect(ctx, b, { xmin: xr[0], xmax: xr[1], ymin: floor, ymax: 0, xticks: xt, yticks: yt, xfmt: (t) => t + '°', ylabel: tab === 'scanloss' ? '总方向图（dB，对法向峰值归一）' : '|AF|（dB，对理想设计的峰值归一）', xlabel: 'θ' });
      if (tab === 'quant') {
        thetaCurve(ctx, A, b, R.r0.mt.grid, R.r0.mt.peak, floor, c.approx, 1.3, [4, 3]); thetaCurve(ctx, A, b, R.r.mt.grid, R.r0.mt.peak, floor, c.beam, 1.8);
        const y = A.Y(Math.max(floor, R.r.mt.sllDb)); ctx.strokeStyle = c.grating; ctx.setLineDash([2, 3]); ctx.beginPath(); ctx.moveTo(b.x, y); ctx.lineTo(b.x + b.w, y); ctx.stroke(); ctx.setLineDash([]); ctx.fillStyle = c.grating; ctx.beginPath(); ctx.arc(A.X(R.r.mt.thetaSll), y, 4, 0, TAU); ctx.fill(); UI.label(ctx, '最高副瓣 ' + f2(R.r.mt.sllDb, 1) + ' dB', b.x + 6, y - 10, { color: c.grating });
        // 相位误差条带
        const sy = b.y + b.h + 38, N = st.N, cw = b.w / N, L = TAU / Math.pow(2, st.P), ph = UI.rgb(c.phase), ge = UI.rgb(c.geom), bg = UI.rgb(c.panel); for (let n = 0; n < N; n++) { let e = R.err[n]; e = Math.atan2(Math.sin(e), Math.cos(e)); const t = K.clamp(Math.abs(e) / (L / 2), 0, 1), col = e >= 0 ? ph : ge; ctx.fillStyle = 'rgb(' + Math.round(bg[0] + (col[0] - bg[0]) * t) + ',' + Math.round(bg[1] + (col[1] - bg[1]) * t) + ',' + Math.round(bg[2] + (col[2] - bg[2]) * t) + ')'; ctx.fillRect(b.x + n * cw, sy, Math.max(1, cw - (cw > 4 ? 1 : 0)), 16); }
        ctx.strokeStyle = c.rule2; ctx.strokeRect(b.x + 0.5, sy + 0.5, b.w, 16); ctx.fillStyle = c.ink3; ctx.font = UI.font(10.5); ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.fillText('每个阵元的相位误差（紫 = 偏大，金 = 偏小，白 = 无误差）。条纹有规律，量化瓣就高。', b.x, sy + 30);
      } else if (tab === 'errors') {
        if (mc && mc.lo) { ctx.save(); UI.clipBox(ctx, b); ctx.beginPath(); const M = mc.M; for (let k = 0; k < M; k++) { const u = -1 + 2 * k / (M - 1), x = A.X(K.deg(Math.asin(u))), y = A.Y(Math.max(floor, K.dB20(mc.hi[k] / mc.pk0))); k ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } for (let k = M - 1; k >= 0; k--) { const u = -1 + 2 * k / (M - 1); ctx.lineTo(A.X(K.deg(Math.asin(u))), A.Y(Math.max(floor, K.dB20(mc.lo[k] / mc.pk0)))); } ctx.closePath(); ctx.fillStyle = UI.a(c.beam, 0.2); ctx.fill(); ctx.restore(); }
        thetaCurve(ctx, A, b, R.r0.mt.grid, R.r0.mt.peak, floor, c.approx, 1.3, [4, 3]); if (mc && mc.first) thetaCurve(ctx, A, b, mc.first, mc.pk0, floor, UI.a(c.ink, 0.45), 0.9); if (mc && mc.mean) thetaCurve(ctx, A, b, mc.mean, mc.pk0, floor, c.beam, 2);
        const th = K.meanSidelobeDb(st.sigma_a_db, st.sigma_phi_deg, st.fail_pct / 100, R.r0.etaT, st.N), y = A.Y(Math.max(floor, th)); ctx.strokeStyle = c.hfield; ctx.lineWidth = 1.5; ctx.setLineDash([7, 4]); ctx.beginPath(); ctx.moveTo(b.x, y); ctx.lineTo(b.x + b.w, y); ctx.stroke(); ctx.setLineDash([]); UI.label(ctx, '理论平均副瓣 ' + f2(th, 1) + ' dB（统计估计）', b.x + b.w - 6, y - 10, { align: 'right', color: c.hfield, mono: false });
      } else if (tab === 'squint') {
        thetaCurve(ctx, A, b, R.r0.mt.grid, R.r0.mt.peak, floor, c.approx, 1.3, [4, 3]); thetaCurve(ctx, A, b, R.r.mt.grid, R.r.mt.peak, floor, c.beam, 2);
        const x0 = A.X(st.theta0), x1 = A.X(R.r.mt.thetaPeak); ctx.strokeStyle = c.geom; ctx.setLineDash([5, 3]); ctx.beginPath(); ctx.moveTo(x0, b.y); ctx.lineTo(x0, b.y + b.h); ctx.stroke(); ctx.setLineDash([]); UI.label(ctx, '目标 ' + f2(st.theta0, 1) + '°', x0 + 5, b.y + b.h - 12, { color: c.geom });
        if (Math.abs(x1 - x0) > 3) { UI.arrow(ctx, x0, b.y + 16, x1, b.y + 16, c.grating, 2, 8); UI.label(ctx, '偏 ' + UI.sgn(R.r.mt.thetaPeak - st.theta0, 2) + '°', (x0 + x1) / 2, b.y + 32, { align: 'center', color: c.grating }); }
      } else {
        const ep = (t) => Math.pow(Math.max(Math.cos(K.rad(t)), 0), st.q); R.lobes.forEach((L) => { const sc = Math.sqrt(ep(L.t)), g = L.r.mt.grid, M = g.length, on = Math.abs(L.t - st.theta0) < 8; ctx.save(); UI.clipBox(ctx, b); ctx.beginPath(); for (let k = 0; k < M; k += 2) { const u = -1 + 2 * k / (M - 1), t = K.deg(Math.asin(u)), x = A.X(t), y = A.Y(Math.max(floor, K.dB20(g[k] / L.r.mt.peak * Math.sqrt(ep(t)) + 1e-9))); k ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.strokeStyle = on ? c.beam : UI.a(c.beam, 0.35); ctx.lineWidth = on ? 2 : 1.2; ctx.stroke(); ctx.restore(); UI.label(ctx, f2(K.dB10(ep(L.t)), 2), A.X(L.t), A.Y(K.dB10(ep(L.t))) - 11, { align: 'center', color: c.ink2, px: 10 }); });
        ctx.save(); UI.clipBox(ctx, b); ctx.beginPath(); for (let t = -89; t <= 89; t++) { const y = A.Y(Math.max(floor, K.dB10(ep(t)))); t > -89 ? ctx.lineTo(A.X(t), y) : ctx.moveTo(A.X(t), y); } ctx.strokeStyle = c.efield; ctx.lineWidth = 1.5; ctx.setLineDash([6, 4]); ctx.stroke(); ctx.restore(); UI.label(ctx, '--- 单元包络 cos^' + st.q.toFixed(1) + ' θ：主瓣峰值沿着它下滑', b.x + 8, b.y + b.h - 12, { color: c.efield, mono: false });
      }
    };
    function paintRO() {
      const t = st.tab;['a', 'b', 'c', 'd'].forEach((k) => ro.show(k, t !== 'coupling'));
      if (t === 'quant') { lab('a', '最高副瓣'); lab('b', '理想设计的最高副瓣'); lab('c', '主瓣指向偏差'); lab('d', '相位误差均方根'); ro.set('a', f2(R.r.mt.sllDb, 2) + ' <small>dB</small>', '经验式 −6.02·P = ' + f2(-6.02 * st.P, 1) + ' dB', R.r.mt.sllDb > R.r0.mt.sllDb + 1 ? 'bad' : 'good'); ro.set('b', f2(R.r0.mt.sllDb, 2) + ' <small>dB</small>'); ro.set('c', UI.sgn(R.r.mt.thetaPeak - st.theta0, 3) + '°'); ro.set('d', f2(R.rms, 2) + '°', 'LSB/√12 = ' + f2(360 / Math.pow(2, st.P) / Math.sqrt(12), 2) + '°'); cap.textContent = 'N = ' + st.N + '，泰勒 −' + st.sll + ' dB。灰色虚线是连续相位的理想设计。把扫描角拖到 14.48° 试试。'; }
      else if (t === 'errors') { const th = K.meanSidelobeDb(st.sigma_a_db, st.sigma_phi_deg, st.fail_pct / 100, R.r0.etaT, st.N); let far = null, mx90 = null; if (mc && mc.mean) { let s = 0, n = 0; const u0 = Math.sin(K.rad(st.theta0)); for (let k = 0; k < mc.M; k++) { const u = -1 + 2 * k / (mc.M - 1); if (Math.abs(u - u0) > R.nullHalf) { s += mc.mean[k] * mc.mean[k]; n++; } } far = K.dB10(s / n / (mc.pk0 * mc.pk0)); const srt = mc.maxs.slice().sort((p, q) => p - q); mx90 = srt[Math.floor(0.9 * (srt.length - 1))]; }
        lab('a', '平均副瓣（理论）'); lab('b', '平均副瓣（蒙特卡洛）'); lab('c', '最高副瓣（本次 / 90% 分位）'); lab('d', '设计值（无误差）'); ro.set('a', f2(th, 2) + ' <small>dB</small>', '(σ<sub>a</sub>² + σ<sub>φ</sub>² + p/(1−p)) / (η·N)'); ro.set('b', far == null ? '…' : f2(far, 2) + ' <small>dB</small>', mc ? '已完成 ' + mc.done + ' / ' + mc.T + ' 次' : null); ro.set('c', mc && mc.maxs.length ? f2(mc.maxs[0], 1) + ' / ' + f2(mx90, 1) + ' <small>dB</small>' : '…', '"平均"与"最高"是两回事'); ro.set('d', f2(R.r0.mt.sllDb, 2) + ' <small>dB</small>'); cap.textContent = '细线：一次实现；粗线：均值；浅色带：10%–90% 分位；橙色虚线：D11 的理论平均副瓣。'; }
      else if (t === 'squint') { const sq = R.r.mt.thetaPeak - st.theta0, lin = -K.deg((st.f_ratio - 1) * Math.tan(K.rad(st.theta0))); lab('a', '主瓣方向'); lab('b', '斜视量'); lab('c', '瞬时带宽（偏出半个波束）'); lab('d', '目标方向上的电平'); ro.set('a', f2(R.r.mt.thetaPeak, 3) + '°'); ro.set('b', UI.sgn(sq, 3) + '°', st.ttd ? '真时延：指向不随频率变' : '线性近似 −(Δf/f₀)·tanθ₀ = ' + UI.sgn(lin, 3) + '°', Math.abs(sq) > R.r0.mt.hpbw / 2 ? 'bad' : ''); ro.set('c', st.ttd ? '不受限' : '±' + f2(K.instBandwidth(st.N * st.d, st.theta0) * 100, 2) + '<small>%</small>', '0.443λ/(L·sinθ₀)'); ro.set('d', f2(K.dB20(UI.gridAt(R.r.mt.grid, Math.sin(K.rad(st.theta0))) / R.r.mt.peak), 2) + ' <small>dB</small>'); cap.textContent = st.ttd ? '真时延治的是指向，不是宽度：频率变了，波束宽度仍按 λ/L 变化。' : '灰色虚线：中心频率；蓝线：当前频率。频率升高，波束向法线靠拢。'; }
      else if (t === 'scanloss') { lab('a', '当前扫描角的损失'); lab('b', 'q = 1.0：30° / 45° / 60° / 70°'); lab('c', 'q = 1.2'); lab('d', 'q = 1.5'); const L = (q, a) => f2(K.dB10(Math.pow(Math.cos(K.rad(a)), q)), 2); ro.set('a', L(st.q, st.theta0) + ' <small>dB</small>', 'cos^' + st.q.toFixed(1) + '(' + f2(st.theta0, 0) + '°)'); [['b', 1], ['c', 1.2], ['d', 1.5]].forEach((x) => ro.set(x[0], '<small style="font-size:12px;color:var(--c-ink)">' + [30, 45, 60, 70].map((a) => L(x[1], a)).join(' / ') + '</small>')); cap.textContent = '五个主瓣分别扫到 0°、30°、45°、60°、70°。相控阵通常只扫 ±60°，原因在这。'; }
      else cap.textContent = '';
    }
    function upd(p) {
      p = Object.assign({}, p); if (p.tab && p.tab !== st.tab) { const dflt = DEF[p.tab] || {}; for (const k in dflt) if (!(k in p)) p[k] = dflt[k]; if (p.tab !== 'squint' && !('f_ratio' in p)) p.f_ratio = 1; }
      for (const k in p) st[k] = p[k]; st.N = K.clamp(Math.round(st.N), 8, 256);
      for (const k in tb) tb[k].setAttribute('aria-selected', String(k === st.tab)); for (const k in G) G[k].style.display = k === st.tab ? '' : 'none'; common.style.display = st.tab === 'coupling' ? 'none' : ''; C.N.el.style.display = st.tab === 'scanloss' ? 'none' : ''; concept.style.display = st.tab === 'coupling' ? '' : 'none'; cap.style.display = st.tab === 'coupling' ? 'none' : '';
      C.N.set(st.N); C.theta0.set(st.theta0); C.P.set(st.P); C.dither.set(st.dither); C.sa.set(st.sigma_a_db); C.sp.set(st.sigma_phi_deg); C.fail.set(st.fail_pct); C.trials.set(st.trials); C.fr.set(st.f_ratio); C.ttd.set(st.ttd); C.q.set(st.q);
      job++; calc(); paintRO(); cv.dirty(); S.emit('sb', api);
    }
    const api = { set: upd, get: () => Object.assign({}, st), canvas: cv.el, focus() { UI.flash(root); }, metrics() { const o = { tab: st.tab }; if (st.tab === 'quant') { o.maxSllDb = R.r.mt.sllDb; o.phaseErrRmsDeg = R.rms; o.pointingErrorDeg = R.r.mt.thetaPeak - st.theta0; } else if (st.tab === 'errors') { o.meanSllTheoryDb = K.meanSidelobeDb(st.sigma_a_db, st.sigma_phi_deg, st.fail_pct / 100, R.r0.etaT, st.N); } else if (st.tab === 'squint') { o.squintDeg = R.r.mt.thetaPeak - st.theta0; o.instBandwidthPct = K.instBandwidth(st.N * st.d, st.theta0) * 100; } else if (st.tab === 'scanloss') o.scanLossDb = K.dB10(Math.pow(Math.cos(K.rad(st.theta0)), st.q)); return o; } };
    upd({}); return api;
  };

  /* ================= S9 ================= */
  UI.SB.S9 = function (root, opts) {
    const st = Object.assign({ N: 16, d: 0.5, r_ratio: 1, scan: 0 }, opts.state || {});
    const fr = UI.frame(root, { id: 'S9', title: '近场 / 远场近似误差计', sub: '把观察距离往近处拖，看远场近似从哪里开始失效', cols: 'cols-2' }), main = h('div', { class: 'sb-main' }), side = h('div', { class: 'sb-side' }); fr.body.appendChild(main); fr.body.appendChild(side);
    const cv = UI.canvas(main, { h: 380, label: '有限距离方向图与口径相位误差' });
    const C = { r: UI.slider({ label: '距离 <i>r</i> / <i>r</i><sub>ff</sub>', tok: 'geom', min: -1.3, max: 0.9, step: 0.01, value: Math.log10(st.r_ratio), fmt: (v) => { const x = Math.pow(10, v); return x < 1 ? x.toFixed(3) : x.toFixed(2); }, on: (v) => { let x = Math.pow(10, v); if (Math.abs(v) < 0.02) x = 1; upd({ r_ratio: x }); } }), N: UI.slider({ label: '<i>N</i>', tok: 'index', min: 4, max: 64, step: 1, value: st.N, on: (v) => upd({ N: v }) }), d: UI.slider({ label: '<i>d</i>/λ', tok: 'geom', min: 0.25, max: 1, step: 0.05, value: st.d, fmt: (v) => v.toFixed(2), on: (v) => upd({ d: v }) }) };
    side.appendChild(UI.group('参数', C.r, C.N, C.d)); const ro = UI.readouts([{ k: 'r', label: '观察距离' }, { k: 'e', label: '端点二次相位误差估计' }, { k: 'p', label: '正侧向电平（远场峰值为 0 dB）' }, { k: 'n', label: '第一零点处（远场峰值为 0 dB）' }]); side.appendChild(ro.el);
    cv.draw = function (ctx, w, hh) {
      const c = UI.C(), N = st.N, { span: L, sampled, rff, firstNullDeg: tn } = K.lineDistances(N, st.d), r = st.r_ratio * rff, x = K.pos(N, st.d), wv = K.steer(new Float64Array(N).fill(1), x, Math.sin(K.rad(st.scan))), span = Math.min(90, Math.max(20, Math.ceil(tn * 5 / 5) * 5));
      const b = { x: 46, y: 20, w: w - 62, h: 190 }, xt = []; for (let t = -span; t <= span; t += span / 4) xt.push(t); const A = UI.rect(ctx, b, { xmin: -span, xmax: span, ymin: -40, ymax: 0, xticks: xt, yticks: [-40, -30, -20, -10, 0], xfmt: (t) => f2(t, 0) + '°', ylabel: '|E|（dB，对远场峰值归一）' });
      const fin = [], far = []; for (let i = 0; i <= 480; i++) { const t = -span + 2 * span * i / 480; fin.push([t, K.finiteRange(wv, x, r, t)]); far.push([t, K.afAbs(wv, x, Math.sin(K.rad(t))) / N]); }
      const pth = (arr, col, lw, dash) => { ctx.save(); UI.clipBox(ctx, b); ctx.beginPath(); arr.forEach((p, i) => { const y = A.Y(Math.max(-40, K.dB20(p[1]))); i ? ctx.lineTo(A.X(p[0]), y) : ctx.moveTo(A.X(p[0]), y); }); ctx.strokeStyle = col; ctx.lineWidth = lw; if (dash) ctx.setLineDash(dash); ctx.lineJoin = 'round'; ctx.stroke(); ctx.restore(); };
      pth(far, c.approx, 1.4, [5, 3]); pth(fin, c.beam, 2); UI.label(ctx, '— 有限距离（精确，球面波逐元求和）', b.x + b.w - 6, b.y + 10, { align: 'right', color: c.beam, mono: false, bg: false }); UI.label(ctx, '--- 远场近似', b.x + b.w - 6, b.y + 26, { align: 'right', color: c.ink3, mono: false, bg: false });
      const pk = K.finiteRange(wv, x, r, st.scan), nf = K.finiteRange(wv, x, r, st.scan + tn); ctx.fillStyle = c.grating; ctx.beginPath(); ctx.arc(A.X(tn), A.Y(Math.max(-40, K.dB20(nf))), 4, 0, TAU); ctx.fill(); UI.label(ctx, '零点被填到 ' + f2(K.dB20(nf), 1) + ' dB', A.X(tn) + 8, A.Y(Math.max(-40, K.dB20(nf))) - 2, { color: c.grating });
      // 口径上的二次相位误差
      const b2 = { x: 46, y: b.y + b.h + 62, w: w - 62, h: hh - b.h - 108 }, em = K.edgePhaseErrDeg(L, r), ym = Math.max(45, Math.ceil(em / 45) * 45), A2 = UI.rect(ctx, b2, { xmin: -L / 2, xmax: L / 2, ymin: 0, ymax: ym, xticks: [-L / 2, -L / 4, 0, L / 4, L / 2], yticks: [0, ym / 2, ym], xfmt: (t) => f2(t, 1) + 'λ', yfmt: (t) => f2(t, 0) + '°', ylabel: '口径上被丢掉的二次相位（近似 A2）' });
      ctx.save(); UI.clipBox(ctx, b2); ctx.beginPath(); for (let i = 0; i <= 100; i++) { const xx = -L / 2 + L * i / 100, e = 180 * xx * xx / r; i ? ctx.lineTo(A2.X(xx), A2.Y(e)) : ctx.moveTo(A2.X(xx), A2.Y(e)); } ctx.strokeStyle = c.phase; ctx.lineWidth = 2; ctx.stroke(); ctx.lineTo(A2.X(L / 2), A2.Y(0)); ctx.lineTo(A2.X(-L / 2), A2.Y(0)); ctx.closePath(); ctx.fillStyle = UI.a(c.phase, 0.08); ctx.fill(); ctx.restore();
      const y22 = A2.Y(22.5); ctx.strokeStyle = c.ink3; ctx.setLineDash([4, 3]); ctx.beginPath(); ctx.moveTo(b2.x, y22); ctx.lineTo(b2.x + b2.w, y22); ctx.stroke(); ctx.setLineDash([]); UI.label(ctx, 'π/8 = 22.5°（远场判据）', b2.x + 8, y22 - 10, { color: c.ink2, mono: false });
      for (let n = 0; n < N; n++) { ctx.fillStyle = c.ink; ctx.fillRect(A2.X(x[n]) - 1.5, b2.y + b2.h - 3, 3, 6); }
      ro.set('r', f2(r, 2) + ' <small>λ</small>', '首尾跨度 D = ' + f2(L, 2) + ' λ，2D²/λ = ' + f2(rff, 2) + ' λ'); ro.set('e', '<span class="c-phase">' + f2(em, 2) + '°</span>', null, em > 22.6 ? 'bad' : 'good'); ro.set('p', f2(K.dB20(pk), 3) + ' <small>dB</small>'); ro.set('n', f2(K.dB20(nf), 2) + ' <small>dB</small>', '按 Nd = ' + f2(sampled, 2) + ' λ 求方向 ' + f2(tn, 2) + '°，远场为 −∞ dB');
    };
    function upd(p) { p = Object.assign({}, p); if ('r_ratio' in p) p.r_ratio = K.clamp(p.r_ratio, 0.05, 8); for (const k in p) st[k] = p[k]; C.r.set(Math.log10(st.r_ratio)); C.N.set(st.N); C.d.set(st.d); cv.dirty(); S.emit('sb', api); }
    const api = { set: upd, get: () => Object.assign({}, st), canvas: cv.el, focus() { UI.flash(root); }, metrics() { const { span, sampled, rff } = K.lineDistances(st.N, st.d); return { spanLambda: span, sampledLambda: sampled, rffLambda: rff, rOverRff: st.r_ratio, edgePhaseErrDeg: K.edgePhaseErrDeg(span, st.r_ratio * rff) }; } };
    upd({}); return api;
  };

  /* ================= S10 ================= */
  UI.SB.S10 = function (root, opts) {
    const st = Object.assign({ N: 16, ratio: 0.5, lin_phase: 0, weight: 'uniform', sll: 30, lambda_scale: 1, white_light: false, align: true }, opts.state || {}), preset = Object.assign({}, st);
    const fr = UI.frame(root, { id: 'S10', title: '同构翻译器', sub: '同一组滑块，同时驱动三个学科里的三张图' }); fr.body.className = 'sb-body';
    const main = h('div', { class: 'sb-main' }); fr.body.appendChild(main); const w1 = h('div'), w2 = h('div'); main.appendChild(w1); main.appendChild(w2);
    const cv1 = UI.canvas(w1, { h: 168, label: '母曲线与三扇窗口' }), cv2 = UI.canvas(w2, { h: (w) => (w < 760 ? 690 : 262), label: '天线阵、数字滤波器、衍射光栅三个视图' });
    let hl = null, R = null;
    const C = {
      N: UI.slider({ label: '<i>N</i> 项数', tok: 'index', min: 2, max: 64, step: 1, value: st.N, on: (v) => upd({ N: v }) }),
      ratio: UI.slider({ label: '间距比 <i>d</i>/λ', tok: 'geom', min: 0.1, max: 5, step: 0.01, value: st.ratio, fmt: (v) => v.toFixed(2), on: (v) => upd({ ratio: v }) }),
      lp: UI.slider({ label: '线性相位 <i>β</i>', tok: 'phase', min: -216, max: 216, step: 1, value: st.lin_phase, fmt: (v) => f2(v, 2) + '°', on: (v) => upd({ lin_phase: v }) }),
      ls: UI.slider({ label: '波长 λ/λ₀', tok: 'geom', min: 0.8, max: 1.25, step: 0.005, value: st.lambda_scale, fmt: (v) => v.toFixed(3), on: (v) => upd({ lambda_scale: v }) }),
      weight: UI.select([{ v: 'uniform', label: '均匀 / 矩形窗 / 等透过率' }, { v: 'cheb', label: '切比雪夫（−30 dB）' }, { v: 'taylor', label: '泰勒（−30 dB）' }, { v: 'hann', label: '汉宁' }, { v: 'notch', label: '三项陷波 [1, −√2, 1]' }], st.weight, (v) => upd(v === 'notch' ? { weight: v, N: 3 } : { weight: v }), '加权'),
      white: UI.check('白光（450 / 532 / 650 nm）', st.white_light, (v) => upd({ white_light: v })), align: UI.check('特征对齐（滤波器的频率轴反向画）', st.align, (v) => upd({ align: v }))
    };
    const ctl = h('div', { style: 'display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:8px 24px;padding:12px 14px;border-top:1px solid var(--c-rule)' }, C.N.el, C.ratio.el, C.lp.el, C.ls.el, UI.row('系数', C.weight), h('div', { class: 'row' }, C.white.el, C.align.el)); main.appendChild(ctl);
    const scanCase = ratio => ({ N: 14, ratio, lin_phase: -360 * ratio * Math.sin(K.rad(60)), weight: 'cheb', lambda_scale: 1, white_light: false });
    const PRE = [
      ['5.11 · 14 元 · 0.60λ', scanCase(0.6), 'T3　+60° 与约 −53.2° 都在可见区。再看光栅的 0 级与 −1 级。'],
      ['仍扫 60° · 0.50λ', scanCase(0.5), 'T4　采样更密后，副本离目标更远。左边的峰心已越过 −90° 对应的边界。'],
      ['16 抽头低通', { N: 16, ratio: 0.5, lin_phase: 0, weight: 'uniform', lambda_scale: 1, white_light: false }, '滤波器 −3 dB 全宽 0.0554 fs，第一零点 fs/16，第一旁瓣 −13.15 dB——与阵列的数字一一对应。'], ['切比雪夫窗', { N: 16, ratio: 0.5, lin_phase: 0, weight: 'cheb', lambda_scale: 1 }, '滤波器阻带等波纹。你在 5.8 学的，就是窗函数设计。'], ['带通', { N: 16, ratio: 0.5, lin_phase: -90, weight: 'uniform', lambda_scale: 1 }, '同一个 β：阵列的波束转到 +30°，滤波器的通带搬到 fs/4，光栅相当于 30° 斜入射。'], ['稀疏阵 / 光栅', { N: 16, ratio: 2.5, lin_phase: 0, weight: 'uniform', lambda_scale: 1, white_light: false }, '阵列视图里栅瓣林立；光栅视图里它们是 ±1、±2 级衍射：23.58°、53.13°。同一个方程。'], ['光盘', { N: 64, ratio: 3.008, lin_phase: 0, weight: 'uniform', lambda_scale: 1, white_light: false }, '轨距 1.6 μm、绿光 532 nm：每侧三级衍射，19.42°、41.68°、85.95°。'], ['光盘 + 白光', { N: 64, ratio: 3.008, lin_phase: 0, weight: 'uniform', lambda_scale: 1, white_light: true }, '一级衍射里，蓝 16.33°、绿 19.42°、红 23.97°——彩虹。在阵列里，这叫波束斜视。'], ['陷波', { N: 3, ratio: 0.5, lin_phase: 0, weight: 'notch', lambda_scale: 1 }, '零点放在 ψ = ±45°：滤波器在 fs/8 处陷波（fs = 8 kHz 时是 1 kHz），阵列在 ±14.48° 处零陷。'], ['两个望远镜', { N: 2, ratio: 5, lin_phase: 0, weight: 'uniform', lambda_scale: 1 }, '基线越长，条纹越密（间隔 λ/B）。满天都是"栅瓣"——射电干涉靠单个天线的波束先圈定范围。']];
    const pb = h('div', { class: 'presets', style: 'padding:0 14px 12px' }), noteEl = h('div', { class: 'sb-foot' }); PRE.forEach((p) => pb.appendChild(UI.btn(p[0], () => { upd(p[1]); noteEl.textContent = p[2]; noteEl.style.display = ''; }))); main.appendChild(pb); main.appendChild(noteEl); noteEl.style.display = 'none';
    // 对应表与"不对应之处"
    const tbl = h('table', { class: 'iso-dict' }); tbl.innerHTML = '<thead><tr><th>这个求和里的……</th><th style="color:var(--c-beam)">天线阵</th><th style="color:var(--c-phase)">数字滤波器</th><th style="color:var(--c-hfield)">衍射光栅</th></tr></thead>'; const tbd = h('tbody'); tbl.appendChild(tbd); const HK = ['', '', 'window', 'window', 'main', 'copies', 'width', '', 'nulls', 'disp', ''];
    D.iso.forEach((r, i) => { const tr = h('tr', { html: r.map((x) => '<td>' + x + '</td>').join('') }); tr.addEventListener('mouseenter', () => { hl = HK[i] || null; cv1.dirty(); cv2.dirty(); }); tr.addEventListener('mouseleave', () => { hl = null; cv1.dirty(); cv2.dirty(); }); tbd.appendChild(tr); });
    const dictWrap = h('div', { class: 'tblwrap', style: 'border-top:1px solid var(--c-rule)' }, tbl); root.appendChild(dictWrap);
    root.appendChild(h('div', { class: 'mismatch', html: '<h5>不对应之处（常驻展开）</h5><ol>' + D.mismatch.map((m) => '<li>' + m + '</li>').join('') + '</ol>' }));
    fr.tools.appendChild(UI.btn(UI.icon('rotate-ccw') + '本节预设', () => { upd(Object.assign({}, preset)); noteEl.style.display = 'none'; }, 'sm ghost'));
    const amps = () => st.weight === 'notch' ? Float64Array.from([1, -Math.SQRT2, 1]) : K.weights(st.weight, st.N, { sll: st.sll, nbar: 4 });
    function S_(psi, a, sum) { let re = 0, im = 0; const N = a.length; for (let n = 0; n < N; n++) { const p = (n - (N - 1) / 2) * psi; re += a[n] * Math.cos(p); im += a[n] * Math.sin(p); } return Math.hypot(re, im) / sum; }
    function calc() { const a = amps(), N = a.length, sum = Array.from(a).reduce((p, q) => p + Math.abs(q), 0), be = K.rad(st.lin_phase), rho = st.ratio / st.lambda_scale, si = -be / (TAU * st.ratio); R = { a, N, sum, be, rho, sinI: K.clamp(si, -1, 1), norm: 1 }; let mx = 0; for (let i = 0; i <= 720; i++) mx = Math.max(mx, S_(-PI + TAU * i / 720, a, sum)); R.norm = mx; R.eq = K.evalLinear({ N, d: 0.5, amp: a }); const uPk = -be / (TAU * rho), xs = K.pos(N, rho), wv = K.withPhase(a, Float64Array.from(a, (v, n) => be * (n - (N - 1) / 2))); R.arr = { mt: K.metrics(wv, xs, { near: K.clamp(uPk, -1, 1), d: rho, u0: uPk }) }; R.uPk = uPk; R.orders = K.gratingOrders(rho, R.sinI); return R; }
    const COL = () => { const c = UI.C(); return [c.beam, c.phase, c.hfield]; };
    cv1.draw = function (ctx, w, hh) {
      if (!R) calc(); const c = UI.C(), col = COL(), half = Math.min(11 * PI, Math.max(3 * PI, TAU * R.rho + Math.abs(R.be) + PI * 0.6)), b = { x: 52, y: 22, w: w - 68, h: hh - 92 }, xt = [], stp = half > 6 * PI ? 2 * PI : PI; for (let t = -Math.floor(half / stp) * stp; t <= half + 1e-9; t += stp) xt.push(t);
      const A = UI.rect(ctx, b, { xmin: -half, xmax: half, ymin: 0, ymax: 1.08, xticks: xt, yticks: [0, 1], xfmt: (v) => { const k = Math.round(v / PI); return k === 0 ? '0' : (k === 1 ? 'π' : k === -1 ? '−π' : String(k).replace('-', '−') + 'π'); }, ylabel: '母曲线 |S(ψ)| = |Σ aₙ·exp(jnψ)|：三个学科共用这一条；下面三条色带是各自的窗口' });
      ctx.save(); UI.clipBox(ctx, b); ctx.beginPath(); for (let i = 0; i <= b.w; i++) { const p = -half + 2 * half * i / b.w, y = A.Y(S_(p, R.a, R.sum) / R.norm); i ? ctx.lineTo(b.x + i, y) : ctx.moveTo(b.x + i, y); } ctx.strokeStyle = c.ink2; ctx.lineWidth = 1.6; ctx.stroke();
      if (hl === 'copies') for (let m = -6; m <= 6; m++) { if (!m) continue; const X = A.X(TAU * m); if (X > b.x && X < b.x + b.w) { ctx.strokeStyle = c.grating; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(X, A.Y(0.96), 11, 0, TAU); ctx.stroke(); } } if (hl === 'main') { ctx.strokeStyle = c.ok; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(A.X(0), A.Y(0.96), 11, 0, TAU); ctx.stroke(); } ctx.restore();
      const rows = [['天线阵', R.be - TAU * R.rho, R.be + TAU * R.rho], ['滤波器', R.be - PI, R.be + PI], ['光栅', -TAU * R.rho * (1 + R.sinI), TAU * R.rho * (1 - R.sinI)]];
      rows.forEach((r, i) => { const y = b.y + b.h + 24 + i * 13, xa = Math.max(b.x, A.X(r[1])), xb = Math.min(b.x + b.w, A.X(r[2])); ctx.fillStyle = col[i]; ctx.globalAlpha = hl === 'window' ? 1 : 0.85; ctx.fillRect(xa, y, Math.max(2, xb - xa), hl === 'window' ? 7 : 5); ctx.globalAlpha = 1; ctx.font = UI.font(10); ctx.textAlign = 'right'; ctx.textBaseline = 'middle'; ctx.fillText(r[0], b.x - 4, y + 3); if (i === 0) { ctx.fillStyle = UI.a(col[0], 0.06); ctx.fillRect(xa, b.y, xb - xa, b.h); } });
    };
    cv2.draw = function (ctx, w, hh) {
      if (!R) calc(); const c = UI.C(), col = COL(), stack = w < 760, pw = stack ? w : w / 3, ph = stack ? hh / 3 : hh, tt = ['天线阵：方向图', '数字滤波器：频率响应 |H(f)|', '衍射光栅：屏上的光强'];
      ctx.strokeStyle = c.rule; ctx.beginPath(); ctx.moveTo(0, 0.5); ctx.lineTo(w, 0.5); for (let i = 1; i < 3; i++) { if (stack) { ctx.moveTo(0, i * ph + 0.5); ctx.lineTo(w, i * ph + 0.5); } else { ctx.moveTo(i * pw + 0.5, 0); ctx.lineTo(i * pw + 0.5, hh); } } ctx.stroke();
      const org = (i) => stack ? [0, i * ph] : [i * pw, 0];
      for (let i = 0; i < 3; i++) { const o = org(i); ctx.font = UI.font(12, false, true); ctx.fillStyle = col[i]; ctx.textAlign = 'left'; ctx.textBaseline = 'top'; ctx.fillText(tt[i], o[0] + 12, o[1] + 10); }
      /* 阵列 */
      { const o = org(0), cx = o[0] + pw / 2, cy = o[1] + ph - 40, Rr = Math.min(ph - 92, pw / 2 - 36), P = UI.polar(ctx, cx, cy, Rr, { floor: -40 }), g = R.arr.mt.grid, pk = Math.max.apply(null, g); UI.polarCurve(ctx, P, (t) => UI.gridAt(g, Math.sin(K.rad(t))) / pk, { stroke: col[0], fill: UI.a(col[0], 0.08) });
        const peaks = []; for (let m = -12; m <= 12; m++) { const u = R.uPk + m / R.rho; if (Math.abs(u) <= 1) peaks.push({ m, t: K.deg(Math.asin(u)) }); } peaks.forEach((p) => { if (p.m === 0 ? hl === 'main' : hl === 'copies') { const q = P.pt(p.t, 0); ctx.strokeStyle = p.m ? c.grating : c.ok; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(q[0], q[1], 8, 0, TAU); ctx.stroke(); } });
        const mainP = peaks.find((p) => p.m === 0), nG = peaks.length - (mainP ? 1 : 0); ctx.font = UI.font(11, true); ctx.fillStyle = c.ink2; ctx.textAlign = 'left'; ctx.fillText('主瓣 ' + (mainP ? f2(mainP.t, 2) + '°' : '不在可见区') + '　宽 ' + f2(R.arr.mt.hpbw, 2) + '°', o[0] + 12, o[1] + ph - 26); ctx.fillStyle = nG ? c.grating : c.ink3; ctx.fillText(nG ? '栅瓣 ' + nG + ' 个' : '无栅瓣', o[0] + 12, o[1] + ph - 11); }
      /* 滤波器 */
      { const o = org(1), b = { x: o[0] + 44, y: o[1] + 36, w: pw - 60, h: ph - 112 }, rev = st.align, A = UI.rect(ctx, b, { xmin: -0.5, xmax: 0.5, ymin: -60, ymax: 0, xticks: [-0.5, -0.25, 0, 0.25, 0.5], yticks: [-60, -40, -20, 0], xfmt: (v) => (rev ? -v : v).toFixed(2).replace('-', '−'), xlabel: 'f / fs' + (rev ? '（反向）' : '') }), X = (nu) => A.X(rev ? -nu : nu);
        ctx.save(); UI.clipBox(ctx, b); ctx.beginPath(); for (let i = 0; i <= b.w; i++) { const nu = -0.5 + i / b.w, y = A.Y(Math.max(-60, K.dB20(S_(R.be - TAU * nu, R.a, R.sum) / R.norm + 1e-9))); i ? ctx.lineTo(X(nu), y) : ctx.moveTo(X(nu), y); } ctx.strokeStyle = col[1]; ctx.lineWidth = 2; ctx.stroke(); ctx.restore();
        let nc = R.be / TAU; nc = nc - Math.round(nc); if (hl === 'main') { ctx.strokeStyle = c.ok; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(X(nc), A.Y(-2), 8, 0, TAU); ctx.stroke(); } if (hl === 'copies') UI.label(ctx, '副本在 f ± fs 处：窗口外，靠抗混叠滤波挡住', b.x + 6, b.y + b.h - 10, { color: c.grating, mono: false, px: 10.5 });
        // 抽头
        const N = R.N, tx = b.x + b.w - Math.min(110, N * 6) - 4, cw = Math.min(110, N * 6) / N, mx = Math.max.apply(null, Array.from(R.a).map(Math.abs)); for (let n = 0; n < N; n++) { const v = R.a[n] / mx, x = tx + (n + 0.5) * cw, y0 = b.y + 30; ctx.strokeStyle = col[1]; ctx.lineWidth = Math.max(1, cw * 0.4); ctx.beginPath(); ctx.moveTo(x, y0); ctx.lineTo(x, y0 - 22 * v); ctx.stroke(); }
        ctx.font = UI.font(11, true); ctx.fillStyle = c.ink2; ctx.textAlign = 'left'; ctx.textBaseline = 'top'; ctx.fillText('通带中心 ' + f2(nc, 3) + ' fs　−3 dB 全宽 ' + f2(R.eq.mt.hpbwU / 2, 4) + ' fs', o[0] + 12, o[1] + ph - 26); ctx.fillStyle = c.ink3; ctx.fillText(st.weight === 'notch' ? '陷波在 ±fs/8' : '第一零点 ±' + (R.eq.mt.hasNull[1] ? f2((R.eq.mt.uNull[1]) / 2, 4) : '—') + ' fs　窗口恒为一个周期', o[0] + 12, o[1] + ph - 11); }
      /* 光栅 */
      { const o = org(2), b = { x: o[0] + 34, y: o[1] + 36, w: pw - 50, h: ph - 112 }, A = UI.rect(ctx, b, { xmin: -90, xmax: 90, ymin: 0, ymax: 1.1, xticks: [-90, -45, 0, 45, 90], yticks: [0, 1], xfmt: (v) => v + '°', xlabel: '出射角 θ' });
        const lams = st.white_light ? [[450 / 532, '#3B6BE0'], [1, '#2E9E55'], [650 / 532, '#D94A3A']] : [[1, col[2]]];
        lams.forEach((L) => { const rho = st.ratio / (st.lambda_scale * L[0]); ctx.save(); UI.clipBox(ctx, b); ctx.beginPath(); for (let i = 0; i <= b.w * 2; i++) { const t = -90 + 180 * i / (b.w * 2), v = S_(TAU * rho * (Math.sin(K.rad(t)) - R.sinI), R.a, R.sum) / R.norm, y = A.Y(v * v); i ? ctx.lineTo(A.X(t), y) : ctx.moveTo(A.X(t), y); } ctx.strokeStyle = L[1]; ctx.lineWidth = st.white_light ? 1.5 : 2; ctx.stroke(); ctx.restore(); });
        R.orders.forEach((q) => { if (R.orders.length <= 13) UI.label(ctx, 'm=' + String(q.m).replace('-', '−'), A.X(q.theta), b.y + 9, { align: 'center', color: q.m ? (hl === 'copies' ? c.grating : c.ink2) : (hl === 'main' ? c.ok : c.ink), px: 10, bg: true }); });
        const o1 = R.orders.filter((q) => q.m !== 0).slice(0, 3).map((q) => f2(q.theta, 2) + '°'); ctx.font = UI.font(11, true); ctx.fillStyle = c.ink2; ctx.textAlign = 'left'; ctx.textBaseline = 'top'; ctx.fillText('入射角 ' + f2(K.deg(Math.asin(R.sinI)), 1) + '°　' + R.orders.length + ' 个级次', o[0] + 12, o[1] + ph - 26); ctx.fillStyle = c.ink3; ctx.fillText(o1.length ? '其他级次 ' + o1.join('、') + (R.orders.length > 4 ? ' …' : '') : '只有零级', o[0] + 12, o[1] + ph - 11); }
    };
    function upd(p) { p = Object.assign({}, p); if (p.weight && p.weight !== 'notch' && st.weight === 'notch' && !('N' in p)) p.N = 16; for (const k in p) st[k] = p[k]; if (st.weight === 'notch') st.N = 3; C.N.set(st.N); C.ratio.set(st.ratio); C.lp.set(st.lin_phase); C.ls.set(st.lambda_scale); C.weight.set(st.weight); C.white.set(st.white_light); C.align.set(st.align); C.N.enable(st.weight !== 'notch'); calc(); cv1.dirty(); cv2.dirty(); S.emit('sb', api); }
    const api = { set: upd, get: () => Object.assign({}, st), canvas: cv2.el, focus(k) { if (k === 'mismatch_panel') UI.flash(root.querySelector('.mismatch')); else UI.flash(root); }, metrics() { const r = R || calc(); let nc = r.be / TAU; nc -= Math.round(nc); return { array: { peakDeg: Math.abs(r.uPk) <= 1 ? K.deg(Math.asin(r.uPk)) : null, widthDeg: r.arr.mt.hpbw }, fir: { centerOverFs: nc, bw3dbOverFs: r.eq.mt.hpbwU / 2 }, grating: { ordersDeg: r.orders.map((q) => +q.theta.toFixed(2)), maxOrder: Math.max.apply(null, r.orders.map((q) => q.m)) } }; } };
    upd({}); return api;
  };
})();

/* ==== sb_f.js ==== */
/* SA：采样类比（5.6）——同一组采样点，两种解释 */
(function () {
  'use strict';
  const K = window.EM, UI = window.UI, h = UI.h, f2 = UI.fmt, TAU = 2 * Math.PI;
  UI.SB.SA = function (root) {
    const st = { s: 0.5, u0: 0.5, angle: 30, component: "real" };
    const fr = UI.frame(root, { id: '类比', title: '采样太稀，就会认错', sub: '同一组采样点，两种解释' }); fr.body.className = 'sb-body'; const main = h('div', { class: 'sb-main' }); fr.body.appendChild(main);
    const cv = UI.canvas(main, { h: (w) => (w < 700 ? 400 : 220), label: '时间采样与空间采样的并排对比' });
    const sl = UI.slider({ label: '归一化间隔 <i>BT</i> = <i>d</i>/λ', tok: 'geom', min: 0.3, max: 1.2, step: 0.001, value: st.s, fmt: (v) => Math.abs(v - 2 / 3) < 1e-10 ? '2/3' : v.toFixed(3), on: (v) => { st.s = v; cv.dirty(); } });
    const component = UI.seg([{ v: 'real', label: '实部' }, { v: 'imag', label: '虚部' }], st.component, (v) => { st.component = v; cv.dirty(); }, '复波形分量');
    main.appendChild(h('div', { class: 'ar-sampling' }, sl.el, component.el,
      UI.btn('接上 S4 · 30°、0.68 λ', () => set({ angle: 30, s: .68, component: 'real' })),
      UI.btn('复现 30°、0.70 λ', () => set({ angle: 30, s: .7, component: 'real' }))));
    function set(p) {
      if (!p) return;
      if (Number.isFinite(p.s)) { st.s = K.clamp(p.s, .3, 1.2); sl.set(st.s); }
      if (Number.isFinite(p.angle)) { st.angle = K.clamp(p.angle, 0, 90); st.u0 = Math.sin(K.rad(st.angle)); }
      if (p.component) { st.component = p.component; component.set(st.component); }
      cv.dirty();
    }
    cv.draw = function (ctx, w, hh) {
      const c = UI.C(), stack = w < 700, pw = stack ? w : w / 2, ph = stack ? hh / 2 : hh;
      const { s, u0, angle } = st;
      const sample = st.component === 'imag' ? Math.sin : Math.cos;
      const out = u0 - 1 / s;
      const ua = out >= -1 - 1e-10 ? Math.max(-1, out) : null;
      // Show the nearest negative order only, including the -90 degree endpoint.
      const rows = [
        ['时间采样', '频率 ' + f2(u0, 3) + ' B', ua != null ? '频率 ' + f2(ua, 3) + ' B 的样本相同' : '−1 阶副本超出 ±B', 'Bt'],
        ['空间采样（阵列）', '来波 ' + f2(angle, 1) + '°', ua != null ? '来自 ' + f2(K.deg(Math.asin(ua)), 2) + '° 的样本相同' : '副本 u = ' + f2(out, 4) + '，在可见区外', 'x / λ']
      ];
      rows.forEach((P, i) => {
        const ox = stack ? 0 : i * pw, oy = stack ? i * ph : 0;
        const b = { x: ox + 30, y: oy + 68, w: pw - 50, h: ph - 108 };
        const X = (t) => b.x + t / (11 * s) * b.w, Y = (v) => b.y + b.h / 2 - v * b.h * .42;
        if (i && !stack) { ctx.strokeStyle = c.rule; ctx.beginPath(); ctx.moveTo(ox + 0.5, 0); ctx.lineTo(ox + 0.5, hh); ctx.stroke(); }
        ctx.font = UI.font(13, false, true); ctx.fillStyle = c.ink; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
        ctx.fillText(P[0], ox + 14, oy + 8);
        ctx.font = UI.font(12); ctx.fillStyle = c.beam; ctx.fillText('— ' + P[1], ox + 14, oy + 28);
        ctx.fillStyle = ua != null ? c.grating : c.ink2; ctx.fillText((ua != null ? '--- ' : '') + P[2], ox + 14, oy + 46);
        ctx.strokeStyle = c.rule2; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(b.x, Y(0)); ctx.lineTo(b.x + b.w, Y(0)); ctx.stroke();
        const wave = (u, col, dash) => { ctx.beginPath(); for (let k = 0; k <= 280; k++) { const t = 11 * s * k / 280; k ? ctx.lineTo(X(t), Y(sample(TAU * u * t))) : ctx.moveTo(X(t), Y(sample(TAU * u * t))); } ctx.strokeStyle = col; ctx.lineWidth = dash ? 1.5 : 2; ctx.setLineDash(dash || []); ctx.stroke(); ctx.setLineDash([]); };
        if (ua != null) wave(ua, c.grating, [5, 4]); wave(u0, c.beam);
        for (let n = 0; n < 12; n++) { const t = n * s, v = sample(TAU * u0 * t); ctx.strokeStyle = c.ink3; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(X(t), Y(0)); ctx.lineTo(X(t), Y(v)); ctx.stroke(); ctx.fillStyle = c.panel; ctx.strokeStyle = c.ink; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(X(t), Y(v), 4.5, 0, TAU); ctx.fill(); ctx.stroke(); if (i) { ctx.fillStyle = c.ink; ctx.fillRect(X(t) - 3, b.y + b.h + 4, 6, 6); } }
        ctx.font = UI.font(10.5, true); ctx.fillStyle = c.ink3; ctx.textAlign = 'right'; ctx.textBaseline = 'alphabetic'; ctx.fillText(P[3] + ' →', b.x + b.w, b.y + b.h + 24); if (i) { ctx.textAlign = 'left'; ctx.fillText('■ 阵元', b.x, b.y + b.h + 24); }
      });
    };
    return { set, get: () => Object.assign({}, st), canvas: cv.el };
  };
})();

/* ==== page.js ==== */
/* 页面层：推导剧场、预测卡、门控、微检、误解卡、方法徽标与方法卡、图谱、复习卡、导航、AI 副驾 */
(function () {
  'use strict';
  const K = window.EM, UI = window.UI, h = UI.h, S = UI.store, D = window.CH5, f2 = UI.fmt, $$ = UI.$$, $ = UI.$;
  const ALIAS = { 'D6-s4': 'P4', 'D8-s5': 'P6' };

  /* ---------- 通用：检查点（单选 / 数值 / 预测） ---------- */
  function isRight(ck, i) { const a = ck.answer; if (typeof a === 'number') return i === a; const o = stripTags(ck.options[i]); return o === a || o.indexOf(a + '.') === 0 || o.indexOf(a + '．') === 0; }
  function stripTags(s) { return String(s).replace(/<[^>]+>/g, '').trim(); }
  function renderCk(ck, key, onDone) {
    const el = h('div', { class: 'ck' }), fb = h('p', { class: 'fb' }); el.appendChild(h('p', { class: 'q', html: ck.prompt || ck.q }));
    const done = (ok, txt) => { fb.className = 'fb ' + (ok ? 'ok' : 'no'); fb.innerHTML = txt; S.mc[key] = ok ? 1 : 0; S.save(); onDone && onDone(ok); };
    if (ck.type === 'numeric' || ck.type === 'num') {
      const inp = h('input', { type: 'number', step: 'any', id: 'n-' + key, 'aria-label': '答案' }), go = UI.btn('检查', () => { const v = parseFloat(inp.value); if (isNaN(v)) return; const ok = Math.abs(v - ck.answer) <= (ck.tol != null ? ck.tol : 0.01); done(ok, ok ? ('对。' + ((ck.fb && (ck.fb.correct || ck.fb.ok)) || '')) : ('再想想。' + ((ck.fb && ck.fb.no) || '') + '<span style="color:var(--c-ink3)">（参考答案 ' + ck.answer + (ck.unit || '') + '）</span>')); });
      inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') go.click(); }); el.appendChild(h('div', { class: 'row' }, inp, ck.unit ? h('span', { class: 'lb', text: ck.unit }) : null, go));
    } else {
      const box = h('div', { class: 'opts h' }); ck.options.forEach((o, i) => { const b = h('button', { type: 'button', html: o, onclick: () => { const ok = isRight(ck, i); $$('button', box).forEach((x, j) => { x.disabled = true; if (isRight(ck, j)) x.classList.add('right'); }); if (!ok) b.classList.add('wrong'); b.classList.add('mine'); const L = 'ABCD'[i]; done(ok, (ck.type === 'predict' ? (ck.reveal || '') : (ok ? '对。' : '不是这个。') + ((ck.fb && (ck.fb[L] || (ok ? ck.fb.correct || ck.fb.ok : ck.fb.no))) || ''))); } }); box.appendChild(b); }); el.appendChild(box);
    }
    el.appendChild(fb); return el;
  }

  /* ---------- 推导剧场 ---------- */
  function theater(root) {
    const id = root.dataset.deriv, d = D.deriv[id]; if (!d) { root.textContent = '缺少推导 ' + id; return; }
    root.className = 'th' + (root.classList.contains('wide') ? ' wide' : ''); root.id = 'th-' + id; root.innerHTML = '';
    const steps = h('div', { class: 'th-steps' }), dots = h('div', { class: 'dots', role: 'tablist', 'aria-label': '步骤' }), els = [], dbs = []; let cur = 0, timers = [];
    root.appendChild(h('div', { class: 'th-head' }, h('span', { class: 'sb-id', text: id }), h('h4', { text: d.title }), h('span', { class: 'sb-sub', text: '推导 · ' + d.steps.length + ' 步' + (d.sandbox ? ' · 联动 ' + d.sandbox : '') }), h('div', { class: 'gist', html: d.gist || '' })));
    d.steps.forEach((s, i) => {
      const extra = h('div', { class: 'extra' }), texEl = h('div', { class: 'tex', html: s.tex }), el = h('div', { class: 'st ' + (s.depth === 'detail' ? 'detail' : '') }, h('div', { class: 'no', text: String(i + 1).padStart(2, '0') }), h('div', null, texEl, h('p', { class: 'nar', html: s.nar + (s.mt.length ? '<span class="mtag">' + s.mt.map((t) => '<button class="badge" data-goto="' + t + '" title="分析方法 ' + t + '">' + t + '</button>').join('') + '</span>' : '') }), extra));
      if (s.why) extra.appendChild(h('details', { class: 'why' }, h('summary', { text: '为什么' }), h('div', { html: s.why })));
      s.approx.forEach((a) => extra.appendChild(h('div', { class: 'apx', html: '<b>' + a.id + '</b>' + (a.ref ? '沿用近似：' : '这一步丢掉了：') + a.drop + '<span class="cond">　成立条件：' + a.condition + '</span>' })));
      if (s.ck) {
        const key = id + '-' + s.id, al = ALIAS[key]; let node;
        if (s.ck.type === 'predict') { const veil = () => { texEl.style.filter = 'blur(7px)'; texEl.style.userSelect = 'none'; }, lift = () => { texEl.style.filter = ''; texEl.style.userSelect = ''; }; if (!(al && S.pred[al]) && S.mc[key] == null) veil(); node = renderCk(Object.assign({ h: true }, s.ck), key, () => { lift(); if (al) { S.pred[al] = S.pred[al] || { choice: '（在推导中作答）' }; S.save(); S.emit('pred', al); } }); node.insertBefore(h('div', { class: 'card-h', style: 'border:0;padding:0 0 8px;color:var(--c-ink3)', text: '思考预测' }), node.firstChild); node.appendChild(UI.btn('直接看答案', () => { lift(); node.querySelector('.fb').innerHTML = s.ck.reveal; }, 'sm ghost')); if (al) S.on('pred', (p) => { if (p === al) { lift(); node.querySelector('.fb').innerHTML = s.ck.reveal; } }); }
        else node = renderCk(s.ck, key);
        extra.appendChild(node);
      }
      el.addEventListener('click', (e) => { if (el.classList.contains('past') && !root.classList.contains('all') && !e.target.closest('button,summary,input')) go(i, true); });
      steps.appendChild(el); els.push(el);
      const db = h('button', { type: 'button', class: s.depth === 'detail' ? 'd' : '', role: 'tab', 'aria-label': '第 ' + (i + 1) + ' 步', onclick: () => { if (root.classList.contains('all')) { root.classList.remove('all'); bAll.textContent = '全部展开'; } go(i, true); } }); dots.appendChild(db); dbs.push(db);
    });
    root.appendChild(steps);
    if (d.recap && d.recap.length) root.appendChild(h('ul', { class: 'recap', html: d.recap.map((r) => '<li>' + r + '</li>').join('') }));
    const bPrev = UI.btn(UI.icon('arrow-left') + '上一步', () => go(cur - 1, true)), bNext = UI.btn('下一步' + UI.icon('arrow-right'), () => go(cur + 1, true), 'sm pri'), bAll = UI.btn('全部展开', () => { const on = root.classList.toggle('all'); bAll.textContent = on ? '逐步播放' : '全部展开'; syncFoot(); }, 'sm ghost'), cnt = h('span', { class: 'num' });
    root.appendChild(h('div', { class: 'th-foot' }, bPrev, bNext, cnt, dots, bAll));
    function syncFoot() {
      const isAll = root.classList.contains('all');
      const last = d.steps.length - 1;
      dbs.forEach((b, j) => {
        b.classList.toggle('on', isAll ? j === last : j === cur);
        b.classList.toggle('done', isAll ? j < last : j < cur);
      });
      bPrev.disabled = isAll || cur === 0;
      bNext.disabled = isAll || cur === last;
      bNext.innerHTML = (isAll || cur === last) ? '✓ 已看完' : ('下一步' + UI.icon('arrow-right'));
      cnt.textContent = (isAll ? d.steps.length : (cur + 1)) + ' / ' + d.steps.length;
      root.classList.toggle('end', isAll || cur === last);
    }
    function drive(s) {
      timers.forEach(clearTimeout); timers = []; const sb = d.sandbox && UI.findSB(d.sandbox, root); if (!sb) return;
      if (s.state) sb.set(Object.assign({}, s.state)); if (s.focus && sb.focus) sb.focus(s.focus);
      if (s.seq) { let t = 0; s.seq.forEach((q) => { const o = Object.assign({}, q), hold = o.hold_ms || 1500; delete o.hold_ms; timers.push(setTimeout(() => sb.set(o), t)); t += hold; }); }
    }
    function go(i, user) {
      cur = Math.max(0, Math.min(d.steps.length - 1, i));
      els.forEach((e, j) => { e.classList.toggle('past', j < cur); e.classList.toggle('cur', j === cur); e.classList.toggle('future', j > cur); });
      syncFoot();
      if (user) { drive(d.steps[cur]); const r = els[cur].getBoundingClientRect(); if (r.bottom > window.innerHeight - 40 || r.top < 60) els[cur].scrollIntoView({ block: 'nearest', behavior: UI.reduced() ? 'auto' : 'smooth' }); }
    }
    go(0, false);
  }

  /* ---------- 预测卡 ---------- */
  function predict(root) {
    const id = root.dataset.predict, p = (D.predict || {})[id]; if (!p) { root.textContent = '缺少预测 ' + id; return; }
    root.className = 'card predict'; root.id = 'p-' + id; root.innerHTML = ''; root.appendChild(h('div', { class: 'card-h' }, h('span', { class: 'tag', text: id }), '迁移练习 · 换一组条件'));
    const b = h('div', { class: 'card-b' }); root.appendChild(b); b.appendChild(h('p', { class: 'q', html: p.prompt }));
    const rev = h('div'); let btns = [];
    const mark = (choice, quiet) => {
      const ans = p.answer, same = (a) => JSON.stringify(a) === JSON.stringify(ans); btns.forEach((x) => { x.el.disabled = true; if (same(x.v)) x.el.classList.add('right'); if (JSON.stringify(x.v) === JSON.stringify(choice)) { x.el.classList.add('mine'); if (!same(x.v)) x.el.classList.add('wrong'); } });
      const lab = (v) => Array.isArray(v) ? v.join(' · ') : v; rev.innerHTML = ''; rev.appendChild(h('div', { class: 'reveal' }, h('div', null, h('span', { class: 'lb', text: '你的预测' }), h('span', { html: choice == null ? '（跳过）' : lab(choice) })), h('div', null, h('span', { class: 'lb', text: '实际结果' }), h('span', { html: lab(ans) })), h('div', { class: 'ex', html: p.reveal })));
      if (p.show && !quiet) { const sb = UI.findSB(p.show.sb, root); if (sb) { sb.set(Object.assign({}, p.show.state)); rev.appendChild(h('p', { class: 'skipline', html: UI.icon('arrow-down') + '下面的 ' + p.show.sb + ' 已切到这个状态，去看一眼。' })); } }
      if (!quiet) { S.pred[id] = { choice }; S.save(); S.emit('pred', id); }
    };
    if (p.matrix) {
      const m = p.matrix, g = h('div', { class: 'matrix', style: '--cols:' + m.cols.length }); g.appendChild(h('span')); m.cols.forEach((c2) => g.appendChild(h('span', { class: 'hd', html: c2 })));
      m.rows.forEach((r) => { g.appendChild(h('span', { class: 'rh', html: r })); m.cols.forEach((c2) => { const v = [stripTags(r), stripTags(c2)], el = h('button', { type: 'button', text: '选这个', 'aria-label': v.join('，'), onclick: () => mark(v) }); btns.push({ el, v }); g.appendChild(el); }); }); b.appendChild(g);
    } else { const box = h('div', { class: 'opts h' }); p.options.forEach((o) => { const v = stripTags(o), el = h('button', { type: 'button', html: o, onclick: () => mark(v) }); btns.push({ el, v }); box.appendChild(el); }); b.appendChild(box); }
    b.appendChild(rev); const skip = UI.btn('跳过，直接看结果', () => mark(null), 'sm ghost'); skip.style.marginTop = '8px'; b.appendChild(skip);
    if (S.pred[id]) { mark(S.pred[id].choice, true); skip.remove(); } else S.on('pred', (q) => { if (q === id && S.pred[id]) { mark(S.pred[id].choice, true); skip.remove(); } });
  }

  /* ---------- 门控 ---------- */
  const CHECK = {
    G1(sb) { const s = sb.get(), lv = K.dB20(Math.abs(Math.cos(K.rad(s.beta - 180 * s.d) / 2)) + 1e-12), pk = (() => { const u = -s.beta / (360 * s.d); return Math.abs(u) <= 1 ? K.deg(Math.asin(u)) : null; })(); return { ok: s.N === 2 && Math.abs(s.d - 0.5) < 1e-6 && lv <= -30, pills: ['−30° 方向电平 ' + f2(Math.max(lv, -99), 1) + ' dB', '目标 ≤ −30 dB', '主瓣方向 ' + (pk == null ? '—' : f2(pk, 0) + '°')] }; },
    G2(sb) { const m = sb.metrics(), s = sb.get(); return { ok: s.N > 2 && m.afNorm < 0.01, pills: ['|AF| / N = ' + f2(m.afNorm, 3), '目标 < 0.01', 'ψ = ' + f2(m.psiCursorDeg, 1) + '°'] }; },
    G3(sb) { const r = sb.result(), back = K.dB20(r.mt.grid[0] / r.mt.peak), pk = r.mt.thetaPeak; return { ok: pk >= 88 && back <= -20, pills: ['主瓣方向 ' + f2(pk, 1) + '°（目标 +90°）', '−90° 方向 ' + f2(Math.max(back, -99), 1) + ' dB（目标 ≤ −20）'] }; },
    G4(sb) { const s = sb.get(), r = sb.result(); return { ok: s.d >= 0.56 && s.d < 0.586 && r.gl.length === 0 && Math.abs(s.theta0 - 45) < 0.6, pills: ['d/λ = ' + f2(s.d, 3) + '（目标 0.56 – 0.586）', r.gl.length ? '栅瓣已进入' : '栅瓣峰值在可见区外'] }; },
    G5(sb) { const r = sb.result(); return { ok: r.manual && r.mt.sllDb <= -20 && r.mt.hpbw <= 7.5, pills: ['最高副瓣 ' + f2(r.mt.sllDb, 1) + ' dB（目标 ≤ −20）', 'HPBW ' + f2(r.mt.hpbw, 2) + '°（目标 ≤ 7.5°）', r.manual ? '手动拖出' : '请用手拖柱子，不要点预设'] }; }
  };
  function gate(root) {
    const id = root.dataset.gate, g = (D.gates || {})[id]; if (!g) { root.textContent = '缺少预测项 ' + id; return; }
    root.className = 'card gate'; root.id = 'g-' + id; root.innerHTML = ''; const tagTxt = h('span', { text: '交互练习 · 完成后可继续阅读' }); root.appendChild(h('div', { class: 'card-h' }, h('span', { class: 'tag', text: id }), tagTxt));
    const b = h('div', { class: 'card-b' }); root.appendChild(b); b.appendChild(h('p', { class: 'q', html: '<strong>' + g.title + '</strong>　' + g.task }));
    const live = h('div', { class: 'live' }), hints = h('div'), pass = h('p', { class: 'passmsg' }); let active = false, hi = 0, held = 0;
    const sbOf = () => UI.findSB(g.sb, root);
    const start = UI.btn(S.gates[id] ? '再做一次' : '开始挑战', () => { const sb = sbOf(); if (!sb) return; active = true; sb.set(JSON.parse(JSON.stringify(g.state))); if (sb.lock) sb.lock(g.allow || null); if (sb.mark && g.mark) sb.mark(g.mark); root.classList.remove('pass'); pass.innerHTML = ''; evalNow(); sb.root.scrollIntoView({ block: 'center', behavior: UI.reduced() ? 'auto' : 'smooth' }); }, 'sm pri');
    const hintB = UI.btn('给点提示', () => { if (hi < g.hints.length) { hints.appendChild(h('p', { class: 'hint', html: g.hints[hi++] })); if (hi >= g.hints.length) hintB.disabled = true; } }, 'sm');
    const quit = UI.btn('解除锁定', () => { active = false; const sb = sbOf(); if (sb) { sb.lock && sb.lock(null); sb.mark && sb.mark(null); } live.innerHTML = ''; }, 'sm ghost');
    b.appendChild(h('div', { class: 'row' }, start, hintB, quit)); b.appendChild(live); b.appendChild(hints); b.appendChild(pass);
    function done(quiet) { root.classList.add('pass'); tagTxt.textContent = '已通过'; pass.innerHTML = g.pass; start.textContent = '再做一次'; if (!quiet) { S.gates[id] = 1; S.save(); S.emit('gate', id); const sb = sbOf(); if (sb) { UI.flash(sb.root); sb.lock && sb.lock(null); if (sb.canvas) UI.snap(id, sb.canvas); } active = false; } }
    function evalNow() { const sb = sbOf(); if (!sb || !active) return; let r; try { r = CHECK[id](sb); } catch (e) { return; } live.innerHTML = r.pills.map((p, i) => '<span class="pill ' + (r.ok ? 'ok' : '') + '">' + p + '</span>').join(''); if (r.ok) { if (!held) held = setTimeout(() => { held = 0; try { if (active && CHECK[id](sbOf()).ok) done(); } catch (e) { /* */ } }, g.hold || 350); } else if (held) { clearTimeout(held); held = 0; } }
    S.on('sb', (api) => { if (active && api.id === g.sb && api === sbOf()) evalNow(); });
    if (S.gates[id]) done(true);
  }

  /* ---------- 微检 / 误解卡 ---------- */
  function mcs(root) {
    const sec = root.dataset.mc, list = (D.mc || {})[sec] || []; root.className = 'card mc'; root.innerHTML = ''; root.appendChild(h('div', { class: 'card-h' }, h('span', { class: 'tag', text: '自测' }), '快速概念检验'));
    const b = h('div', { class: 'card-b mcs' }); root.appendChild(b); list.forEach((q) => { const ck = renderCk(q, q.id); ck.firstChild.insertAdjacentHTML('afterbegin', '<span class="num" style="color:var(--c-ink3);margin-right:8px">' + q.id + '</span>'); b.appendChild(ck); });
  }
  function miscon(root) {
    const id = root.dataset.miscon, m = (D.miscon || {})[id]; if (!m) { root.textContent = '缺少 ' + id; return; }
    root.className = 'card miscon'; root.innerHTML = ''; root.appendChild(h('div', { class: 'card-h' }, h('span', { class: 'tag', text: id }), '你可能以为……'));
    const b = h('div', { class: 'card-b' }); root.appendChild(b); b.appendChild(h('p', { class: 'myth', html: '"' + m.myth + '"' })); b.appendChild(h('p', { class: 'truth', html: m.truth }));
    if (m.try) b.appendChild(h('div', { class: 'try' }, UI.btn(m.try.label, () => { const sb = UI.findSB(m.try.sb, root); if (sb) { sb.set(JSON.parse(JSON.stringify(m.try.state))); sb.root.scrollIntoView({ block: 'center', behavior: UI.reduced() ? 'auto' : 'smooth' }); UI.flash(sb.root); } })));
  }

  /* ---------- 方法徽标、时间线、方法卡 ---------- */
  function badges() {
    $$('[data-badge]').forEach((el) => { const t = el.dataset.badge, m = D.methods.find((x) => x.id === t), sec = el.closest('.sec'); el.className = 'badgewrap'; el.innerHTML = ''; el.appendChild(h('button', { class: 'badge', type: 'button', 'data-goto': t, title: m ? m.name : t, text: t })); el.appendChild(h('span', { html: (el.dataset.cap || (m ? m.name : '')).replace(/。$/, '') })); el.dataset.sec = sec ? sec.dataset.n : ''; });
    document.addEventListener('click', (e) => { const b = e.target.closest('[data-goto]'); if (!b) return; const t = b.dataset.goto, card = $('#mc-' + t), wrap = b.closest('[data-badge]'); if (wrap) { S.badges[t + '@' + wrap.dataset.sec] = 1; S.save(); S.emit('badge'); } if (card) { card.parentElement?.closest('details')?.setAttribute('open', ''); card.open = true; card.scrollIntoView({ block: 'center', behavior: UI.reduced() ? 'auto' : 'smooth' }); UI.flash(card); } });
  }
  function timeline(root) {
    const secs = ['5.1', '5.2', '5.3', '5.4', '5.5', '5.6', '5.7', '5.8', '5.9', '5.10', '5.11'], uses = {}; $$('[data-badge]').forEach((el, i) => { el.id = el.id || 'bd-' + i; (uses[el.dataset.badge + '@' + el.dataset.sec] = uses[el.dataset.badge + '@' + el.dataset.sec] || []).push(el.id); });
    root.className = 'timeline wide'; const g = h('div', { class: 'tl-grid' }); root.innerHTML = ''; root.appendChild(g);
    const paint = () => { g.innerHTML = ''; g.appendChild(h('span', { class: 'h', text: '' })); secs.forEach((s) => g.appendChild(h('span', { class: 'h', text: s }))); D.methods.forEach((m) => { g.appendChild(h('span', { class: 'nm', html: '<b>' + m.id + '</b>' + m.name })); secs.forEach((s) => { const u = uses[m.id + '@' + s], c2 = h('span', { class: 'c' }); if (u) c2.appendChild(h('a', { href: '#' + u[0], class: S.badges[m.id + '@' + s] ? 'seen' : '', title: m.name + ' · ' + s + ' 节', 'aria-label': m.id + ' 出现在 ' + s })); g.appendChild(c2); }); }); };
    paint(); S.on('badge', paint); const n = Object.keys(uses).length; const cnt = $('#badge-count'); if (cnt) cnt.textContent = n;
  }
  function methodCards(root) {
    root.innerHTML = ''; const SNAP = { T1: ['G1', 'G2'], T2: [], T3: ['G3', 'G4'], T4: ['G4'], T5: [], T6: ['G5'], T7: ['G5', 'G1'], T8: [] };
    D.methods.forEach((m) => {
      const th = h('div', { class: 'thumbs' }), used = h('div', { class: 'used' }, h('span', { class: 'lb', text: '你在这一章里是这样用的' }), h('div', { html: m.here }), th);
      const paint = () => { th.innerHTML = ''; (SNAP[m.id] || []).forEach((g) => { if (S.snaps[g]) th.appendChild(h('img', { src: S.snaps[g], alt: '你通过 ' + g + ' 时的仿真实验画面', title: '你通过 ' + g + ' 时的画面' })); }); }; paint(); S.on('snap', paint);
      const card = h('details', { class: 'mcard', id: 'mc-' + m.id }, h('summary', null, h('span', { class: 'badge', text: m.id }), h('div', null, h('h4', { text: m.name }), h('p', { html: m.one })), h('span', { class: 'tg', text: '展开' })),
        h('div', { class: 'mb' }, used, h('div', null, h('span', { class: 'lb', text: '抽掉天线之后，它是什么' }), h('div', { class: 'abs', html: m.abs })), h('div', { class: 'else' }, h('span', { class: 'lb', text: '在别处它长这样' }), h('ol', { html: m.else.map((e) => '<li>' + e + '</li>').join('') })), h('div', { class: 'fail' }, h('span', { class: 'lb', text: '它什么时候会骗你' }), h('div', { html: m.fail }))));
      root.appendChild(card);
    });
    if (root.firstChild) root.firstChild.open = true;
  }

  /* ---------- 翻译门 G6 ---------- */
  function tgate(root) {
    const T = D.tgate; root.className = 'card gate'; root.id = 'g-G6'; root.innerHTML = ''; const tagTxt = h('span', { text: '翻译门 · 把阵列术语配到另外两门语言里' }); root.appendChild(h('div', { class: 'card-h' }, h('span', { class: 'tag', text: 'G6' }), tagTxt));
    const b = h('div', { class: 'card-b' }); root.appendChild(b); b.appendChild(h('p', { class: 'q', html: T.task })); const msg = h('p', { class: 'passmsg' }); let sel = null, done = { fir: {}, gr: {} };
    const colA = h('div', { class: 'col' }, h('b', { text: '天线阵（先点这里的一项）' })), colF = h('div', { class: 'col' }, h('b', { text: '数字滤波器' })), colG = h('div', { class: 'col' }, h('b', { text: '衍射光栅' })), aB = {};
    T.terms.forEach((t) => { const x = h('button', { type: 'button', text: t.a, onclick: () => { sel = t; $$('button', colA).forEach((q) => q.classList.remove('sel')); x.classList.add('sel'); } }); aB[t.a] = x; colA.appendChild(x); });
    const shuffle = (arr, seed) => { const r = K.mulberry32(seed), a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1));[a[i], a[j]] = [a[j], a[i]]; } return a; };
    const mk = (col, key, seed) => shuffle(T.terms, seed).forEach((t) => { const x = h('button', { type: 'button', text: t[key], onclick: () => { if (!sel || x.classList.contains('ok')) return; if (sel[key] === t[key]) { x.classList.add('ok'); x.textContent = t[key] + ' ← ' + sel.a; done[key][sel.a] = 1; check(); } else { x.classList.add('no'); setTimeout(() => x.classList.remove('no'), 400); msg.innerHTML = '<span style="color:var(--c-grating)">' + sel.a + '</span> 在求和 Σaₙe^{jnψ} 里扮演的角色是：' + sel.role + '。再找找。'; } } }); col.appendChild(x); });
    mk(colF, 'fir', 11); mk(colG, 'gr', 23); b.appendChild(h('div', { class: 'tgate' }, colA, colF, colG)); b.appendChild(msg);
    function check() { const n = Object.keys(done.fir).length + Object.keys(done.gr).length; if (n >= 2 * T.terms.length) { root.classList.add('pass'); tagTxt.textContent = '已通过'; msg.innerHTML = T.pass; S.gates.G6 = 1; S.save(); S.emit('gate', 'G6'); } else msg.innerHTML = '已配对 ' + n + ' / ' + (2 * T.terms.length); }
  }

  /* ---------- 迁移挑战：点开看答案 ---------- */
  function xq() { $$('.xq li').forEach((li) => { const a = li.querySelector('.ans'); if (!a) return; const b = UI.btn('看参考答案', () => { li.classList.toggle('open'); b.textContent = li.classList.contains('open') ? '收起' : '看参考答案'; }, 'sm ghost'); li.insertBefore(b, a); }); $$('[data-sbset]').forEach((b) => b.addEventListener('click', () => { const o = JSON.parse(b.dataset.sbset), sb = UI.findSB(o.sb, b); if (sb) { sb.root.closest('details')?.setAttribute('open', ''); sb.set(o.state); sb.root.scrollIntoView({ block: 'center', behavior: UI.reduced() ? 'auto' : 'smooth' }); UI.flash(sb.root); } })); }

  /* ---------- 六个数字 / 复习卡 ---------- */
  function idcard(root) { root.className = 'idcard wide'; root.innerHTML = ''; const r = K.evalLinear({ N: 16, d: 0.5 }), r60 = K.evalLinear({ N: 16, d: 0.5, theta0: 60 }); [['半功率波束宽度', f2(r.mt.hpbw, 2) + '°'], ['第一零点', '±' + f2(K.deg(Math.asin(r.mt.uNull[1])), 2) + '°'], ['第一副瓣', f2(r.mt.sllDb, 2) + ' dB'], ['方向性系数', f2(r.D, 0) + ' = ' + f2(r.DdBi, 2) + ' dBi'], ['远场起点 2L²/λ', f2(K.farFieldDistance(8), 0) + ' λ'], ['扫到 60° 时的 HPBW', f2(r60.mt.hpbw, 2) + '°']].forEach((x) => { const b = h('button', { type: 'button', class: 'hid', 'aria-label': x[0] + '，点击显示或遮挡' }, h('span', { class: 'k', text: x[0] }), h('span', { class: 'v', text: x[1] })); b.addEventListener('click', () => b.classList.toggle('hid')); root.appendChild(b); }); }
  function srs(root) { root.className = 'srs wide'; root.innerHTML = ''; D.srs.forEach((c2) => { const b = h('button', { type: 'button' }, h('span', { class: 'id', text: c2.id + ' · 点击翻面' }), h('span', { class: 'f', html: c2.f }), h('span', { class: 'b', html: c2.b })); b.addEventListener('click', () => b.classList.toggle('flip')); root.appendChild(b); }); }

  /* ---------- 知识图谱 ---------- */
  function kg(root) {
    const POS = {
      'pre.phasor': [250, 44], 'pre.geoseries': [360, 44], 'ext.regions': [120, 44], 'ext.dipole': [96, 238], 'ext.beamwidth': [140, 356], 'ext.directivity': [820, 44], 'ext.ae': [470, 440],
      'c.farfield': [120, 120], 'c.pathdiff': [250, 120], 'c.af2': [250, 190], 'c.patmult': [150, 280], 'c.afN': [300, 260], 'c.lobes': [300, 340],
      'c.visible': [540, 190], 'c.dtft': [690, 132], 'c.endfire': [440, 270], 'c.scan': [560, 280], 'c.grating': [690, 250], 'c.planar': [560, 420], 'c.lattice': [690, 400], 'c.scanloss': [400, 380],
      'c.directivityArr': [860, 150], 'c.taper': [900, 240], 'c.cheb': [820, 320], 'c.taylor': [910, 320], 'c.schelkunoff': [1000, 290], 'c.quant': [800, 420], 'c.errors': [890, 410], 'c.squint': [760, 340], 'c.coupling': [240, 430], 'c.nullsteer': [1000, 400], 'c.designflow': [940, 480], 'c.isomorph': [650, 500],
      't.T1': [52, 172], 't.T2': [70, 300], 't.T3': [430, 96], 't.T4': [620, 60], 't.T5': [1010, 96], 't.T6': [1046, 345], 't.T7': [1056, 250], 't.T8': [92, 430],
      'app.linkbudget': [1000, 170], 'app.radar': [470, 560], 'app.5g': [570, 560], 'app.satcom': [670, 590], 'fr.dbf': [370, 520], 'fr.ris': [760, 520],
      'fwd.ch06.ftpair': [800, 96], 'fwd.ch06.ruze': [900, 560], 'fwd.ch08.mvdr': [1050, 470], 'fwd.ch08.coupling': [150, 520], 'fwd.ch08.nfff': [270, 590], 'fwd.ch12.rayleigh': [176, 218]
    };
    const W = 1124, H = 630, NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg'); svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H); svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', '本章知识图谱');
    root.className = 'kg wide'; root.innerHTML = ''; root.appendChild(svg); const info = h('div', { class: 'info', html: '<b>把鼠标放到节点上</b>：看它从哪来、通向哪。点概念节点可跳回对应小节；菱形节点代表八种核心分析方法。' }); root.appendChild(info);
    root.appendChild(h('div', { class: 'lg', html: '<span><i class="r"></i>概念</span><span><i class="d"></i>分析方法</span><span><i></i>外部 / 去向</span>' }));
    const E = (t, a) => { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); return e; }, gE = E('g', {}), gN = E('g', {}); svg.appendChild(gE); svg.appendChild(gN);
    const byId = {}; D.kg.nodes.forEach((n) => { byId[n.id] = n; }); const TN = { prereq: '先修', derives: '推出', explains: '解释', tradeoff: '权衡', applies: '应用于', analogy: '类比', forward: '通向', exemplifies: '用到' };
    const lineOf = (n) => { const s = parseFloat((n.section || '').replace('5.', '')); if (!n.section) return 0; if (n.section === '5.13') return 0; return s <= 3 ? 1 : (s <= 6 || s === 9) ? 2 : 3; };
    function paint() {
      const c = UI.C(), LC = [c.ink2, c.phase, c.geom, c.beam]; gE.innerHTML = ''; gN.innerHTML = ''; const lines = [];
      D.kg.edges.forEach((e) => { const a = POS[e.from], b = POS[e.to]; if (!a || !b) return; const ex = e.type === 'exemplifies', l = E('line', { x1: a[0], y1: a[1], x2: b[0], y2: b[1], stroke: ex ? c.ink3 : e.type === 'tradeoff' ? c.hfield : c.ink2, 'stroke-width': ex ? 0.8 : 1.1, 'stroke-opacity': ex ? 0.13 : 0.34, 'stroke-dasharray': ex ? '2 3' : (e.type === 'analogy' || e.type === 'forward') ? '5 3' : '' }); l._e = e; gE.appendChild(l); lines.push(l); });
      D.kg.nodes.forEach((n) => {
        const p = POS[n.id]; if (!p) return; const g = E('g', { transform: 'translate(' + p[0] + ',' + p[1] + ')', tabindex: '0', style: 'cursor:pointer;outline:none' }), isT = n.type === 'method_tool', isC = n.id.indexOf('c.') === 0, col = isT ? c.ink : isC ? LC[lineOf(n)] : c.ink3;
        if (isT) { g.appendChild(E('rect', { x: -8, y: -8, width: 16, height: 16, transform: 'rotate(45)', fill: c.panel, stroke: col, 'stroke-width': 1.6 })); }
        else if (isC) g.appendChild(E('circle', { r: 6.5, fill: UI.a(col, 0.18), stroke: col, 'stroke-width': 1.8 })); else g.appendChild(E('rect', { x: -5, y: -5, width: 10, height: 10, fill: c.panel, stroke: col, 'stroke-width': 1.3 }));
        const lab = n.label.replace(/^T\d /, ''), tx = E('text', { y: isT ? 24 : 20, 'text-anchor': 'middle', 'font-size': isC || isT ? 11.5 : 10.5, fill: isC || isT ? c.ink : c.ink3, 'font-weight': isT ? 600 : 400, 'paint-order': 'stroke', stroke: c.panel, 'stroke-width': 3 }); tx.textContent = isT ? n.id.slice(2) + ' ' + lab : lab; g.appendChild(tx);
        const on = () => { const rel = D.kg.edges.filter((e) => e.from === n.id || e.to === n.id); lines.forEach((l) => { const hit = l._e.from === n.id || l._e.to === n.id; l.setAttribute('stroke-opacity', hit ? 0.95 : 0.08); l.setAttribute('stroke-width', hit ? 1.8 : 0.8); }); info.innerHTML = '<b>' + n.label + '</b>' + (n.section ? '　<span class="num">' + n.section + '</span>' : '') + (n.ref ? '　<span class="num">→ ' + n.ref + '</span>' : '') + '<br>' + rel.slice(0, 7).map((e) => e.from === n.id ? TN[e.type] + ' → ' + (byId[e.to] || {}).label : (byId[e.from] || {}).label + ' ' + TN[e.type] + ' →').map((s, i) => s + (rel[i].note ? '<span style="color:var(--c-ink3)">（' + rel[i].note + '）</span>' : '')).join('<br>'); };
        g.addEventListener('mouseenter', on); g.addEventListener('focus', on); g.addEventListener('mouseleave', () => lines.forEach((l) => { const ex = l._e.type === 'exemplifies'; l.setAttribute('stroke-opacity', ex ? 0.13 : 0.34); l.setAttribute('stroke-width', ex ? 0.8 : 1.1); }));
        g.addEventListener('click', () => { if (isT) { const card = $('#mc-' + n.id.slice(2)); if (card) { card.parentElement?.closest('details')?.setAttribute('open', ''); card.open = true; card.scrollIntoView({ block: 'center' }); } } else if (n.section) { const s = $('#s' + n.section.replace('.', '-')); if (s) s.scrollIntoView(); } });
        gN.appendChild(g);
      });
    }
    paint(); UI.onTheme(paint);
  }

  /* ---------- 工作坊与通关挑战（与同节的 S5 联动） ---------- */
  function workshop(root) {
    const W = D.workshop, sbOf = () => UI.findSB('S5', root); root.className = 'ws wide'; root.innerHTML = '';
    const tabs = h('div', { class: 'tabs', role: 'tablist' }), brief = h('div', { class: 'ws-brief' }), nodes = h('div', { class: 'ws-nodes' }), chk = h('div', { class: 'ws-check' }), note = h('div', { class: 'ws-note' }); let cur;
    W.forEach((w) => { const b = h('button', { type: 'button', role: 'tab', text: w.id + '　' + w.name, onclick: () => pick(w) }); b._w = w; tabs.appendChild(b); });
    root.appendChild(tabs); root.appendChild(brief); root.appendChild(nodes); root.appendChild(chk); root.appendChild(note);
    ['拆指标|哪些是刚性的，哪些可以商量', '定波长与扫描范围|严格制约阵元间距', '定间距与栅格|先过栅瓣这一关', '倒推口径与阵元数|由增益或波束宽度', '加权与器件预算|副瓣、位数、带宽、零陷', '指标核验与终审|综合权衡各项性能代价'].forEach((s, i) => { const p = s.split('|'); nodes.appendChild(h('div', null, h('span', { class: 'n', text: '节点 ' + (i + 1) }), h('b', { text: p[0] }), p[1])); });
    const lvl = (r, th) => K.dB20(K.afAbs(r.w, r.x, Math.sin(K.rad(th))) / r.mt.peak);
    const levelText = value => (value < -120 ? '< −120' : f2(value, 1)) + ' dB';
    const JUDGE = {
      C1(s, r) { const a = lvl(r, -20), b = lvl(r, 45), rows = [['主瓣指向 +15°（±0.5°）', f2(r.mt.thetaPeak, 2) + '°', Math.abs(r.mt.thetaPeak - 15) <= 0.5], ['HPBW ≤ 8°', f2(r.mt.hpbw, 2) + '°', r.mt.hpbw <= 8], ['−20° 方向 ≤ −35 dB', levelText(a), a <= -35], ['+45° 方向 ≤ −35 dB', levelText(b), b <= -35], ['阵元数 8–24', String(s.N), s.N >= 8 && s.N <= 24]]; return { rows, score: 70 + 30 * (1 - (s.N - 8) / 16) }; },
      C2(s, r) { const gl = r.mt.grating.reduce((m, g) => Math.max(m, g.levelDb), -99), worst = Math.max(r.mt.sllDb, gl), rows = [['主瓣指向 +55°（±1°）', f2(r.mt.thetaPeak, 2) + '°', Math.abs(r.mt.thetaPeak - 55) <= 1], ['HPBW ≤ 10°', f2(r.mt.hpbw, 2) + '°', r.mt.hpbw <= 10 && !r.mt.clipped], ['主瓣以外所有峰 ≤ −12 dB', f2(worst, 2) + ' dB', worst <= -12], ['N 8–32，d/λ 0.3–1.0', s.N + '，' + f2(s.d, 3), s.N >= 8 && s.N <= 32 && s.d >= 0.3 && s.d <= 1]]; return { rows, score: 70 + 30 * Math.max(0, 1 - (s.N * s.d - 8) / 12) }; },
      C3(s, r) { let mx = 0; const g = r.mt.grid, M = g.length, u12 = Math.sin(K.rad(12)); for (let k = 0; k < M; k++) { const u = -1 + 2 * k / (M - 1); if (Math.abs(u) >= u12 && g[k] > mx) mx = g[k]; } const m = K.dB20(mx / r.mt.peak), rows = [['边射（主瓣在 0° ± 0.2°）', f2(r.mt.thetaPeak, 2) + '°', Math.abs(r.mt.thetaPeak) <= 0.2], ['HPBW ≤ 8.5°', f2(r.mt.hpbw, 2) + '°', r.mt.hpbw <= 8.5], ['|θ| ≥ 12° 内全部 ≤ −30 dB', f2(m, 2) + ' dB', m <= -30], ['阵元数 8–24', String(s.N), s.N >= 8 && s.N <= 24]]; return { rows, score: 65 + 20 * r.etaT + 15 * (1 - (s.N - 12) / 12) }; },
      W2(s, r) { const a = lvl(r, -25), rows = [['阵元数 ≤ 16', String(s.N), s.N <= 16], ['主瓣指向在 ±30° 内', f2(r.mt.thetaPeak, 1) + '°', Math.abs(r.mt.thetaPeak) <= 30.5], ['−25° 干扰方向 ≤ −25 dB', levelText(a), a <= -25], ['最高副瓣 ≤ −25 dB', f2(r.mt.sllDb, 2) + ' dB', r.mt.sllDb <= -25], ['无栅瓣（扫到 30°）', 'd/λ = ' + f2(s.d, 3), s.d < K.dMax(30).center], ['主瓣没有被零陷推偏（≤ 0.5°）', f2(r.mt.thetaPeak - s.theta0, 2) + '°', Math.abs(r.mt.thetaPeak - s.theta0) <= 0.5]]; return { rows }; },
      W3(s, r) { const b0 = sbOf().review(), bw = K.instBandwidth(s.N * s.d, 45) * 100, rows = [['法向 HPBW ≤ 3.5°', b0.hpbw === null ? '未判定' : f2(b0.hpbw, 2) + '°', b0.hpbw !== null && b0.hpbw <= 3.5], ['最高副瓣 ≤ −35 dB（当前状态，含量化）', f2(r.mt.sllDb, 2) + ' dB', r.mt.sllDb <= -35], ['扫描 ±45° 无栅瓣', 'd/λ = ' + f2(s.d, 3) + '（上限 ' + f2(K.dMax(45).center, 3) + '）', s.d < K.dMax(45).center], ['45° 处瞬时带宽估算 ≥ ±2.5%', (s.ttd ? '真时延：不受限' : '±' + f2(bw, 2) + '%'), s.ttd || bw >= 2.5]]; return { rows }; }
    };
    function paint() {
      const sb = sbOf(); if (!sb || !cur || !JUDGE[cur.id]) { chk.innerHTML = ''; return; } const s = sb.get(), r = sb.result(); if (s.mode !== 'linear') { chk.innerHTML = '<p class="lockmsg" style="padding:8px 0">把上方主控台切回"线阵"模式，指标核验表才能正常工作。</p>'; return; }
      if (r.invalid) { chk.textContent = r.invalid; return; }
      if ((cur.id === 'W2' || cur.id === 'W3') && (r.nonuniform || r.sparse || s.f_ratio !== 1)) {
        chk.textContent = '本任务的栅瓣判据只适用于设计频率下的完整等距阵。请复位全部阵元，并把频率比调回 1。'; return;
      }
      const j = JUDGE[cur.id](s, r);
      if (r.tied) j.rows.push(['唯一主瓣', '存在多个近等高峰', false]);
      if (r.mt.clipped && ['C1', 'C3'].includes(cur.id)) j.rows.push(['半功率点', '可见区不完整', false]);
      const all = j.rows.every((x) => x[2]);
      chk.innerHTML = '<table><thead><tr><th>指标</th><th>当前设计（实时计算）</th><th></th></tr></thead><tbody>' + j.rows.map((x) => '<tr><td>' + x[0] + '</td><td class="v">' + x[1] + '</td><td class="' + (x[2] ? 'okc' : 'noc') + '">' + (x[2] ? UI.icon('check') + '达标' : UI.icon('x') + '未达标') + '</td></tr>').join('') + '</tbody></table>' + (j.score != null ? '<p style="margin:12px 0 0">' + (all ? '全部达标。得分 <span class="score">' + f2(Math.min(100, j.score), 0) + '</span> / 100　' + '<span class="grade">' + (j.score >= 90 ? '优' : j.score >= 80 ? '良' : '合格') + '</span>' : '<span style="color:var(--c-ink3)">全部达标后给出得分（阵元越少分越高）。</span>') + '</p>' : (all ? '<p style="margin:12px 0 0;color:var(--c-ok)">当前状态下全部达标。换几个扫描角再验一遍。</p>' : ''));
    }
    function pick(w) {
      const sb = sbOf();
      if (sb && w.state) sb.set({ ...JSON.parse(JSON.stringify(w.state)), task: w.id });
    }
    function syncWorkshop(sb) {
      const task = sb.get().task, w = W.find(item => item.id === task) || null;
      if (cur !== w) {
        cur = w;
        $$('button', tabs).forEach(b => b.setAttribute('aria-selected', String(b._w === w)));
        if (w) brief.innerHTML = '<h4>' + w.id + '　' + w.name + '</h4><div>' + w.brief + '</div>';
        else brief.textContent = '尚未选择工作坊任务。点上方任一题，会载入它的初始方案。若要保留当前设计，请先在 S5 点“留作对照”。';
        note.innerHTML = w?.note || '';
        note.style.display = w?.note ? '' : 'none';
        nodes.style.display = chk.style.display = w ? '' : 'none';
      }
      paint();
    }
    S.on('sb', api => { if (api === sbOf()) syncWorkshop(api); });
    if (sbOf()) syncWorkshop(sbOf());
  }

  /* ---------- 导航、顶栏、主题 ---------- */
  function nav() {
    const secs = $$('.sec[data-n]'), rail = $('.rail'), where = $('.topbar .where'), lines = $$('.lines span'), cap = $('.topbar .capsule');
    secs.forEach((s) => { const a = h('a', { href: '#' + s.id, 'data-l': s.dataset.line || '', title: s.dataset.n + ' ' + s.dataset.t }, h('i'), h('span', { text: s.dataset.n + '　' + s.dataset.t })); a._s = s; rail.appendChild(a); });
    const links = $$('a', rail); let curSec = null;
    function onScroll() { const y = window.innerHeight * 0.35; let cur = secs[0]; for (const s of secs) if (s.getBoundingClientRect().top <= y) cur = s; if (cur === curSec) return; curSec = cur; const i = secs.indexOf(cur); links.forEach((a, j) => { a.classList.toggle('on', j === i); a.classList.toggle('done', j < i); }); where.textContent = cur.dataset.n + '　' + cur.dataset.t; lines.forEach((l) => l.classList.toggle('on', (cur.dataset.line || '').indexOf(l.dataset.l) >= 0)); UI.curSec = cur; }
    window.addEventListener('scroll', onScroll, { passive: true }); onScroll();
    const capPaint = () => { cap.innerHTML = '<b>我的阵列</b>' + S.myLabel(); }; capPaint(); S.on('my', capPaint);
    $('#theme').addEventListener('click', () => { const r = document.documentElement, dark = UI.C().dark; r.setAttribute('data-theme', dark ? 'light' : 'dark'); });
    const q3 = () => { [['P4', 'q3a'], ['P6', 'q3b'], ['P9b', 'q3c']].forEach((x) => { const el = $('#' + x[1]); if (el && S.pred[x[0]]) { el.classList.add('got'); el.textContent = el.dataset.done; } }); }; q3(); S.on('pred', q3);
  }

  /* ---------- AI 副驾（需要页面的 sample 能力；没有时隐藏） ---------- */
  function copilot() {
    const fab = $('.ai-fab'), panel = $('.ai'); if (!fab || !panel) return; let sample = null, busy = false; const hist = [], log = $('.ai-log', panel), ta = $('textarea', panel), ctxEl = $('.ai-ctx', panel);
    const SYS = D.ai.system;
    function ctx() { const sec = UI.curSec, o = { section: sec ? sec.dataset.n + ' ' + sec.dataset.t : '', myArray: S.my, probeThetaDeg: S.probe, gatesPassed: Object.keys(S.gates), predictions: S.pred }; const sb = sec && UI.inst.find((a) => sec.contains(a.root) && a.metrics); if (sb) { o.sandbox = { id: sb.id, state: sb.get(), computedMetrics: sb.metrics() }; } return o; }
    const lin = (i) => { const r = K.evalLinear({ N: i.N, d: i.d_lambda, theta0: i.theta0_deg || 0, weight: i.weightType || 'uniform', sll: i.sll_db, nbar: i.nbar, P: i.quantBits, nulls: i.nullAnglesDeg, fRatio: i.fRatio, ttd: i.ttd }); return { peakThetaDeg: +r.mt.thetaPeak.toFixed(3), hpbwDeg: +r.mt.hpbw.toFixed(3), fnbwDeg: +(r.mt.fnbw || 0).toFixed(3), maxSllDb: +r.mt.sllDb.toFixed(2), directivityLinear: +r.D.toFixed(3), directivityDbi: +r.DdBi.toFixed(2), taperEfficiency: +r.etaT.toFixed(4), gratingLobes: r.mt.grating.filter((g) => g.peakInside).map((g) => ({ thetaDeg: +g.theta.toFixed(2), levelDb: +g.levelDb.toFixed(2) })), mainLobeFraction: +r.frac.main.toFixed(3), weightChangeNorm: r.nullInfo ? +r.nullInfo.change.toFixed(3) : undefined }; };
    const P = (o) => ({ type: 'object', properties: o });
    const tools = [
      { name: 'em_eval_linear', description: '计算线阵方向图指标（HPBW、副瓣、方向性系数、栅瓣等）。长度以波长计，角度以度计。', inputSchema: P({ N: { type: 'integer' }, d_lambda: { type: 'number' }, theta0_deg: { type: 'number' }, weightType: { type: 'string', enum: ['uniform', 'binomial', 'cosine', 'hann', 'cheb', 'taylor'] }, sll_db: { type: 'number' }, nbar: { type: 'integer' }, quantBits: { type: 'integer' }, nullAnglesDeg: { type: 'array', items: { type: 'number' } }, fRatio: { type: 'number' }, ttd: { type: 'boolean' } }), execute: (i) => lin(i) },
      { name: 'em_check_grating', description: '判断给定间距与最大扫描角下是否出现栅瓣，并给出间距上限。', inputSchema: P({ d_lambda: { type: 'number' }, thetaMax_deg: { type: 'number' }, N: { type: 'integer' } }), execute: (i) => { const m = K.dMax(i.thetaMax_deg, i.N || 16); return { hasGratingLobe: i.d_lambda >= m.center, dMaxCenter_lambda: +m.center.toFixed(4), dMaxStrict_lambda: +m.strict.toFixed(4), margin_lambda: +(m.center - i.d_lambda).toFixed(4) }; } },
      { name: 'em_aperture_limit', description: '由频率与口径面积计算方向性系数上限 4πA/λ²，以及达到目标增益所需面积。', inputSchema: P({ freq_ghz: { type: 'number' }, area_m2: { type: 'number' }, targetGain_dbi: { type: 'number' }, eta_total: { type: 'number' } }), execute: (i) => { const lam = K.C0 / (i.freq_ghz * 1e9), Dm = 4 * Math.PI * i.area_m2 / (lam * lam), o = { wavelength_m: +lam.toFixed(5), Dmax_linear: +Dm.toFixed(3), Dmax_dbi: +K.dB10(Dm).toFixed(2) }; if (i.targetGain_dbi != null) { const req = Math.pow(10, i.targetGain_dbi / 10) * lam * lam / (4 * Math.PI * (i.eta_total || 1)); o.requiredArea_m2 = +req.toFixed(4); o.feasible = i.area_m2 >= req; o.shortfall_db = +(i.targetGain_dbi - K.dB10(Dm * (i.eta_total || 1))).toFixed(2); } return o; } },
      { name: 'em_array_errstat', description: '随机幅相误差与失效造成的平均副瓣电平（理论值）。', inputSchema: P({ N: { type: 'integer' }, taperEfficiency: { type: 'number' }, sigmaA_db: { type: 'number' }, sigmaPhi_deg: { type: 'number' }, failPct: { type: 'number' } }), execute: (i) => ({ meanSllTheoryDb: +K.meanSidelobeDb(i.sigmaA_db || 0, i.sigmaPhi_deg || 0, (i.failPct || 0) / 100, i.taperEfficiency || 1, i.N).toFixed(2) }) },
      { name: 'em_array_squint', description: '移相器导向时的波束斜视与瞬时带宽估计。', inputSchema: P({ N: { type: 'integer' }, d_lambda: { type: 'number' }, theta0_deg: { type: 'number' }, fRatio: { type: 'number' } }), execute: (i) => { const p = K.squintAngle(i.theta0_deg, i.fRatio); return { peakThetaDeg: p == null ? null : +p.toFixed(3), squintDeg: p == null ? null : +(p - i.theta0_deg).toFixed(3), instBandwidthPct: +(K.instBandwidth(i.N * i.d_lambda, i.theta0_deg) * 100).toFixed(3) }; } },
      { name: 'em_array_isomorph', description: '把别的系统换算成等效阵列：光栅（pitch_um, wavelength_nm, incidenceDeg）、声学阵（soundSpeed, freq_hz, spacing_m, N）、干涉仪（baseline_m, wavelength_m, dishDiameter_m）、FIR 滤波器（fs_hz, taps, notchHz）。', inputSchema: P({ domain: { type: 'string', enum: ['grating', 'acoustic', 'interferometer', 'fir'] }, pitch_um: { type: 'number' }, wavelength_nm: { type: 'number' }, incidenceDeg: { type: 'number' }, soundSpeed: { type: 'number' }, freq_hz: { type: 'number' }, spacing_m: { type: 'number' }, N: { type: 'integer' }, baseline_m: { type: 'number' }, wavelength_m: { type: 'number' }, dishDiameter_m: { type: 'number' }, fs_hz: { type: 'number' }, taps: { type: 'integer' }, notchHz: { type: 'number' } }), execute: (i) => { if (i.domain === 'grating') { const r = i.pitch_um * 1000 / i.wavelength_nm; return { ratio: +r.toFixed(4), ordersDeg: K.gratingOrders(r, Math.sin(K.rad(i.incidenceDeg || 0))).map((o) => ({ m: o.m, deg: +o.theta.toFixed(2) })) }; } if (i.domain === 'acoustic') { const c0 = i.soundSpeed || 343, lam = c0 / i.freq_hz, o = { assumedSoundSpeed: c0, wavelengthM: +lam.toFixed(4), maxSpacingM: +(lam / 2).toFixed(4) }; if (i.spacing_m && i.N) { const r = K.evalLinear({ N: i.N, d: i.spacing_m / lam }); o.ratio = +(i.spacing_m / lam).toFixed(4); o.hpbwDeg = +r.mt.hpbw.toFixed(2); o.directivity = +r.D.toFixed(2); o.farFieldM = +(2 * Math.pow(i.N * i.spacing_m, 2) / lam).toFixed(2); } return o; } if (i.domain === 'interferometer') { const fr = i.wavelength_m / i.baseline_m, o = { ratio: +(i.baseline_m / i.wavelength_m).toFixed(1), fringeRad: fr, fringeArcsec: +(K.deg(fr) * 3600).toPrecision(4) }; if (i.dishDiameter_m) o.fringesInBeam = +((i.wavelength_m / i.dishDiameter_m) / fr).toFixed(1); return o; } const o = { bw3dbOverFs: +(K.evalLinear({ N: i.taps, d: 0.5 }).mt.hpbwU / 2).toFixed(4), firstNullOverFs: +(1 / i.taps).toFixed(5) }; if (i.notchHz) { o.notchPsiDeg = +(360 * i.notchHz / i.fs_hz).toFixed(2); o.equivalentArrayNullDeg = +K.deg(Math.asin(Math.min(1, 2 * i.notchHz / i.fs_hz))).toFixed(2); } return o; } },
      { name: 'em_set_sandbox_state', description: '把当前小节的沙盒设到指定状态，让学生自己看。sandboxId 如 S1、S3、S4、S5、S6、S8、S10；patchParams 用沙盒参数名（N、d、theta0、beta、weight、sll、P、nulls 等）。', inputSchema: P({ sandboxId: { type: 'string' }, patchParams: { type: 'object' }, reason: { type: 'string' } }), execute: (i) => { const sec = UI.curSec, sb = UI.findSB(i.sandboxId, sec); if (!sb) return { applied: false, error: '找不到沙盒 ' + i.sandboxId }; sb.set(i.patchParams || {}); UI.flash(sb.root); return { applied: true, computedMetrics: sb.metrics ? sb.metrics() : null }; } }
    ];
    function add(cls, txt) { const m = h('div', { class: 'ai-msg ' + cls }); m.textContent = txt; log.appendChild(m); log.scrollTop = log.scrollHeight; return m; }
    async function ask(q) {
      if (!sample || busy || !q.trim()) return; busy = true; ta.value = ''; add('u', q); const c0 = ctx(); ctxEl.textContent = '上下文：' + c0.section + (c0.sandbox ? ' · ' + c0.sandbox.id : '');
      hist.push({ role: 'user', content: (hist.length ? '' : SYS + '\n\n') + '【当前上下文】' + JSON.stringify(c0) + '\n\n【学生】' + q }); const out = add('a', '正在想…');
      try { const r = await sample(hist, { tools: tools.map((t) => ({ name: t.name, description: t.description, inputSchema: t.inputSchema, execute: async (i) => { add('t', '调用内核 ' + t.name); return t.execute(i || {}); } })), onText: (e) => { out.textContent = e.text; log.scrollTop = log.scrollHeight; }, cache: false }); out.textContent = r.text; hist.push({ role: 'assistant', content: r.text }); }
      catch (e) { hist.pop(); out.textContent = e && e.code === 'rate_limited' ? '请求太频繁了，稍等一会儿再问。' : e && e.code === 'not_granted' ? '没有获得调用 Claude 的许可，AI 副驾不可用。' : '这次没有成功（' + ((e && e.message) || '未知原因') + '）。'; }
      busy = false;
    }
    $('.ai-in button', panel).addEventListener('click', () => ask(ta.value)); ta.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); ask(ta.value); } });
    $$('.ai-sug button', panel).forEach((b) => b.addEventListener('click', () => ask(b.textContent)));
    $('button', fab).addEventListener('click', () => { panel.classList.add('open'); fab.style.display = 'none'; ta.focus(); }); $('.ai-h button', panel).addEventListener('click', () => { panel.classList.remove('open'); fab.style.display = ''; });
    $$('[data-ask]').forEach((b) => b.addEventListener('click', () => { if (!sample) return; panel.classList.add('open'); fab.style.display = 'none'; ask(b.dataset.ask); }));
    fab.style.display = 'none'; const off = () => { $$('[data-ask]').forEach((b) => { b.disabled = true; b.title = 'AI 副驾只在发布到 Claude 的页面里可用'; }); $$('.ai-only').forEach((e) => { e.style.display = 'none'; }); $$('.ai-off').forEach((e) => { e.style.display = ''; }); };
    let tries = 0; (function wait() { if (window.claude && window.claude.use) window.claude.use('sample').then((s) => { if (s) { sample = s; fab.style.display = ''; } else off(); }).catch(off); else if (++tries < 24) setTimeout(wait, 250); else off(); })();
  }

  /* ---------- 启动 ---------- */
  function boot() {
    $$('[data-sb]').forEach((el) => { try { UI.mount(el); } catch (e) { console.error('沙盒 ' + el.dataset.sb + ' 挂载失败', e); el.textContent = '仿真实验 ' + el.dataset.sb + ' 加载出错：' + e.message; } });
    const run = (sel, fn) => $$(sel).forEach((el) => { try { fn(el); } catch (e) { console.error(sel, e); } });
    run('[data-deriv]', theater); run('[data-predict]', predict); run('[data-gate]', gate); run('[data-mc]', mcs); run('[data-miscon]', miscon);
    try { badges(); } catch (e) { console.error(e); }
    run('[data-timeline]', timeline); run('[data-methods]', methodCards); run('[data-tgate]', tgate); run('[data-idcard]', idcard); run('[data-srs]', srs); run('[data-kg]', kg); run('[data-ws]', workshop);
    try { UI.icons(document); xq(); nav(); copilot(); } catch (e) { console.error(e); }
    document.documentElement.classList.add('ready');
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
