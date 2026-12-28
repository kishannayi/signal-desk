/* Signal engine. Same file runs in the dashboard and in the Node backtests.
   Rule: a plan made at the close of bar i may use bars 0..i only and can fill from bar i+1. */
(function (root) {
  const STRATS = {
    breakout: { name: 'Trend Breakout', side: 'stop' },
    pullback: { name: 'Trend Pullback', side: 'limit' },
    range: { name: 'Range Reversal', side: 'limit' }
  };
  const DEF = {
    breakout: { n: 20, sl: 2, tp1: 1, tp2: 3, adx: 0, half: 0.5, be: true, dir: 0 },
    pullback: { ema: 50, sl: 2, tp1: 1, tp2: 3, adx: 20, half: 0.5, be: true, dir: 0 },
    range: { n: 20, k: 2, sl: 1.5, tp1: 1, tp2: 2, adx: 20, half: 0.5, be: true, dir: 0 }
  };
  const ema = (a, n) => { const o = Array(a.length).fill(null); let s = 0, k = 2 / (n + 1); for (let i = 0; i < a.length; i++) { if (i < n) { s += a[i]; if (i === n - 1) o[i] = s / n; } else o[i] = a[i] * k + o[i - 1] * (1 - k); } return o; };
  function wilder(a, n, from) { const o = Array(a.length).fill(null); let s = 0; for (let i = from; i < a.length; i++) { if (i < from + n) { s += a[i]; if (i === from + n - 1) o[i] = s / n; } else o[i] = (o[i - 1] * (n - 1) + a[i]) / n; } return o; }
  // bars: {t,o,h,l,c,v}
  function indicators(b, n = 20) {
    const N = b.length, c = b.map(x => x.c), tr = Array(N).fill(0), up = Array(N).fill(0), dn = Array(N).fill(0), g = Array(N).fill(0), ls = Array(N).fill(0);
    for (let i = 1; i < N; i++) {
      const x = b[i], p = b[i - 1];
      tr[i] = Math.max(x.h - x.l, Math.abs(x.h - p.c), Math.abs(x.l - p.c));
      const u = x.h - p.h, d = p.l - x.l; up[i] = u > d && u > 0 ? u : 0; dn[i] = d > u && d > 0 ? d : 0;
      const m = x.c - p.c; g[i] = Math.max(m, 0); ls[i] = Math.max(-m, 0);
    }
    const atr = wilder(tr, 14, 1), pu = wilder(up, 14, 1), pd = wilder(dn, 14, 1), ag = wilder(g, 14, 1), al = wilder(ls, 14, 1);
    const dx = atr.map((a, i) => a ? 100 * Math.abs(pu[i] - pd[i]) / ((pu[i] + pd[i]) || 1) : 0);
    const adx = wilder(dx, 14, 14), rsi = ag.map((x, i) => x == null ? null : 100 - 100 / (1 + x / (al[i] || 1e-9)));
    const hh = Array(N).fill(null), ll = Array(N).fill(null), mid = Array(N).fill(null), sd = Array(N).fill(null);
    let s = 0, q = 0;
    for (let i = 0; i < N; i++) {
      s += c[i]; q += c[i] * c[i]; if (i >= n) { s -= c[i - n]; q -= c[i - n] * c[i - n]; }
      if (i >= n - 1) { let H = -1e99, L = 1e99; for (let j = i - n + 1; j <= i; j++) { if (b[j].h > H) H = b[j].h; if (b[j].l < L) L = b[j].l; } hh[i] = H; ll[i] = L; mid[i] = s / n; sd[i] = Math.sqrt(Math.max(0, q / n - (s / n) ** 2)); }
    }
    return { ema21: ema(c, 21), ema50: ema(c, 50), ema200: ema(c, 200), atr, adx, rsi, hh, ll, mid, sd };
  }
  // Five independent confirmers. Each gives +1 / 0 / -1 per bar, from bars 0..i only.
  const VOTERS = [
    { k: 'st', name: 'Supertrend', repo: 'hummingbot' },
    { k: 'macd', name: 'MACD', repo: 'hummingbot' },
    { k: 'ichi', name: 'Ichimoku cloud', repo: 'Vibe-Trading' },
    { k: 'smc', name: 'Structure break (SMC)', repo: 'Vibe-Trading' },
    { k: 'roc', name: 'Momentum ROC60', repo: 'RD-Agent' }
  ];
  function voters(b) {
    const N = b.length, c = b.map(x => x.c), Z = () => new Int8Array(N), o = { st: Z(), macd: Z(), ichi: Z(), smc: Z(), roc: Z(), stLine: Array(N).fill(null) };
    // Supertrend 20 / 4 (hummingbot supertrend_v1 defaults)
    const tr = b.map((x, i) => i ? Math.max(x.h - x.l, Math.abs(x.h - b[i - 1].c), Math.abs(x.l - b[i - 1].c)) : 0), a = wilder(tr, 20, 1);
    let fu = null, fl = null, d = 1;
    for (let i = 1; i < N; i++) {
      if (a[i] == null) continue;
      const m = (b[i].h + b[i].l) / 2; let u = m + 4 * a[i], l = m - 4 * a[i];
      if (fu != null) { if (c[i] > fu) d = 1; else if (c[i] < fl) d = -1; else { if (d > 0 && l < fl) l = fl; if (d < 0 && u > fu) u = fu; } }
      fu = u; fl = l; o.st[i] = d; o.stLine[i] = d > 0 ? l : u;
    }
    // MACD 21 / 42 / 9 (hummingbot macd_bb_v1 defaults): side of the histogram
    const f = ema(c, 21), s = ema(c, 42), m = c.map((_, i) => s[i] == null ? null : f[i] - s[i]), sg = ema(m.slice(41), 9);
    for (let i = 49; i < N; i++) o.macd[i] = Math.sign(m[i] - sg[i - 41]);
    // Ichimoku 9 / 26 / 52 / 26 (Vibe-Trading): price outside a cloud that points the same way
    const mid = (i, n) => { let H = -1e99, L = 1e99; for (let j = i - n + 1; j <= i; j++) { if (b[j].h > H) H = b[j].h; if (b[j].l < L) L = b[j].l; } return (H + L) / 2; };
    for (let i = 77; i < N; i++) { const A = (mid(i - 26, 9) + mid(i - 26, 26)) / 2, B = mid(i - 26, 52); o.ichi[i] = c[i] > Math.max(A, B) && A > B ? 1 : c[i] < Math.min(A, B) && A < B ? -1 : 0; }
    // Market structure (Vibe-Trading smc idea). A swing counts only once 10 later bars confirm it, so it never repaints.
    let sh = null, sl = null, dir = 0;
    for (let i = 20; i < N; i++) {
      const j = i - 10; let H = true, L = true;
      for (let q = j - 10; q <= i; q++) { if (b[q].h > b[j].h) H = false; if (b[q].l < b[j].l) L = false; }
      if (H) sh = b[j].h; if (L) sl = b[j].l;
      if (sh != null && c[i] > sh) { dir = 1; sh = null; } else if (sl != null && c[i] < sl) { dir = -1; sl = null; }
      o.smc[i] = dir;
    }
    for (let i = 60; i < N; i++) o.roc[i] = Math.sign(c[i] - c[i - 60]); // ROC60 factor
    return o;
  }
  const agree = (V, i, d) => VOTERS.reduce((n, v) => n + (V[v.k][i] === d ? 1 : 0), 0);
  // The pending order that stands after bar i closes, or null.
  function plan(key, p, b, I, i) {
    const e50 = I.ema50[i], e200 = I.ema200[i], a = I.atr[i], x = I.adx[i], c = b[i].c;
    if (e200 == null || !a || x == null) return null;
    const trend = c > e200 && e50 > e200 ? 1 : c < e200 && e50 < e200 ? -1 : 0;
    let d = 0, entry, type;
    if (key === 'breakout') { if (!trend || x < p.adx) return null; d = trend; entry = d > 0 ? I.hh[i] + 0.1 * a : I.ll[i] - 0.1 * a; type = 'stop'; }
    else if (key === 'pullback') { if (!trend || x < p.adx) return null; d = trend; entry = p.ema === 21 ? I.ema21[i] : e50; if ((c - entry) * d <= 0) return null; type = 'limit'; }
    else { if (x >= p.adx) return null; d = c < I.mid[i] ? 1 : -1; entry = I.mid[i] - d * p.k * I.sd[i]; if ((c - entry) * d <= 0) return null; type = 'limit'; }
    if (p.dir && d !== p.dir) return null;
    if (p.k5 && agree(I.V, i, d) < p.k5) return null;
    const R = p.sl * a; if (R <= 0) return null;
    return { key, d, type, entry, sl: entry - d * R, tp1: entry + d * R * p.tp1, tp2: entry + d * R * p.tp2, R, i, trend, adx: x };
  }
  // cost: round trip, fraction of price
  function run(key, p, b, I, cost = 0.0004, from = 0) {
    const T = []; let pos = null, ord = null;
    for (let i = Math.max(from, 1); i < b.length; i++) {
      const x = b[i];
      if (!pos && ord) {
        const d = ord.d, buyUp = ord.type === 'stop' ? d : -d;
        const hit = buyUp > 0 ? x.h >= ord.entry : x.l <= ord.entry;
        if (hit) {
          const gap = buyUp > 0 ? x.o > ord.entry : x.o < ord.entry, px = gap ? x.o : ord.entry;
          pos = { ...ord, plan: ord.i, entry: px, in: i, tin: x.t, stop: ord.sl, left: 1, r: 0, tp1hit: null, fills: [] };
          pos.R0 = Math.abs(px - ord.sl) || ord.R;
          if ((px - ord.sl) * d <= 0) { pos = null; ord = null; continue; }
          pos.tp1 = px + d * pos.R0 * p.tp1; pos.tp2 = px + d * pos.R0 * p.tp2;
          if (d > 0 ? x.l <= pos.stop : x.h >= pos.stop) close(i, pos.stop, 'SL'); // same bar: assume the worst
        }
      } else if (pos) {
        const d = pos.d, slHit = d > 0 ? x.l <= pos.stop : x.h >= pos.stop;
        if (slHit) { const px = d > 0 ? Math.min(x.o, pos.stop) : Math.max(x.o, pos.stop); close(i, px, pos.tp1hit != null && p.be ? 'BE' : 'SL'); }
        else {
          if (pos.tp1hit == null && p.half > 0 && (d > 0 ? x.h >= pos.tp1 : x.l <= pos.tp1)) { pos.r += p.half * p.tp1; pos.left -= p.half; pos.tp1hit = i; if (p.be) pos.stop = pos.entry; }
          if (d > 0 ? x.h >= pos.tp2 : x.l <= pos.tp2) close(i, pos.tp2, 'TP2');
        }
      }
      ord = pos ? null : plan(key, p, b, I, i);
    }
    function close(i, px, why) { pos.r += pos.left * (px - pos.entry) * pos.d / pos.R0; pos.r -= cost * pos.entry / pos.R0; pos.out = i; pos.tout = b[i].t; pos.exit = px; pos.why = why; T.push(pos); pos = null; }
    return { trades: T, open: pos, order: ord };
  }
  function stats(T) {
    const n = T.length; if (!n) return { n: 0, win: 0, pf: 0, exp: 0, total: 0, dd: 0, t: 0 };
    let g = 0, l = 0, w = 0, s = 0, pk = 0, dd = 0, q = 0, streak = 0, ms = 0;
    for (const x of T) { s += x.r; q += x.r * x.r; if (x.r > 0) { g += x.r; w++; streak = 0; } else { l -= x.r; streak++; ms = Math.max(ms, streak); } pk = Math.max(pk, s); dd = Math.max(dd, pk - s); }
    const m = s / n, sd = Math.sqrt(Math.max(0, q / n - m * m));
    return { n, win: w / n, pf: l ? g / l : Infinity, exp: m, total: s, dd, t: sd ? m / sd * Math.sqrt(n) : 0, streak: ms };
  }
  function resample(b, sec) { const o = []; for (const x of b) { const t = Math.floor(x.t / sec) * sec, y = o[o.length - 1]; if (y && y.t === t) { y.h = Math.max(y.h, x.h); y.l = Math.min(y.l, x.l); y.c = x.c; y.v += x.v; } else o.push({ t, o: x.o, h: x.h, l: x.l, c: x.c, v: x.v }); } return o; }
  // r: past candles as [high, low, close] / previous close. Random order; a candle that touches both counts as SL.
  function replay(r, entry, sl, tp, d, bars, N, rnd = Math.random) {
    let t = 0, s = 0; for (let k = 0; k < N; k++) { let p = entry; for (let i = 0; i < bars; i++) { const x = r[Math.floor(rnd() * r.length)], h = p * x[0], l = p * x[1]; if (d > 0 ? l <= sl : h >= sl) { s++; break; } if (d > 0 ? h >= tp : l <= tp) { t++; break; } p *= x[2]; } }
    return { t: t / N, s: s / N, n: (N - t - s) / N };
  }
  // Exponentially weighted correlation of price changes (oracle3 correlation_risk_manager)
  function corr(pa, pb) {
    const n = pa.length - 1; if (n < 3) return 0; let W = 0, ma = 0, mb = 0, c = 0, va = 0, vb = 0; const A = [], B = [], w = [];
    for (let i = 0; i < n; i++) { A[i] = pa[i + 1] - pa[i]; B[i] = pb[i + 1] - pb[i]; w[i] = 0.97 ** (n - 1 - i); W += w[i]; ma += w[i] * A[i]; mb += w[i] * B[i]; }
    ma /= W; mb /= W; for (let i = 0; i < n; i++) { const x = A[i] - ma, y = B[i] - mb; c += w[i] * x * y; va += w[i] * x * x; vb += w[i] * y * y; }
    return va && vb ? Math.max(-1, Math.min(1, c / Math.sqrt(va * vb))) : 0;
  }
  const api = { corr, replay, VOTERS, voters, agree, STRATS, DEF, indicators, plan, run, stats, resample, ema };
  if (typeof module !== 'undefined') module.exports = api; else root.Engine = api;
})(typeof self !== 'undefined' ? self : this);
