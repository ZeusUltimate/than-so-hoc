// Bộ phân tích thống kê dùng chung cho Vietlott và lô tô miền Nam.
// Mỗi "kỳ" (draw) có dạng { date, label, sets: [[số…], …], raw: số lượng giải } ;
// sets: Vietlott có 1 bộ 6 số, miền Nam theo ngày có mỗi đài 1 bộ lô (2 số cuối của 18 giải).
'use strict';
const Analysis = (() => {
  function rng32(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

  // cfg: { lo, hi (dải số), pick (Vietlott: 6 số không lặp) hoặc lotto:true (mỗi giải 1 số 00-99 độc lập) }
  function analyze(allDraws, N, cfg, opts = {}) {
    const U = []; for (let n = cfg.lo; n <= cfg.hi; n++) U.push(n);
    const M = U.length;
    const draws = allDraws.slice(-N);
    const present = draws.map(d => new Set(d.sets.flat()));
    const freq = {}; U.forEach(n => freq[n] = 0);
    present.forEach(s => s.forEach(n => freq[n]++));
    const avgPresent = present.reduce((a, s) => a + s.size, 0) / draws.length;
    const p0 = avgPresent / M; // xác suất nền để 1 số có mặt trong 1 kỳ

    // Gan hiện tại & chu kỳ (trên toàn bộ dữ liệu đã xác thực)
    const allPresent = allDraws.map(d => new Set(d.sets.flat()));
    const gap = {}, cycle = {}, maxGap = {};
    U.forEach(n => {
      const idx = []; allPresent.forEach((s, i) => { if (s.has(n)) idx.push(i); });
      gap[n] = idx.length ? allPresent.length - 1 - idx[idx.length - 1] : allPresent.length;
      const gaps = idx.slice(1).map((v, i) => v - idx[i]);
      cycle[n] = gaps.length ? gaps.reduce((a, b) => a + b, 0) / gaps.length : null;
      maxGap[n] = Math.max(gap[n], ...(gaps.length ? gaps.map(g => g - 1) : [0]));
    });
    const expCycle = 1 / p0;

    // Bayes: Beta(prior) với trung bình p0, độ mạnh S kỳ ảo
    const S = opts.priorStrength || 100;
    const a0 = p0 * S, b0 = (1 - p0) * S;
    const post = {}, postSd = {}, pHot = {};
    U.forEach(n => {
      const a = a0 + freq[n], b = b0 + draws.length - freq[n];
      post[n] = a / (a + b);
      postSd[n] = Math.sqrt(a * b / ((a + b) ** 2 * (a + b + 1)));
      pHot[n] = 1 - normCdf((p0 - post[n]) / postSd[n]); // P(p_n > p0 | dữ liệu)
    });

    // Monte Carlo: mô phỏng N kỳ hoàn toàn ngẫu nhiên, lặp SIM lần
    const SIM = opts.sims || 2000, rnd = rng32(20261206);
    const simCounts = new Array(draws.length + 1).fill(0); // phân bố tần suất của 1 số bất kỳ
    let simMaxGE = 0, simChiGE = 0;
    const exp = U.reduce((a, n) => a + freq[n], 0) / M;
    const chiObs = U.reduce((a, n) => a + (freq[n] - exp) ** 2 / exp, 0);
    const obsMax = Math.max(...U.map(n => freq[n]));
    const sizes = draws.map(d => d.sets.map(s => s.length));
    const f = new Int32Array(M), seen = new Int32Array(M).fill(-1);
    for (let s = 0; s < SIM; s++) {
      f.fill(0);
      for (let i = 0; i < draws.length; i++) {
        const stamp = s * 100000 + i;
        if (cfg.pick) {
          // chọn cfg.pick số không lặp
          let k = 0;
          while (k < cfg.pick) { const x = Math.floor(rnd() * M); if (seen[x] !== stamp) { seen[x] = stamp; f[x]++; k++; } }
        } else {
          for (const len of sizes[i]) for (let j = 0; j < len; j++) {
            const x = Math.floor(rnd() * M); if (seen[x] !== stamp) { seen[x] = stamp; f[x]++; }
          }
        }
      }
      let mx = 0, tot = 0; for (let x = 0; x < M; x++) { simCounts[f[x]]++; if (f[x] > mx) mx = f[x]; tot += f[x]; }
      const e = tot / M; let chi = 0; for (let x = 0; x < M; x++) chi += (f[x] - e) ** 2 / e;
      if (mx >= obsMax) simMaxGE++;
      if (chi >= chiObs) simChiGE++;
    }
    const totalSim = SIM * M;
    const tailGE = new Array(draws.length + 2).fill(0);
    for (let c = draws.length; c >= 0; c--) tailGE[c] = tailGE[c + 1] + simCounts[c];
    const pval = {}; U.forEach(n => pval[n] = tailGE[freq[n]] / totalSim);
    const signif = U.filter(n => pval[n] < 0.05 || (1 - tailGE[freq[n] + 1] / totalSim) < 0.05).length;
    const mc = { sims: SIM, chiP: simChiGE / SIM, maxP: simMaxGE / SIM, obsMax, signif, expectSignif: Math.round(M * 0.1 * 10) / 10, pval };

    // Cặp số
    const pairs = new Map();
    draws.forEach(d => d.sets.forEach(set => {
      const u = [...new Set(set)].sort((a, b) => a - b);
      for (let i = 0; i < u.length; i++) for (let j = i + 1; j < u.length; j++) {
        const k = u[i] * 1000 + u[j]; pairs.set(k, (pairs.get(k) || 0) + 1);
      }
    }));
    const topPairs = [...pairs.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([k, c]) => ({ a: Math.floor(k / 1000), b: k % 1000, c }));
    // kỳ vọng số lần 1 cặp cùng về
    const expPair = cfg.pick ? draws.length * (cfg.pick * (cfg.pick - 1)) / (M * (M - 1)) :
      draws.reduce((a, d) => a + d.sets.reduce((b, s) => { const q = new Set(s).size; return b + q * (q - 1) / (M * (M - 1)); }, 0), 0);

    return { U, M, N: draws.length, draws, freq, gap, cycle, maxGap, expCycle, p0, post, postSd, pHot, mc, topPairs, expPair, S };
  }

  function normCdf(z) { const t = 1 / (1 + 0.2316419 * Math.abs(z)); const d = 0.3989423 * Math.exp(-z * z / 2); const p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274)))); return z > 0 ? 1 - p : p; }

  // Điểm tổng hợp (0-100) để xếp "Top 10 số mạnh nhất"
  function strength(A, fs) {
    const out = {};
    const zs = A.U.map(n => (A.post[n] - A.p0) / A.postSd[n]);
    const zMin = Math.min(...zs), zMax = Math.max(...zs);
    A.U.forEach((n, i) => {
      const z = (zs[i] - zMin) / ((zMax - zMin) || 1);              // tần suất (Bayes)
      const cyc = A.cycle[n] ? Math.min(A.gap[n] / A.cycle[n], 2) / 2 : 0.5; // đến chu kỳ
      const ph = fs && fs.hopDigits.includes(n % 10) ? 1 : (fs && fs.tranhDigits.includes(n % 10) ? 0 : 0.5);
      out[n] = Math.round((0.6 * z + 0.25 * cyc + 0.15 * ph) * 100);
    });
    return out;
  }

  function pickUnique(cands, k, taken) { const r = []; for (const n of cands) { if (r.length >= k) break; if (!taken.has(n)) { r.push(n); taken.add(n); } } return r; }

  // Ba bộ số đề xuất
  function suggest(A, fs, cfg) {
    const byPost = [...A.U].sort((a, b) => A.post[b] - A.post[a] || a - b);
    const byGap = [...A.U].sort((a, b) => A.gap[b] - A.gap[a] || a - b);
    const byDue = [...A.U].filter(n => A.cycle[n]).sort((a, b) => Math.abs(A.gap[a] / A.cycle[a] - 1) - Math.abs(A.gap[b] / A.cycle[b] - 1));
    const hop = n => fs.hopDigits.includes(n % 10), tranh = n => fs.tranhDigits.includes(n % 10);
    let t = new Set();
    const safe = pickUnique(byPost.filter(n => !tranh(n)), 6, t).sort((a, b) => a - b);
    t = new Set();
    const bal = [...pickUnique(byPost, 2, t), ...pickUnique(byDue, 2, t), ...pickUnique(byPost.filter(hop), 2, t)].sort((a, b) => a - b);
    t = new Set();
    const risk = [...pickUnique(byGap, 4, t), ...pickUnique(byGap.filter(hop), 2, t)].sort((a, b) => a - b);
    return { safe, bal, risk };
  }

  return { analyze, strength, suggest, rng32 };
})();
if (typeof module !== 'undefined') module.exports = Analysis;
