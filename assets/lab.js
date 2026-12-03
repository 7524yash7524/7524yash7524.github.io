(() => {
  'use strict';

  /* ---------- shared maths ---------- */
  function rng(seed) {
    let a = seed >>> 0;
    return () => {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function normalGen(u) {
    let spare = null;
    return () => {
      if (spare !== null) { const s = spare; spare = null; return s; }
      let x, y, r;
      do { x = 2 * u() - 1; y = 2 * u() - 1; r = x * x + y * y; } while (r === 0 || r >= 1);
      const f = Math.sqrt(-2 * Math.log(r) / r);
      spare = y * f; return x * f;
    };
  }
  function studentT(norm, u, df) {
    return () => {
      let chi = 0;
      for (let i = 0; i < df; i++) { const z = norm(); chi += z * z; }
      return norm() / Math.sqrt(chi / df) * Math.sqrt((df - 2) / df);
    };
  }
  function qnorm(p) {
    const a = [-39.69683028665376, 220.9460984245205, -275.9285104469687, 138.357751867269, -30.66479806614716, 2.506628277459239];
    const b = [-54.47609879822406, 161.5858368580409, -155.6989798598866, 66.80131188771972, -13.28068155288572];
    const c = [-0.007784894002430293, -0.3223964580411365, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783];
    const d = [0.007784695709041462, 0.3224671290700398, 2.445134137142996, 3.754408661907416];
    const pl = 0.02425;
    if (p < pl) { const q = Math.sqrt(-2 * Math.log(p)); return (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1); }
    if (p > 1 - pl) { const q = Math.sqrt(-2 * Math.log(1 - p)); return -(((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1); }
    const q = p - 0.5, r = q * q;
    return (((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q / (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1);
  }
  const dnorm = x => Math.exp(-0.5 * x * x) / Math.sqrt(2 * Math.PI);
  const mean = a => a.reduce((s, x) => s + x, 0) / a.length;
  const sd = a => { const m = mean(a); return Math.sqrt(a.reduce((s, x) => s + (x - m) ** 2, 0) / (a.length - 1)); };
  const quantileSorted = (s, p) => { const i = (s.length - 1) * p, lo = Math.floor(i), hi = Math.ceil(i); return s[lo] + (s[hi] - s[lo]) * (i - lo); };
  const Z80 = qnorm(0.9), Z50 = qnorm(0.75);
  const fmt = (x, d = 1) => Number.isFinite(x) ? x.toFixed(d) : '—';

  /* ---------- tiny SVG chart ---------- */
  const NS = 'http://www.w3.org/2000/svg';
  const css = v => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
  function el(tag, attrs, parent) {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  function niceTicks(lo, hi, n) {
    const span = hi - lo || 1, step0 = span / n, mag = Math.pow(10, Math.floor(Math.log10(step0)));
    const step = [1, 2, 2.5, 5, 10].map(m => m * mag).find(s => span / s <= n) || 10 * mag;
    const out = []; for (let v = Math.ceil(lo / step) * step; v <= hi + 1e-9; v += step) out.push(+v.toFixed(10));
    return out;
  }
  function chart(host, spec) {
    host.innerHTML = '';
    const W = 640, H = spec.height || 300, m = { l: 48, r: 16, t: 14, b: 32 };
    const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': spec.label || 'chart' }, host);
    const xs = spec.x; const [x0, x1] = spec.xDomain || [Math.min(...xs), Math.max(...xs)];
    let yLo = spec.yDomain ? spec.yDomain[0] : Infinity, yHi = spec.yDomain ? spec.yDomain[1] : -Infinity;
    if (!spec.yDomain) {
      for (const s of spec.series) for (const arr of [s.y, s.lo, s.hi]) if (arr) for (const v of arr) if (Number.isFinite(v)) { yLo = Math.min(yLo, v); yHi = Math.max(yHi, v); }
      for (const r of spec.refs || []) { yLo = Math.min(yLo, r.y); yHi = Math.max(yHi, r.y); }
      const pad = (yHi - yLo) * 0.08 || 1; yLo -= pad; yHi += pad;
    }
    const X = v => m.l + (v - x0) / (x1 - x0 || 1) * (W - m.l - m.r);
    const Y = v => H - m.b - (v - yLo) / (yHi - yLo || 1) * (H - m.t - m.b);
    const grid = css('--line'), mute = css('--mute');
    for (const t of niceTicks(yLo, yHi, 5)) {
      el('line', { x1: m.l, x2: W - m.r, y1: Y(t), y2: Y(t), stroke: grid, 'stroke-width': 1 }, svg);
      el('text', { x: m.l - 8, y: Y(t) + 4, 'text-anchor': 'end' }, svg).textContent = (spec.yFmt || (v => +v.toFixed(2)))(t);
    }
    for (const t of niceTicks(x0, x1, 6)) el('text', { x: X(t), y: H - m.b + 18, 'text-anchor': 'middle' }, svg).textContent = (spec.xFmt || (v => v))(t);
    if (spec.xLabel) el('text', { x: W - m.r, y: H - 2, 'text-anchor': 'end' }, svg).textContent = spec.xLabel;
    for (const s of spec.series) {
      if (s.lo && s.hi) {
        let d = '';
        s.x.forEach((xv, i) => { d += (i ? 'L' : 'M') + X(xv).toFixed(1) + ',' + Y(s.hi[i]).toFixed(1); });
        for (let i = s.x.length - 1; i >= 0; i--) d += 'L' + X(s.x[i]).toFixed(1) + ',' + Y(s.lo[i]).toFixed(1);
        el('path', { d: d + 'Z', fill: s.color, 'fill-opacity': s.opacity || 0.18, stroke: 'none' }, svg);
      }
      if (s.y) {
        let d = '', on = false;
        s.x.forEach((xv, i) => { const v = s.y[i]; if (!Number.isFinite(v)) { on = false; return; } d += (on ? 'L' : 'M') + X(xv).toFixed(1) + ',' + Y(v).toFixed(1); on = true; });
        el('path', { d, fill: 'none', stroke: s.color, 'stroke-width': s.width || 2, 'stroke-dasharray': s.dash || 'none', 'stroke-linejoin': 'round' }, svg);
      }
      if (s.points) for (const p of s.points) el('circle', { cx: X(p[0]), cy: Y(p[1]), r: s.r || 3, fill: s.color }, svg);
    }
    for (const b of spec.bars || []) el('rect', { x: X(b.x0), y: Y(b.h), width: Math.max(0.5, X(b.x1) - X(b.x0) - 1), height: Math.max(0, Y(yLo) - Y(b.h)), fill: b.color, 'fill-opacity': b.opacity || 0.7 }, svg);
    for (const r of spec.refs || []) {
      el('line', { x1: m.l, x2: W - m.r, y1: Y(r.y), y2: Y(r.y), stroke: r.color, 'stroke-width': 1.5, 'stroke-dasharray': '5 4' }, svg);
      if (r.label) el('text', { x: W - m.r, y: Y(r.y) - 6, 'text-anchor': 'end', fill: r.color }, svg).textContent = r.label;
    }
    for (const v of spec.vlines || []) {
      el('line', { x1: X(v.x), x2: X(v.x), y1: m.t, y2: H - m.b, stroke: v.color, 'stroke-width': 1.5, 'stroke-dasharray': v.dash || 'none' }, svg);
      if (v.label) el('text', { x: X(v.x) + (v.anchor === 'end' ? -6 : 6), y: m.t + 12 + (v.dy || 0), 'text-anchor': v.anchor || 'start', fill: v.color }, svg).textContent = v.label;
    }
    el('line', { x1: m.l, x2: W - m.r, y1: H - m.b, y2: H - m.b, stroke: mute, 'stroke-width': 1 }, svg);
  }
  const C = () => ({ teal: css('--accent-fill'), tealText: css('--accent'), gold: css('--gold'), miss: css('--miss'), text: css('--text'), mute: css('--mute') });
  const $ = (root, sel) => root.querySelector(sel);
  function bindRange(root, name, cb) {
    const input = $(root, `[name="${name}"]`), out = $(root, `output[for="${name}"]`);
    const show = () => { if (out) out.textContent = input.dataset.fmt ? input.dataset.fmt.replace('{}', input.value) : input.value; };
    input.addEventListener('input', () => { show(); cb(); }); show();
    return () => +input.value;
  }
  function bindSeg(root, name, cb) {
    const btns = [...root.querySelectorAll(`[data-seg="${name}"] button`)];
    btns.forEach(b => b.addEventListener('click', () => { btns.forEach(x => x.setAttribute('aria-pressed', x === b)); cb(); }));
    return () => btns.find(b => b.getAttribute('aria-pressed') === 'true').dataset.v;
  }

  /* =========================================================
     1. Forecast Lab
     ========================================================= */
  const ASSUME = {
    naive: 'Naive: tomorrow equals today. Assumes a random walk; uncertainty grows with the square root of the horizon.',
    drift: 'Drift: a straight line from the first to the last point, extended. Assumes a random walk with a constant average change; adds uncertainty about that slope.',
    mean: 'Mean: every future value equals the historical average. Assumes the series has no trend and no memory.',
    ses: 'Simple exponential smoothing: a weighted average where recent points count more (weight α). Assumes a level that drifts slowly, with no trend or season.',
    ar1: 'AR(1): each value is pulled back towards a long-run mean at rate φ. Assumes a stationary series; bands stop widening as the horizon grows.'
  };
  function genSeries(kind, n, noise, u) {
    const z = normalGen(u), y = new Array(n);
    for (let t = 0; t < n; t++) {
      const e = noise * z();
      if (kind === 'rw') y[t] = (t ? y[t - 1] : 50) + 0.25 + e;
      else if (kind === 'trend') y[t] = 40 + 0.35 * t + e;
      else if (kind === 'seasonal') y[t] = 50 + 8 * Math.sin(2 * Math.PI * t / 12) + e;
      else y[t] = 50 + 0.8 * ((t ? y[t - 1] : 50) - 50) + e;
    }
    return y;
  }
  function fitForecast(model, y, H, alpha) {
    const T = y.length, yT = y[T - 1], out = { mean: [], sd: [] };
    if (model === 'naive' || model === 'drift') {
      const c = model === 'drift' ? (yT - y[0]) / (T - 1) : 0;
      const res = []; for (let t = 1; t < T; t++) res.push(y[t] - y[t - 1] - c);
      const s = Math.sqrt(res.reduce((a, e) => a + e * e, 0) / (res.length - (model === 'drift' ? 1 : 0)));
      for (let h = 1; h <= H; h++) { out.mean.push(yT + c * h); out.sd.push(model === 'drift' ? s * Math.sqrt(h * (1 + h / T)) : s * Math.sqrt(h)); }
    } else if (model === 'mean') {
      const m = mean(y), s = sd(y);
      for (let h = 1; h <= H; h++) { out.mean.push(m); out.sd.push(s * Math.sqrt(1 + 1 / T)); }
    } else if (model === 'ses') {
      let l = y[0]; const res = [];
      for (let t = 1; t < T; t++) { res.push(y[t] - l); l = alpha * y[t] + (1 - alpha) * l; }
      const s = Math.sqrt(res.reduce((a, e) => a + e * e, 0) / res.length);
      for (let h = 1; h <= H; h++) { out.mean.push(l); out.sd.push(s * Math.sqrt(1 + alpha * alpha * (h - 1))); }
    } else {
      let sx = 0, sy = 0, sxx = 0, sxy = 0; const n = T - 1;
      for (let t = 1; t < T; t++) { const a = y[t - 1], b = y[t]; sx += a; sy += b; sxx += a * a; sxy += a * b; }
      let phi = (n * sxy - sx * sy) / (n * sxx - sx * sx); phi = Math.max(-0.995, Math.min(0.995, phi));
      const c = (sy - phi * sx) / n, mu = c / (1 - phi);
      const res = []; for (let t = 1; t < T; t++) res.push(y[t] - c - phi * y[t - 1]);
      const s = Math.sqrt(res.reduce((a, e) => a + e * e, 0) / (res.length - 2));
      for (let h = 1; h <= H; h++) { out.mean.push(mu + Math.pow(phi, h) * (yT - mu)); out.sd.push(s * Math.sqrt((1 - Math.pow(phi, 2 * h)) / (1 - phi * phi))); }
      out.phi = phi;
    }
    return out;
  }
  function forecastLab(root) {
    let seed = 7;
    const render = () => {
      const kind = $(root, '[name="series"]').value, model = $(root, '[name="model"]').value;
      $(root, '.alpha-ctl').hidden = model !== 'ses';
      const H = getH(), noise = getNoise(), alpha = getAlpha(), n = 120;
      const all = genSeries(kind, n + H, noise, rng(seed)), train = all.slice(0, n), test = all.slice(n);
      const f = fitForecast(model, train, H, alpha);
      const lo80 = f.mean.map((m, i) => m - Z80 * f.sd[i]), hi80 = f.mean.map((m, i) => m + Z80 * f.sd[i]);
      const lo50 = f.mean.map((m, i) => m - Z50 * f.sd[i]), hi50 = f.mean.map((m, i) => m + Z50 * f.sd[i]);
      const show = 60, hx = []; for (let t = n - show; t < n; t++) hx.push(t);
      const fx = []; for (let h = 1; h <= H; h++) fx.push(n - 1 + h);
      const inside = test.filter((v, i) => v >= lo80[i] && v <= hi80[i]).length;
      const mae = mean(test.map((v, i) => Math.abs(v - f.mean[i])));
      const col = C();
      const misses = test.map((v, i) => [fx[i], v]).filter((p, i) => p[1] < lo80[i] || p[1] > hi80[i]);
      chart($(root, '.chart'), {
        label: 'Forecast with 50% and 80% prediction bands against the held-out actual values',
        x: hx, xDomain: [n - show, n + H], xLabel: 'time step',
        series: [
          { x: fx, lo: lo80, hi: hi80, color: col.teal, opacity: 0.16 },
          { x: fx, lo: lo50, hi: hi50, color: col.teal, opacity: 0.22 },
          { x: hx, y: train.slice(n - show), color: col.text, width: 1.6 },
          { x: fx, y: test, color: col.text, width: 1.6, dash: '3 3' },
          { x: fx, y: f.mean, color: col.tealText, width: 2.2 },
          { x: fx, points: misses, color: col.miss, r: 3.5 }
        ],
        vlines: [{ x: n - 1, color: col.mute, dash: '3 4', label: 'forecast starts' }]
      });
      $(root, '[data-out="cov"]').textContent = `${inside} / ${H}`;
      $(root, '[data-out="covp"]').textContent = fmt(100 * inside / H, 0) + '%';
      $(root, '[data-out="mae"]').textContent = fmt(mae, 2);
      $(root, '[data-out="width"]').textContent = fmt(mean(hi80.map((h, i) => h - lo80[i])), 1);
      $(root, '[data-out="assume"]').textContent = ASSUME[model] + (model === 'ar1' ? ` Fitted φ = ${fmt(f.phi, 2)}.` : '');
    };
    const getH = bindRange(root, 'h', render), getNoise = bindRange(root, 'noise', render), getAlpha = bindRange(root, 'alpha', render);
    $(root, '[name="series"]').addEventListener('change', render);
    $(root, '[name="model"]').addEventListener('change', render);
    $(root, '[data-act="new"]').addEventListener('click', () => { seed = (seed * 7919 + 13) % 100000; render(); });
    document.addEventListener('themechange', render);
    render();
  }

  /* =========================================================
     2. Calibration Lab
     ========================================================= */
  function simulateCalibration(ratio, stay, w, seed) {
    const u = rng(seed), z = normalGen(u), N = 60000, HMAX = 30, WIN = 20, STEP = 5;
    const pStay = 1 - 1 / stay, sL = 1, sH = ratio, sLong = Math.sqrt((sL * sL + sH * sH) / 2);
    const r = new Float64Array(N), reg = new Uint8Array(N);
    let s = u() < 0.5 ? 0 : 1;
    for (let t = 0; t < N; t++) { if (u() > pStay) s = 1 - s; reg[t] = s; r[t] = (s ? sH : sL) * z(); }
    const cum = new Float64Array(N + 1); for (let t = 0; t < N; t++) cum[t + 1] = cum[t] + r[t];
    const hit = { all: new Float64Array(HMAX + 1), L: new Float64Array(HMAX + 1), H: new Float64Array(HMAX + 1) };
    const cnt = { all: 0, L: 0, H: 0 }; let widthSum = 0;
    for (let t = WIN; t < N - HMAX; t += STEP) {
      let ss = 0; for (let k = t - WIN; k < t; k++) ss += r[k] * r[k];
      const sRecent = Math.sqrt(ss / WIN), sig = w * sRecent + (1 - w) * sLong, key = reg[t - 1] ? 'H' : 'L';
      cnt.all++; cnt[key]++; widthSum += 2 * Z80 * sig;
      for (let h = 1; h <= HMAX; h++) {
        const ok = Math.abs(cum[t + h] - cum[t]) <= Z80 * sig * Math.sqrt(h);
        if (ok) { hit.all[h]++; hit[key][h]++; }
      }
    }
    const pct = k => Array.from({ length: HMAX }, (_, i) => 100 * hit[k][i + 1] / cnt[k]);
    return { all: pct('all'), L: pct('L'), H: pct('H'), n: cnt, width: widthSum / cnt.all };
  }
  function calibrationLab(root) {
    const render = () => {
      const res = simulateCalibration(getRatio(), getStay(), getW() / 100, 11);
      const hs = Array.from({ length: 30 }, (_, i) => i + 1), col = C();
      chart($(root, '.chart'), {
        label: 'Empirical coverage of a nominal 80% band by forecast horizon, overall and by volatility regime at the start',
        x: hs, xDomain: [1, 30], yDomain: [Math.min(50, ...res.L, ...res.H) - 2, Math.max(100, ...res.L, ...res.H)], xLabel: 'days ahead', yFmt: v => v + '%',
        series: [
          { x: hs, y: res.L, color: col.tealText, width: 2.2 },
          { x: hs, y: res.H, color: col.miss, width: 2.2 },
          { x: hs, y: res.all, color: col.text, width: 1.6, dash: '4 3' }
        ],
        refs: [{ y: 80, color: col.gold, label: 'promised 80%' }]
      });
      const err = mean(res.all.map(c => Math.abs(c - 80)));
      $(root, '[data-out="l1"]').textContent = fmt(res.L[0]) + '%';
      $(root, '[data-out="h1"]').textContent = fmt(res.H[0]) + '%';
      $(root, '[data-out="l30"]').textContent = fmt(res.L[29]) + '%';
      $(root, '[data-out="h30"]').textContent = fmt(res.H[29]) + '%';
      $(root, '[data-out="err"]').textContent = fmt(err) + ' pts';
      $(root, '[data-out="n"]').textContent = res.n.all.toLocaleString();
    };
    const getRatio = bindRange(root, 'ratio', render), getStay = bindRange(root, 'stay', render), getW = bindRange(root, 'w', render);
    document.addEventListener('themechange', render);
    render();
  }

  /* =========================================================
     3. Conformal Lab
     ========================================================= */
  function conformalRun(nCal, conf, shift, u) {
    const z = normalGen(u), alpha = 0.2, half = Z80 * conf;
    const scores = []; for (let i = 0; i < nCal; i++) scores.push(Math.abs(z()) - half);
    scores.sort((a, b) => a - b);
    const k = Math.ceil((nCal + 1) * (1 - alpha));
    const q = k > nCal ? Infinity : scores[k - 1];
    const NT = 5000; let raw = 0, cp = 0;
    for (let i = 0; i < NT; i++) { const y = shift * z(); if (Math.abs(y) <= half) raw++; if (Math.abs(y) <= half + q) cp++; }
    return { scores, q, rawCov: 100 * raw / NT, cpCov: 100 * cp / NT, rawW: 2 * half, cpW: 2 * (half + q) };
  }
  function conformalLab(root) {
    let seed = 3;
    const render = () => {
      const n = getN(), conf = getConf() / 100, shift = getShift() / 100;
      const r = conformalRun(n, conf, shift, rng(seed)), col = C();
      const lo = Math.min(r.scores[0], -2), hi = Math.max(r.scores[r.scores.length - 1], 2.5), bins = 28, bw = (hi - lo) / bins;
      const counts = new Array(bins).fill(0); for (const s of r.scores) counts[Math.min(bins - 1, Math.floor((s - lo) / bw))]++;
      chart($(root, '.chart'), {
        label: 'Histogram of calibration non-conformity scores with the conformal quantile marked',
        x: [lo, hi], xDomain: [lo, hi], yDomain: [0, Math.max(...counts) * 1.15], xLabel: 'score s = distance outside the band', series: [],
        bars: counts.map((c, i) => ({ x0: lo + i * bw, x1: lo + (i + 1) * bw, h: c, color: (lo + (i + 0.5) * bw) > 0 ? col.miss : col.teal, opacity: 0.65 })),
        vlines: [{ x: 0, color: col.mute, dash: '3 4', label: 'band edge', anchor: 'end' }].concat(Number.isFinite(r.q) ? [{ x: r.q, color: col.gold, label: 'q̂ = ' + fmt(r.q, 2), dy: 16 }] : [])
      });
      $(root, '[data-out="raw"]').textContent = fmt(r.rawCov) + '%';
      $(root, '[data-out="cp"]').textContent = fmt(r.cpCov) + '%';
      $(root, '[data-out="w"]').textContent = `${fmt(r.rawW, 2)} → ${Number.isFinite(r.cpW) ? fmt(r.cpW, 2) : '∞'}`;
      $(root, '[data-out="k"]').textContent = `${Math.ceil((n + 1) * 0.8)} of ${n}`;
      $(root, '[data-out="rep"]').textContent = '';
    };
    const repeat = () => {
      const n = getN(), conf = getConf() / 100, shift = getShift() / 100, u = rng(seed + 999), covs = [];
      for (let i = 0; i < 300; i++) covs.push(conformalRun(n, conf, shift, u).cpCov);
      covs.sort((a, b) => a - b);
      $(root, '[data-out="rep"]').textContent = `300 repeats: average ${fmt(mean(covs))}%, middle 90% from ${fmt(quantileSorted(covs, 0.05))}% to ${fmt(quantileSorted(covs, 0.95))}%.`;
    };
    const getN = bindRange(root, 'n', render), getConf = bindRange(root, 'conf', render), getShift = bindRange(root, 'shift', render);
    $(root, '[data-act="new"]').addEventListener('click', () => { seed = (seed * 7919 + 13) % 100000; render(); });
    $(root, '[data-act="repeat"]').addEventListener('click', repeat);
    document.addEventListener('themechange', render);
    render();
  }

  /* =========================================================
     4. Risk Simulator
     ========================================================= */
  const ASSETS = [
    { name: 'Equity', mu: 0.0004, sd: 0.012 },
    { name: 'Bonds', mu: 0.00015, sd: 0.004 },
    { name: 'Gold', mu: 0.0002, sd: 0.009 }
  ];
  const CORR = [[1, -0.2, 0.1], [-0.2, 1, 0.2], [0.1, 0.2, 1]];
  const SCEN = {
    none: { label: 'No stress', vol: [1, 1, 1], corr: null, mu: [0, 0, 0], du: 0 },
    crash: { label: 'Equity sell-off', vol: [2, 1, 1.3], corr: 0.5, mu: [-0.002, 0, 0.0005], du: 1 },
    rates: { label: 'Rate shock', vol: [1.3, 2.5, 1], corr: 0.4, mu: [-0.0005, -0.0008, 0], du: 0.5 },
    crisis: { label: 'Recession', vol: [2.2, 1.6, 1.5], corr: 0.7, mu: [-0.0025, -0.0003, 0.0004], du: 3 }
  };
  function chol(M) {
    const n = M.length, L = M.map(r => r.map(() => 0));
    for (let i = 0; i < n; i++) for (let j = 0; j <= i; j++) {
      let s = M[i][j]; for (let k = 0; k < j; k++) s -= L[i][k] * L[j][k];
      L[i][j] = i === j ? Math.sqrt(Math.max(s, 1e-12)) : s / L[j][j];
    }
    return L;
  }
  function riskStats(wts, sc, conf, seed) {
    const sds = ASSETS.map((a, i) => a.sd * sc.vol[i]), mus = ASSETS.map((a, i) => a.mu + sc.mu[i]);
    const R = CORR.map((r, i) => r.map((v, j) => i === j ? 1 : (sc.corr === null ? v : Math.max(v, sc.corr))));
    const Cov = R.map((r, i) => r.map((v, j) => v * sds[i] * sds[j])), L = chol(R);
    const muP = wts.reduce((s, w, i) => s + w * mus[i], 0);
    let varP = 0; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) varP += wts[i] * wts[j] * Cov[i][j];
    const sdP = Math.sqrt(varP), zc = qnorm(conf);
    const u = rng(seed), nz = normalGen(u), t = studentT(nz, u, 4);
    const draw = n => { const out = new Float64Array(n); for (let k = 0; k < n; k++) { const e = [t(), t(), t()]; let r = 0; for (let i = 0; i < 3; i++) { let x = 0; for (let j = 0; j <= i; j++) x += L[i][j] * e[j]; r += wts[i] * (mus[i] + sds[i] * x); } out[k] = r; } return out; };
    const tail = arr => { const s = Array.from(arr).sort((a, b) => a - b), q = quantileSorted(s, 1 - conf), tl = s.filter(x => x <= q); return { varv: -q, es: -mean(tl), sorted: s }; };
    const hist = tail(draw(750)), mc = tail(draw(20000));
    return {
      sdP, muP,
      param: { varv: -(muP - zc * sdP), es: -muP + sdP * dnorm(zc) / (1 - conf) },
      hist: { varv: hist.varv, es: hist.es }, mc: { varv: mc.varv, es: mc.es }, mcSorted: mc.sorted
    };
  }
  const LOANS = [
    { seg: 'Prime', ead: 60, lgd: 0.35, pd: 0.01 },
    { seg: 'Near-prime', ead: 30, lgd: 0.45, pd: 0.04 },
    { seg: 'Subprime', ead: 10, lgd: 0.6, pd: 0.12 }
  ];
  const logit = p => Math.log(p / (1 - p)), expit = x => 1 / (1 + Math.exp(-x));
  function riskLab(root) {
    const render = () => {
      let w = [getEq(), getBd(), getGd()]; const tot = w.reduce((a, b) => a + b, 0) || 1; w = w.map(x => x / tot);
      $(root, '[data-out="wts"]').textContent = w.map((x, i) => `${ASSETS[i].name} ${Math.round(100 * x)}%`).join(' · ');
      const conf = +getConf(), scKey = $(root, '[name="scenario"]').value;
      const base = riskStats(w, SCEN.none, conf, 21), str = riskStats(w, SCEN[scKey], conf, 21), col = C();
      const s = str.mcSorted, lo = s[Math.floor(s.length * 0.0005)], hi = s[Math.floor(s.length * 0.9995)], bins = 50, bw = (hi - lo) / bins;
      const counts = new Array(bins).fill(0); for (const x of s) if (x >= lo && x <= hi) counts[Math.min(bins - 1, Math.floor((x - lo) / bw))]++;
      chart($(root, '.chart'), {
        label: 'Distribution of simulated one-day portfolio returns with VaR and Expected Shortfall marked',
        x: [lo * 100, hi * 100], xDomain: [lo * 100, hi * 100], yDomain: [0, Math.max(...counts) * 1.15], xLabel: 'one-day return, % of portfolio', xFmt: v => v + '%', series: [],
        bars: counts.map((c, i) => ({ x0: (lo + i * bw) * 100, x1: (lo + (i + 1) * bw) * 100, h: c, color: (lo + (i + 0.5) * bw) <= -str.mc.varv ? col.miss : col.teal, opacity: 0.6 })),
        vlines: [{ x: -str.mc.varv * 100, color: col.gold, label: 'VaR', anchor: 'end' }, { x: -str.mc.es * 100, color: col.miss, label: 'ES', anchor: 'end', dy: 16, dash: '4 3' }]
      });
      const row = (name, b, s2) => `<tr><td>${name}</td><td class="num">${fmt(b.varv * 100, 2)}%</td><td class="num">${fmt(b.es * 100, 2)}%</td><td class="num">${fmt(s2.varv * 100, 2)}%</td><td class="num">${fmt(s2.es * 100, 2)}%</td></tr>`;
      $(root, '[data-out="tbl"]').innerHTML = row('Historical (750 days)', base.hist, str.hist) + row('Parametric (normal)', base.param, str.param) + row('Monte Carlo (20,000, fat tails)', base.mc, str.mc);
      $(root, '[data-out="vol"]').textContent = `${fmt(base.sdP * 100, 2)}% → ${fmt(str.sdP * 100, 2)}%`;
      const du = SCEN[scKey].du;
      let elB = 0, elS = 0; const rows = LOANS.map(l => { const pdS = expit(logit(l.pd) + 0.3 * du); const a = l.pd * l.lgd * l.ead, b = pdS * l.lgd * l.ead; elB += a; elS += b; return `<tr><td>${l.seg}</td><td class="num">${l.ead}</td><td class="num">${fmt(l.lgd * 100, 0)}%</td><td class="num">${fmt(l.pd * 100, 1)}% → ${fmt(pdS * 100, 1)}%</td><td class="num">${fmt(a, 2)} → ${fmt(b, 2)}</td></tr>`; });
      $(root, '[data-out="credit"]').innerHTML = rows.join('') + `<tr><td><b>Total</b></td><td class="num">100</td><td></td><td></td><td class="num"><b>${fmt(elB, 2)} → ${fmt(elS, 2)}</b></td></tr>`;
      $(root, '[data-out="du"]').textContent = du ? `+${du} percentage points of unemployment` : 'no change';
    };
    const getEq = bindRange(root, 'eq', render), getBd = bindRange(root, 'bd', render), getGd = bindRange(root, 'gd', render);
    const getConf = bindSeg(root, 'conf', render);
    $(root, '[name="scenario"]').addEventListener('change', render);
    document.addEventListener('themechange', render);
    render();
  }

  const go = (id, fn) => { const r = document.getElementById(id); if (r) fn(r); };
  go('forecast-lab', forecastLab);
  go('calibration-lab', calibrationLab);
  go('conformal-lab', conformalLab);
  go('risk-lab', riskLab);

  window.__lab = { simulateCalibration, conformalRun, fitForecast, riskStats, qnorm, genSeries, rng };
})();
