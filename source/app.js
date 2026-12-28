{
const $ = i => document.getElementById(i), PK = JSON.parse($('pack').textContent), LC = LightweightCharts, E = Engine;
const GR = { crypto: 'Crypto', metals: 'Metals', forex: 'Forex', stocks: 'US Stocks' }, A = {};
const add = (g, list) => list.split(';').forEach(x => { const [k, n, dp, cs] = x.split(','); A[k] = { g, n, dp: +dp, cs: +cs }; });
add('crypto', 'BTC,Bitcoin,1,1;ETH,Ethereum,2,1;SOL,Solana,2,1;BNB,BNB,2,1;XRP,XRP,4,1'); add('metals', 'XAU,Gold,2,100;XAG,Silver,3,5000;XPT,Platinum,2,100');
add('forex', 'EURUSD,EUR/USD,5,100000;GBPUSD,GBP/USD,5,100000;USDJPY,USD/JPY,3,100000;AUDUSD,AUD/USD,5,100000;USDCAD,USD/CAD,5,100000;USDCHF,USD/CHF,5,100000');
add('stocks', 'AAPL,Apple,2,1;NVDA,Nvidia,2,1;TSLA,Tesla,2,1;MSFT,Microsoft,2,1;GOOGL,Google,2,1;AMZN,Amazon,2,1;META,Meta,2,1;SPY,S&P 500 (SPY),2,1;QQQ,Nasdaq (QQQ),2,1;PLTR,Palantir,2,1;COIN,Coinbase,2,1;HOOD,Robinhood,2,1;INTC,Intel,2,1;MSTR,Strategy (MSTR),2,1');
const TF = { '15m': 900, '1h': 3600, '4h': 14400, '1d': 86400 }, TN = { '15m': '15 min', '1h': '1 hour', '4h': '4 hours', '1d': '1 day' }, KI = { '1h': 60, '4h': 240, '1d': 1440 };
const ST = E.STRATS, GN = { A: 'Best record', B: 'Some evidence', C: 'Not reliable', D: 'Too little data' }, C = { buy: '#3cc9ab', sell: '#ff8296', gold: '#f4d27c', ink: '#f8f1fa', mut: '#c0aecb', line: '#46324f' };
const tfsOf = k => Object.keys(PK.snap[k]).filter(t => PK.ev[A[k].g][t]);
const mem = { get(k, d) { try { return JSON.parse(localStorage.getItem('sd-' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('sd-' + k, JSON.stringify(v)); } catch { } } };
const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
const f = (x, d = A[a].dp) => Number(x).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
const when = t => new Date(t * 1000).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false });
const day = t => tf === '1d' ? new Date(t * 1000).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }) : when(t);
const R = x => (x >= 0 ? '+' : '−') + Math.abs(x).toFixed(2) + 'R', sd = d => d > 0 ? 'BUY' : 'SELL';
let a = A[location.hash.slice(1)] ? location.hash.slice(1) : mem.get('a', 'BTC'); if (!A[a]) a = 'BTC'; let grp = A[a].g, tf = '4h', st = 'breakout', data = {}, rowsOf = {}, bads = {}, off = mem.get('off', {}), view = null, old = true, showSt = false, snd = false, last = {}, manual = false, gen = 0;

/* ---- data ---- */
const conv = k => k.map(x => ({ t: x[0] > 1e11 ? x[0] / 1000 : x[0], o: +x[1], h: +x[2], l: +x[3], c: +x[4], v: 0 }));
/* Binance allows 2,400 request units a minute per connection. On 429/418 stop asking until it says so; asking again makes the block longer. */
let hold = mem.get('hold', 0); const held = () => Date.now() < hold;
async function get(u) { const isB = u.includes('binance'); if (isB && held()) throw Error('hold'); const c = new AbortController(), z = setTimeout(() => c.abort(), 9000); try { const r = await fetch(u, { signal: c.signal }); if (isB && (r.status === 429 || r.status === 418)) { const m = (await r.text().catch(() => '')).match(/until (\d{13})/), s = +r.headers.get('retry-after'); hold = Math.max(hold, m ? +m[1] + 5000 : Date.now() + (s || (r.status === 418 ? 600 : 60)) * 1000); mem.set('hold', hold); } if (!r.ok) throw Error(r.status); return await r.json(); } finally { clearTimeout(z); } }
const bin = (k, i, n, from) => get(`https://fapi.binance.com/fapi/v1/klines?symbol=${k}USDT&interval=${i}&limit=${n}${from ? '&startTime=' + from * 1000 : ''}`).then(conv);
let kq = Promise.resolve(); const krak = (k, i) => { const p = kq.then(() => get(`https://api.kraken.com/0/public/OHLC?pair=${k}&interval=${KI[i]}`)).then(j => { if (j.error?.length) throw Error(j.error[0]); return conv(Object.entries(j.result).find(e => e[0] !== 'last')[1]); }); kq = p.catch(() => { }).then(() => new Promise(r => setTimeout(r, 1100))); return p; };
/* Stocks, daily: Yahoo history, then regular-session days built from the Binance stock future. */
const HOL = new Set(['2026-12-25', '2027-01-01', '2027-01-18', '2027-02-15', '2027-03-26', '2027-05-31', '2027-06-18', '2027-07-05', '2027-09-06', '2027-11-25', '2027-12-24']);
const summer = d => { const y = d.getUTCFullYear(), s = (m, n) => { const x = new Date(Date.UTC(y, m, 1)); return Date.UTC(y, m, 1 + (7 - x.getUTCDay()) % 7 + 7 * (n - 1)); }; return +d >= s(2, 2) && +d < s(10, 1); };
async function stockDay(k) {
  const base = conv(PK.snap[k]['1d']), l = base[base.length - 1]; let from = l.t + 86400, h = [];
  for (let z = 0; z < 12; z++) { const p = await bin(k, '1h', 1000, from); h = h.concat(p); if (p.length < 1000) break; from = p[p.length - 1].t + 3600; }
  const days = {}; for (const x of h) { const d = new Date(x.t * 1000), H = d.getUTCHours(), o = summer(d) ? 13 : 14, w = d.getUTCDay(), key = d.toISOString().slice(0, 10); if (!w || w === 6 || HOL.has(key) || H < o || H > o + 6) continue; const t = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) / 1000, y = days[t] ??= { t, o: x.o, h: x.h, l: x.l, c: x.c, v: 0, end: t + (o + 7) * 3600 }; y.h = Math.max(y.h, x.h); y.l = Math.min(y.l, x.l); y.c = x.c; }
  const n = Object.values(days).sort((x, y) => x.t - y.t); if (n.length && Math.abs(n[0].o / l.c - 1) > .25) throw Error('split'); return base.concat(n);
}
const pull = (k, i, n = 1000) => A[k].g === 'forex' ? krak(k, i) : A[k].g === 'stocks' && i === '1d' ? stockDay(k) : bin(k, i, n);
const seed = k => data[k] ??= { live: false, ok: 0, b: Object.fromEntries(tfsOf(k).map(i => [i, conv(PK.snap[k][i])])) };
async function load(k) { const D = seed(k); try { const T = tfsOf(k), r = await Promise.all(T.map(i => pull(k, i))); T.forEach((i, j) => D.b[i] = r[j]); D.live = true; D.ok = Date.now(); } catch { } compute(k); }
async function tick(k, i) {
  const D = data[k], b = D.b[i];
  if (A[k].g === 'forex' || (A[k].g === 'stocks' && i === '1d')) { try { const r = await pull(k, i); D.b[i] = r; D.ok = Date.now(); } catch { } return; }
  const need = Math.min(1000, Math.ceil((Date.now() / 1000 - b[b.length - 1].t) / TF[i]) + 2); try { const n = await pull(k, i, need); if (n.length) { D.b[i] = b.filter(x => x.t < n[0].t).concat(n).slice(-1000); D.ok = Date.now(); } } catch { }
}
let picked = 0;
function conn() {
  const D = data[a], old = D.live && Date.now() - D.ok > 60000, wait = old && !held() && Date.now() - picked < 15000, stale = old && !wait, w = $('warn'), g = D.live && !old; $('conn').className = g ? 'live' : ''; $('conn').textContent = g ? 'Live' : wait ? 'Getting new price…' : stale ? 'Connection stopped' : 'Not live'; w.hidden = g || wait;
  const b = D.b[tfsOf(a)[0]]; w.textContent = held() && A[a].g !== 'forex' ? `Binance has paused this connection until ${new Date(hold).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false })} because of too many requests. Prices will come back on their own after that, so don’t keep refreshing. Don’t trade on these numbers until then.` : stale ? 'No new prices are coming in. Check your internet, and don’t trade on these numbers until it is back.' : `This is old data, up to ${when(b[b.length - 1].t)}. Live prices are not connected yet, so these signals are only for viewing.`;
}

/* ---- signals: a plan comes from closed candles only; the forming candle may only fill or exit it ---- */
function compute(k) {
  const D = data[k], o = off[k] || 0, now = Date.now() / 1000, g = A[k].g, out = [];
  for (const i of tfsOf(k)) {
    const all = D.b[i].map(x => ({ ...x, o: x.o + o, h: x.h + o, l: x.l + o, c: x.c + o })), e = all[all.length - 1], forming = D.live && (e.end ?? e.t + TF[i]) > now, closed = forming ? all.slice(0, -1) : all, I = {}, V = E.voters(all), ci = closed.length - 1;
    const ind = (n, full) => I[n + '|' + full] ??= Object.assign(E.indicators(full ? all : closed, n), { V });
    for (const s in ST) for (const d of [1, -1]) {
      const q = PK.ev[g][i][s][d], ia = ind(q.p.n, true), ic = forming ? ind(q.p.n, false) : ia, x = E.run(s, q.p, all, ia), y = forming ? E.run(s, q.p, closed, ic) : x, own = q.per[k === 'XAU' && q.per.PAXG?.[0] > (q.per.XAU?.[0] || 0) ? 'PAXG' : k];
      const order = x.open || x.trades.length > y.trades.length ? null : y.order; let gr = q.g; if (gr < 'C' && own && own[0] >= 20 && own[2] < 0) gr = 'C';
      out.push({ id: i + '|' + s + '|' + d, tf: i, k: s, d, q, own, gr, open: x.open, order, trades: x.trades, all, ia, ic, ci, V, votes: E.agree(V, ci, d) });
    }
  }
  rowsOf[k] = out; bads[k] = sane(k); if (!bads[k]) alerts(k); return out;
}
const act = r => r.open || r.order, rank = r => ({ A: 0, B: 1, D: 2, C: 3 })[r.gr] * 10 + (r.open ? .5 : 0) - Math.max(-1, Math.min(1, r.q.te.exp || 0));
/* One decision per market: only setups with a positive test record count; two equal records pointing opposite ways mean WAIT. */
function decide(k) {
  if (bads[k]) return { d: 0, why: 'data' };
  const c = (rowsOf[k] || []).filter(r => act(r) && r.gr < 'C').sort((x, y) => rank(x) - rank(y)), t = c[0]; if (!t) return { d: 0, why: 'none' };
  const o = c.find(r => r.d !== t.d && r.gr === t.gr); if (o) return { d: 0, why: 'clash', r: t, o }; return { d: t.d, r: t };
}
function alerts(k) {
  for (const r of rowsOf[k]) {
    const id = k + r.id, s = r.open ? (r.open.tp1hit != null ? 'tp1' : 'open') + r.open.tin : r.order ? 'wait' : 'none', p = last[id]; last[id] = data[k].live ? s : null; if (!p || p === s || r.gr > 'B' || !data[k].live) continue;
    const F = x => f(x, A[k].dp); let m; if (s.startsWith('open')) m = `entry filled at ${F(r.open.entry)}`; else if (s.startsWith('tp1')) m = 'TP1 reached, move SL to entry'; else if (/^(open|tp1)/.test(p)) { const t = r.trades[r.trades.length - 1]; if (t) m = `trade closed, ${why(t.why)} ${R(t.r)}`; } else if (s === 'wait') m = `new setup, entry ${F(r.order.entry)}`;
    if (m) toast(`${A[k].n} ${TN[r.tf]} ${sd(r.d)}: ${m}`);
  }
}
const why = w => ({ TP2: 'TP2 hit', SL: 'SL hit', BE: 'closed at entry after TP1' })[w];
let ac; function toast(m) { const e = el('div', '', m); $('toast').append(e); setTimeout(() => e.remove(), 15000); if (snd && ac) { const o = ac.createOscillator(), g = ac.createGain(); o.connect(g).connect(ac.destination); o.frequency.value = 880; g.gain.setValueAtTime(.2, ac.currentTime); g.gain.exponentialRampToValueAtTime(.001, ac.currentTime + .7); o.start(); o.stop(ac.currentTime + .7); } }

/* ---- checks before an entry ---- */
/* Dates from the official 2027 calendars of the Fed, BLS, ECB, Bank of England and Bank of Japan, read 28 Dec 2026 */
const EV = [[1799415000,"US jobs report",""],[1799847000,"US inflation (CPI)",""],[1800586800,"Bank of Japan decision (exact time not fixed)","JPY"],[1801076400,"Fed rate decision",""],[1801742400,"Bank of England decision","GBP"],[1801746900,"ECB decision","EUR"],[1801834200,"US jobs report",""],[1802352600,"US inflation (CPI)",""],[1804253400,"US jobs report",""],[1804685400,"US inflation (CPI)",""],[1805306400,"Fed rate decision",""],[1805338800,"Bank of Japan decision (exact time not fixed)","JPY"],[1805371200,"Bank of England decision","GBP"],[1805375700,"ECB decision","EUR"],[1806669000,"US jobs report",""],[1807619400,"US inflation (CPI)",""],[1808881200,"Bank of Japan decision (exact time not fixed)","JPY"],[1808935200,"Fed rate decision",""],[1808996400,"Bank of England decision","GBP"],[1809000900,"ECB decision","EUR"],[1809693000,"US jobs report",""],[1810125000,"US inflation (CPI)",""],[1812112200,"US jobs report",""],[1812564000,"Fed rate decision",""],[1812629700,"ECB decision","EUR"],[1812630600,"US inflation (CPI)",""],[1812682800,"Bank of Japan decision (exact time not fixed)","JPY"],[1813230000,"Bank of England decision","GBP"],[1814531400,"US jobs report",""],[1815568200,"US inflation (CPI)",""],[1816225200,"Bank of Japan decision (exact time not fixed)","JPY"],[1816258500,"ECB decision","EUR"],[1816797600,"Fed rate decision",""],[1816858800,"Bank of England decision","GBP"],[1817555400,"US jobs report",""],[1817987400,"US inflation (CPI)",""],[1819974600,"US jobs report",""],[1820492100,"ECB decision","EUR"],[1820925000,"US inflation (CPI)",""],[1821031200,"Fed rate decision",""],[1821092400,"Bank of England decision","GBP"],[1821582000,"Bank of Japan decision (exact time not fixed)","JPY"],[1822998600,"US jobs report",""],[1823517000,"US inflation (CPI)",""],[1824660000,"Fed rate decision",""],[1824725700,"ECB decision","EUR"],[1824778800,"Bank of Japan decision (exact time not fixed)","JPY"],[1825329600,"Bank of England decision","GBP"],[1825417800,"US jobs report",""],[1825853400,"US inflation (CPI)",""],[1826478000,"Fed rate decision",""],[1827840600,"US jobs report",""],[1828445400,"US inflation (CPI)",""],[1828958400,"Bank of England decision","GBP"],[1828962900,"ECB decision","EUR"],[1829012400,"Bank of Japan decision (exact time not fixed)","JPY"]];
const evs = k => EV.filter(e => !e[2] || k.includes(e[2]));
function news(k) { const n = Date.now() / 1000, L = evs(k), near = L.find(e => e[0] - n < 86400 && n - e[0] < 3600), next = L.find(e => e[0] > n); return { near, next, end: n > EV[EV.length - 1][0] }; }
/* Candle and level checks. A market that fails gets no BUY or SELL. */
function sane(k) {
  const D = data[k], g = A[k].g; for (const i of tfsOf(k)) { const b = D.b[i], n = b.length; if (n < 210) return `Not enough ${TN[i]} candles`;
    for (let j = 1; j < n; j++) { const x = b[j]; if (x.t <= b[j - 1].t) return `${TN[i]} candles are out of order`; if (!(x.l > 0 && x.h >= Math.max(x.o, x.c) - 1e-9 && x.l <= Math.min(x.o, x.c) + 1e-9)) return `One ${TN[i]} candle has wrong values`; if (g !== 'forex' && !(g === 'stocks' && i === '1d') && j > n - 200 && x.t - b[j - 1].t !== TF[i]) return `One ${TN[i]} candle is missing`; }
    const age = Date.now() / 1000 - b[n - 1].t; if (D.live && age > (g === 'forex' || (g === 'stocks' && i === '1d') ? 5 * 86400 : 0) + 2 * TF[i]) return `${TN[i]} data is out of date`; }
  for (const r of rowsOf[k] || []) { const p = act(r); if (p && !((p.tp2 - p.tp1) * r.d > 0 && (p.tp1 - p.entry) * r.d > 0 && (p.entry - p.sl) * r.d > 0)) return 'Entry, SL and TP are in the wrong order'; }
  return '';
}
/* oracle3's correlation rule: two equal positions whose joint risk is over 85% of their sum are one bet. Last 50 common days, decay 0.97. */
function twins(k, d) {
  const day = q => new Map(data[q].b['1d'].slice(-90).map(x => [x.t, x.c])), a0 = day(k), out = [];
  for (const q of Object.keys(A)) { if (q === k || !rowsOf[q]) continue; const D = decide(q); if (!D.d) continue; const b0 = day(q), T = [...a0.keys()].filter(t => b0.has(t)).slice(-50); if (T.length < 30) continue; const c = Engine.corr(T.map(t => a0.get(t)), T.map(t => b0.get(t))) * d * D.d; if (Math.sqrt(2 + 2 * c) / 2 > .85) out.push([q, c]); }
  return out.sort((x, y) => y[1] - x[1]);
}
/* ai-hedge-fund's drawdown tiers: half size after a 10% fall from the peak, stop after 20% */
const tier = () => { const c = +$('acc').value, k = Math.max(+$('pk').value || 0, c), dd = k ? 1 - c / k : 0; return { dd, f: dd >= .2 - 1e-9 ? 0 : dd >= .1 - 1e-9 ? .5 : 1 }; };
function safety() {
  const N = news(a), bad = sane(a), D = decide(a), d = D.d || view.d, T = D.d ? twins(a, d) : [], q = tier(), rows = [];
  rows.push([!bad, 'Data', bad || 'Candles are complete and in order']);
  rows.push(N.end ? [false, 'Big news', 'The 2027 news list has ended and needs an update'] : N.near ? [false, 'Big news', `${N.near[1]}, ${when(N.near[0])}. No new entry until 1 hour after the news.`] : [true, 'Big news', `None in the next 24 hours. Next: ${N.next[1]}, ${when(N.next[0])}`]);
  rows.push(!D.d ? [true, 'Similar trades', 'No signal in this market right now'] : T.length ? [false, 'Similar trades', `${T.slice(0, 4).map(x => A[x[0]].n).join(', ')}${T.length > 4 ? ` and ${T.length - 4} more` : ''} move with this one. It is the same bet, so take only one of them.`] : [true, 'Similar trades', 'Moves differently from the other signals']);
  rows.push(q.f === 1 ? [true, 'Account', q.dd > 0 ? `${(q.dd * 100).toFixed(1)}% below its highest value, full risk is fine` : 'No drawdown'] : [false, 'Account', q.f ? `${(q.dd * 100).toFixed(1)}% below its highest value, risk cut in half` : `${(q.dd * 100).toFixed(1)}% below its highest value, stop trading`]);
  $('safe').tBodies[0].replaceChildren(...rows.map(([ok, n, t]) => { const r = el('tr'), c = el('td'); c.append(el('b', '', n), el('div', 'mut sm', t)); r.append(c, el('td', ok ? 'buy' : 'sell', ok ? '✓ OK' : '✕ Stop')); return r; }));
  $('sub').querySelector('b')?.remove(); const no = rows.filter(x => !x[0]).map(x => x[1]); if (D.d && D.r === view && view.order && no.length) $('sub').append(el('b', 'sell', ` But stop: this check failed: “${no.join('”, “')}”.`));
  $('sec').hidden = !CIK[a]; if (CIK[a]) $('sec').href = `https://www.sec.gov/cgi-bin/browse-edgar?action=getcompany&CIK=${CIK[a]}&type=8-K`;
}
const CIK = { AAPL: '0000320193', NVDA: '0001045810', TSLA: '0001318605', MSFT: '0000789019', GOOGL: '0001652044', AMZN: '0001018724', META: '0001326801', SPY: '0000884394', PLTR: '0001321655', COIN: '0001679788', HOOD: '0001783879', INTC: '0000050863', MSTR: '0001050446' };

/* ---- chart ---- */
const tl = t => new Date(t * 1000), chart = LC.createChart($('chart'), {
  autoSize: true, layout: { background: { color: '#24162b' }, textColor: C.mut, fontFamily: 'Mukta, "Nirmala UI", sans-serif', fontSize: 13 }, grid: { vertLines: { color: '#2f1e38' }, horzLines: { color: '#2f1e38' } },
  rightPriceScale: { borderColor: C.line, scaleMargins: { top: .16, bottom: .08 } }, crosshair: { mode: 0 }, localization: { timeFormatter: when },
  timeScale: { borderColor: C.line, timeVisible: true, rightOffset: 16, tickMarkFormatter: (t, k) => k >= 3 ? tl(t).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false }) : k === 0 ? String(tl(t).getFullYear()) : tl(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) }
});
let planR = null;
const cs = chart.addSeries(LC.CandlestickSeries, { upColor: C.buy, downColor: C.sell, wickUpColor: C.buy, wickDownColor: C.sell, borderVisible: false, autoscaleInfoProvider: o => { const r = o(); if (r && planR) { const l = r.priceRange; l.minValue = Math.min(l.minValue, planR.sl, planR.tp2); l.maxValue = Math.max(l.maxValue, planR.sl, planR.tp2); } return r; } });
const ln = (c, w, s) => chart.addSeries(LC.LineSeries, { color: c, lineWidth: w, lineStyle: s, priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false });
const L = [ln('#7fb4ff', 2, 0), ln('#d79bff', 2, 0), ln(C.mut, 1, 2), ln(C.mut, 1, 2), ln(C.gold, 2, 3)], mk = LC.createSeriesMarkers(cs, []), Z = ['buy', 'sell'].map(k => { const e = el('div', 'zone'); e.style.background = C[k]; $('chart').append(e); return e; }); let pls = [];
const line = s => s.map((v, j) => v == null ? { time: view.all[j].t } : { time: view.all[j].t, value: v });
function draw(fit) {
  const rows = rowsOf[a], two = [1, -1].map(d => rows.find(r => r.id === tf + '|' + st + '|' + d)), ord = two.filter(act).sort((x, y) => rank(x) - rank(y));
  view = ord[0] || two.find(r => r.d === (two[0].all[two[0].ci].c >= two[0].ic.ema200[two[0].ci] ? 1 : -1)); const v = view, p = act(v), I = v.ia, P = v.q.p;
  document.querySelectorAll('[data-g]').forEach(b => { b.setAttribute('aria-pressed', String({ grp, a, tf, st }[b.dataset.g] === b.dataset.v)); if (b.dataset.g === 'tf') b.hidden = !tfsOf(a).includes(b.dataset.v); });
  planR = p; cs.applyOptions({ priceFormat: { type: 'price', precision: A[a].dp, minMove: 10 ** -A[a].dp } });
  cs.setData(v.all.map(x => ({ time: x.t, open: x.o, high: x.h, low: x.l, close: x.c })));
  L[0].setData(line(st === 'pullback' && P.ema === 21 ? I.ema21 : I.ema50)); L[1].setData(line(I.ema200));
  const bb = s => I.mid.map((m, i) => m == null ? null : m + s * P.k * I.sd[i]); L[2].setData(st === 'breakout' ? line(I.hh) : st === 'range' ? line(bb(1)) : []); L[3].setData(st === 'breakout' ? line(I.ll) : st === 'range' ? line(bb(-1)) : []); L[4].setData(showSt ? line(v.V.stLine) : []);
  const M = []; if (old) for (const r of two) for (const t of r.trades.slice(-30).concat(r.open ? [r.open] : [])) {
    M.push({ time: t.tin, position: t.d > 0 ? 'belowBar' : 'aboveBar', shape: t.d > 0 ? 'arrowUp' : 'arrowDown', color: t.d > 0 ? C.buy : C.sell, text: sd(t.d) }); const pos = t.d > 0 ? 'aboveBar' : 'belowBar';
    if (t.tp1hit != null) M.push({ time: r.all[t.tp1hit].t, position: pos, shape: 'circle', color: C.gold, text: 'TP1' }); if (t.why) M.push({ time: t.tout, position: pos, shape: 'square', color: t.why === 'TP2' ? C.gold : t.why === 'SL' ? C.sell : C.mut, text: t.why === 'BE' ? 'Closed at entry' : t.why });
  }
  mk.setMarkers(M.sort((x, y) => x.time - y.time)); pls.forEach(x => cs.removePriceLine(x)); pls = [];
  if (p) for (const [k, x, c] of [['TP2', p.tp2, C.buy], ['TP1', p.tp1, C.buy], [sd(p.d) + ' entry', p.entry, C.gold], ['SL', p.stop ?? p.sl, C.sell]]) pls.push(cs.createPriceLine({ price: x, color: c, lineWidth: 2, lineStyle: k.includes('entry') ? 0 : 2, axisLabelVisible: true, title: k }));
  if (fit) { const n = v.all.length, s = innerWidth < 700; chart.priceScale('right').applyOptions({ autoScale: true }); chart.timeScale().setVisibleLogicalRange({ from: n - (s ? 55 : 130), to: n + (s ? 9 : 20) }); }
  $('leg').replaceChildren(...[['#7fb4ff', 'EMA ' + (st === 'pullback' ? P.ema : 50)], ['#d79bff', 'EMA 200 (main trend)'], ...(st === 'breakout' ? [[C.mut, `High and low of the last ${P.n} candles`]] : st === 'range' ? [[C.mut, 'Bollinger band']] : []), ...(showSt ? [[C.gold, 'Supertrend']] : [])].map(([c, t]) => { const s = el('span', '', t), i = el('i'); i.style.background = c; s.prepend(i); return s; }));
  conn(); panel(); votes(); reason(); scan(); record(); markets();
}
function zones() {
  requestAnimationFrame(zones); const p = planR; if (!p || !view) { Z.forEach(z => z.style.display = 'none'); return; }
  const t = chart.timeScale(), x0 = Math.max(0, t.logicalToCoordinate(p.in ?? view.all.length - 1) ?? 0), x1 = t.width(), e = cs.priceToCoordinate(p.entry);
  [[p.tp2, 0], [p.sl, 1]].forEach(([q, k]) => { const y = cs.priceToCoordinate(q), s = Z[k].style; if (y == null || e == null || x1 <= x0) return s.display = 'none'; const H = $('chart').clientHeight - 28, top = Math.max(0, Math.min(y, e)), bot = Math.min(H, Math.max(y, e)); s.display = bot > top ? 'block' : 'none'; s.left = x0 + 'px'; s.width = x1 - x0 + 'px'; s.top = top + 'px'; s.height = bot - top + 'px'; });
}

/* ---- panels ---- */
const recd = r => r.q.te.n ? `${r.q.te.n} trades, ${Math.round(r.q.te.win * 100)}% in profit, average ${R(r.q.te.exp)}` : 'no trades';
function panel() {
  const v = view, p = act(v), px = v.all[v.all.length - 1].c, h = $('head'), s = $('sub'), D = decide(a), mine = D.d && D.r === v, side = sd(v.d);
  $('nm').textContent = A[a].n; $('px').textContent = f(px); document.title = `${A[a].n} ${f(px)}`;
  h.className = mine ? v.d > 0 ? 'buy' : 'sell' : '';
  const wait = D.why === 'data' ? `The data check found a problem: ${bads[a]}. The signal is off until it is fixed.` : D.why === 'clash' ? `BUY and SELL setups with equal records disagree, so wait.` : 'No setup with a good enough record is ready right now.';
  if (mine) { h.textContent = v.open ? `${side} is open` : `${side} ${p.type === 'stop' ? 'STOP' : 'LIMIT'} ${f(p.entry)}`; }
  else h.textContent = D.d ? `This is not the main signal` : 'WAIT: no trade now';
  const q = p ? Math.abs(p.entry - px) : 0, st1 = v.open ? `Entered ${day(p.tin)}, now at ${R((px - p.entry) * v.d / p.R0)}.` + (p.tp1hit != null ? ' TP1 was reached, so SL is now at entry.' : '') + ' Don’t enter now, it is too late.' : v.order ? `The trade has not started. Price must move ${p.entry > px ? 'up' : 'down'} ${f(q)} (${(q / px * 100).toFixed(2)}%) first.` : '';
  s.textContent = mine ? st1 : D.d ? `The main signal is ${sd(D.d)}, ${TN[D.r.tf]}, ${ST[D.r.k].name}. The chart is showing a different setup.` : wait + (p ? ` The ${side} plan below is only for learning.` : '');
  const lv = $('lv'); lv.replaceChildren(); if (p) for (const [k, x, n] of [['TP2', p.tp2, R(v.q.p.tp2)], ['TP1', p.tp1, R(v.q.p.tp1) + ', close half'], ['Entry', p.entry, ''], ['SL', p.stop ?? p.sl, p.tp1hit != null ? 'at entry' : '−1.00R']]) lv.append(el('span', '', k), el('b', k === 'SL' ? 'sell' : k[0] === 'T' ? 'buy' : '', f(x)), el('span', '', n));
  $('hist').replaceChildren(el('span', 'gr ' + v.gr, GN[v.gr]), ` ${GR[A[a].g]} ${side}: ${recd(v)}.`);
  const on = $('on'); on.replaceChildren(el('b', mine ? v.d > 0 ? 'buy' : 'sell' : '', `${mine ? side : 'WAIT'} · ${ST[st].name} · ${TN[tf]}`)); for (const x of E.VOTERS) { const z = v.V[x.k][v.ci], d = el('div'); d.append(el('span', z > 0 ? 'buy' : z < 0 ? 'sell' : 'mut', z > 0 ? '▲' : z < 0 ? '▼' : '•'), el('span', '', x.name), el('span', 'mut', x.repo)); on.append(d); }
  mc(p, px); size(); safety();
}
/* Time Machine idea from day-trader-skill: replay the last 500 candles' moves in random order */
let mcKey = ''; function mc(p, px) {
  $('mcw').hidden = !p || p.tp1hit != null; if ($('mcw').hidden) return; const v = view, key = [a, v.id, v.ci, p.entry, !!v.open].join(); if (key === mcKey) return; mcKey = key;
  const b = v.all.slice(0, v.ci + 1).slice(-501), r = b.slice(1).map((x, i) => [x.h / b[i].c, x.l / b[i].c, x.c / b[i].c]), res = Engine.replay(r, v.open ? px : p.entry, p.sl, p.tp1, p.d, 60, 10000), w = [res.t, res.s, res.n].map(x => Math.round(x * 100));
  $('mc').replaceChildren(...[C.buy, C.sell, C.mut].map((c, i) => { const e = el('i'); e.style.cssText = `background:${c};flex:${Math.max(w[i], .5)}`; return e; })); $('mct').textContent = `Replayed 10,000 times after entry: TP1 first in ${w[0]}%, SL first in ${w[1]}%${w[2] ? `, neither within 60 candles in ${w[2]}%` : ''}. Based on how the last 500 candles moved. It is not a prediction.`;
}
const VT = { st: ['Price is above the Supertrend line', 'Price is below the Supertrend line'], macd: ['Momentum points up', 'Momentum points down'], ichi: ['Price is above the cloud', 'Price is below the cloud', 'Price is inside the cloud or mixed'], smc: ['Broke the last major high', 'Broke the last major low', 'No level broken'], roc: ['Higher than 60 candles ago', 'Lower than 60 candles ago'] };
function votes() {
  const v = view, u = E.VOTERS.map(x => v.V[x.k][v.ci]), up = u.filter(x => x > 0).length, dn = u.filter(x => x < 0).length; $('vh').textContent = `5 checks: ${up} BUY, ${dn} SELL`;
  $('votes').tBodies[0].replaceChildren(...E.VOTERS.map((x, i) => { const r = el('tr'), c = el('td'); c.append(el('b', '', x.name), el('div', 'mut sm', `${VT[x.k][u[i] > 0 ? 0 : u[i] < 0 ? 1 : 2] || 'Neutral'} · ${x.repo}`)); r.append(c, el('td', u[i] > 0 ? 'buy' : u[i] < 0 ? 'sell' : 'mut', u[i] > 0 ? '▲ BUY' : u[i] < 0 ? '▼ SELL' : '• Neutral')); return r; }));
}
function reason() {
  const v = view, i = v.ci, I = v.ic, c = v.all[i].c, P = v.q.p, w = v.d > 0 ? 'above' : 'below', x = I.adx[i], ok = b => b ? '✓ ' : '✕ ', S = [], src = A[a].g === 'forex' ? 'Kraken' : A[a].g === 'stocks' && tf === '1d' ? 'Yahoo and Binance' : 'Binance futures';
  S.push(['Got the data. ', `${v.all.length} candles of ${TN[tf]} from ${src}. Decisions use closed candles only, the last one from ${day(v.all[i].t)}.` + (v.open ? ' This trade is already open, so each ✓ and ✕ below shows today’s state, not the state at entry.' : '')]);
  if (st !== 'range') { const t = (c - I.ema200[i]) * v.d > 0 && (I.ema50[i] - I.ema200[i]) * v.d > 0; S.push(['Checked the trend. ', ok(t) + `${sd(v.d)} needs both price and EMA 50 ${w} EMA 200 (${f(I.ema200[i])}).`], ['Checked trend strength. ', ok(x >= P.adx) + `ADX is ${x.toFixed(0)}, it must be ${P.adx} or more.`]); }
  else S.push(['Checked that there is no trend. ', ok(x < P.adx) + `ADX is ${x.toFixed(0)}, it must be below ${P.adx}.`]);
  S.push(['Chose the entry. ', st === 'breakout' ? `When price breaks the ${v.d > 0 ? 'high' : 'low'} of the last ${P.n} candles (${f(v.d > 0 ? I.hh[i] : I.ll[i])}).` : st === 'pullback' ? `When price comes back to EMA ${P.ema} (${f(P.ema === 21 ? I.ema21[i] : I.ema50[i])}).` : `When price reaches the ${v.d > 0 ? 'lower' : 'upper'} Bollinger band (${f(I.mid[i] - v.d * P.k * I.sd[i])}).`]);
  S.push(['Compared the 5 checks. ', P.k5 ? ok(v.votes >= P.k5) + `${v.votes} agree, at least ${P.k5} needed.` : `${v.votes} agree. The tested rule for this setup does not use them, so they are only for information.`]);
  S.push(['Measured SL and TP. ', `The market moves ${f(I.atr[i])} per candle on average (ATR). SL is ${P.sl} times that away. TP1 is ${P.tp1} times the SL distance and TP2 is ${P.tp2} times.`]);
  S.push(['Checked the past record. ', `${recd(v)}. Result: “${GN[v.gr]}”.` + (v.gr > 'B' ? ' So this setup can’t be the main signal.' : '')]);
  $('why').replaceChildren(...S.map(([b, t]) => { const l = el('li'); l.append(el('b', '', b), t); return l; }));
}
function size() {
  const p = planR, ac = +$('acc').value, rk = +$('rk').value, k = +$('cs').value; $('sz2').textContent = ''; if (!p) return $('size').textContent = 'The lot size shows when there is a plan.'; if (view.open) return $('size').textContent = 'This trade is already open, don’t enter now.'; if (!(ac > 0 && rk > 0 && k > 0)) return $('size').textContent = 'Fill in account, risk and units in 1 lot.';
  const q = tier(); if (!q.f) return $('size').textContent = 'Your account is down more than 20%. Stop trading.';
  const m = ac * rk / 100 * q.f, d = Math.abs(p.entry - p.sl) * k / (a.startsWith('USD') ? p.sl : 1), lot = Math.floor(m / d * 100 + 1e-9) / 100;
  $('size').textContent = lot >= .01 ? `${lot.toFixed(2)} lots, loss at SL $${(lot * d).toFixed(2)}` : 'Even 0.01 lot is more than this risk'; $('sz2').textContent = (q.f < 1 ? 'Your account is down more than 10%, so risk is cut in half. ' : '') + (view.gr > 'B' ? 'This setup is not reliable, so the lot size is only for learning. ' : '') + (lot >= .01 ? `About $${(lot * d * (view.q.p.tp1 + view.q.p.tp2) / 2).toFixed(2)} profit if half closes at TP1 and the rest at TP2.` : `0.01 lot would lose $${(.01 * d).toFixed(2)}, but your risk is $${m.toFixed(2)}. Skip this trade.`) + (rk > 2 ? ' Risk above 2% is too much.' : '');
}
function scan() {
  const rs = rowsOf[a].filter(act).sort((x, y) => rank(x) - rank(y)), tb = $('scan').tBodies[0]; $('scH').textContent = `All setups for ${A[a].n}`;
  tb.replaceChildren(...rs.map(r => { const p = act(r), t = el('tr', r === view ? 'on' : ''), c = el('td'), b = el('button', '', `${sd(r.d)}, ${TN[r.tf]}, ${ST[r.k].name}`); b.onclick = () => { tf = r.tf; st = r.k; manual = true; draw(true); scrollTo(0, 0); }; c.append(b); t.append(c, el('td', '', r.open ? 'Trade is open' : 'Waiting for entry')); for (const x of [p.entry, p.stop ?? p.sl, p.tp1, p.tp2]) t.append(el('td', 'n num', f(x))); const g = el('td'); g.append(el('span', 'gr ' + r.gr, GN[r.gr])); t.append(g, el('td', '', recd(r))); return t; }));
  if (!rs.length) { const t = el('tr'), d = el('td', 'mut', 'No setup right now. Not trading is also a good decision.'); d.colSpan = 8; t.append(d); tb.append(t); }
}
function record() {
  const v = view, e = v.q.te, y = v.q.y26, o = v.own; $('evt').textContent = `${GR[A[a].g]}, ${TN[tf]}, ${ST[st].name}, ${sd(v.d)} only. Data since July 2024, all markets in this group together.`;
  $('kp').replaceChildren(...[[e.n, 'trades'], [e.n ? Math.round(e.win * 100) + '%' : '–', 'in profit'], [e.n ? R(e.exp) : '–', 'average per trade'], [y.n ? R(y.exp) : '–', `2026 only (${y.n} trades)`], [o?.[0] ? R(o[2]) : '–', `${A[a].n} only (${o?.[0] || 0} trades)`], [e.n ? '−' + e.dd.toFixed(1) + 'R' : '–', 'largest drawdown']].map(([x, t]) => { const d = el('div'); d.append(el('b', '', x), el('span', '', t)); return d; }));
  $('evn').textContent = e.n < 30 ? `Only ${e.n} trades. That is too few for a firm result.` : Math.abs(e.t) < 2 ? 'This result could come from luck, so don’t rely on it.' : e.exp > 0 ? 'The result looks good, but it was picked from 75 setups, so part of it may be luck.' : 'This setup has lost money consistently.'; eq();
}
function eq() {
  const s = $('eq'), P = view.q.cv, W = s.clientWidth, H = 210; if (!W) return; if (P.length < 2) { s.innerHTML = ''; return; } const t0 = P[0][0], t1 = P[P.length - 1][0], ys = P.map(p => p[1]).concat(0), lo = Math.min(...ys), hi = Math.max(...ys), X = t => 8 + (t - t0) / ((t1 - t0) || 1) * (W - 78), Y = y => 16 + (hi - y) / ((hi - lo) || 1) * (H - 46), e = P[P.length - 1], my = t => new Date(t * 1000).toLocaleDateString('en-GB', { month: 'short', year: 'numeric' });
  s.innerHTML = `<line x1="8" x2="${W - 70}" y1="${Y(0)}" y2="${Y(0)}" stroke="${C.line}"/><polyline fill="none" stroke="${C.gold}" stroke-width="2" points="${P.map(p => X(p[0]).toFixed(1) + ',' + Y(p[1]).toFixed(1)).join(' ')}"/><text x="${X(e[0]) + 6}" y="${Y(e[1]) + 5}" fill="${C.ink}" font-size="14">${e[1] >= 0 ? '+' : '−'}${Math.abs(e[1])}R</text><text x="8" y="${H - 4}" fill="${C.mut}" font-size="13">${my(t0)}</text><text x="${W - 70}" y="${H - 4}" text-anchor="end" fill="${C.mut}" font-size="13">${my(t1)}</text>`;
}
function markets() {
  $('mkl').replaceChildren(...Object.keys(A).filter(k => A[k].g === grp).map(k => { const b = el('button', '', A[k].n), D = rowsOf[k] ? decide(k) : null; b.dataset.k = k; b.setAttribute('aria-pressed', String(k === a)); b.append(el('span', 'tag ' + (D?.d > 0 ? 'b' : D?.d < 0 ? 's' : '') + (D?.d && D.r.open ? ' o' : ''), D ? D.d ? sd(D.d) + (D.r.open ? ' open' : '') : 'WAIT' : '…')); b.onclick = () => pick(k); return b; }));
  document.querySelectorAll('[data-g=grp]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === grp)));
}

/* ---- tools and quiz ---- */
const RP = [['hummingbot', 1, 'The Supertrend and MACD checks use its rules. Compared with its own library: same on 1,500 of 1,500 candles.'], ['Vibe-Trading', 1, 'The Ichimoku and structure break checks. The original structure code looks at future candles, and that mistake is removed here.'], ['RD-Agent', 1, 'The ROC60 (momentum) check from its factor list. Its AI part was not run because it needs a key or a local AI.'], ['day-trader-skill', 1, '“Time Machine”: replays each plan 10,000 times to estimate the chance of TP1 or SL first.'], ['claude-trading-skills', 2, 'The lot size rule, and a check that signals never see future data: 240 of 240 correct.'], ['quant-trading-math', 2, 'The luck check: 3 or 4 of 75 setups would look good by luck alone.'], ['agent_skills', 1, 'Its way of teaching by asking questions, used in the quiz.'],
  ['nautilus_trader', 2, 'Re-ran the trades: entry and exit matched on 33 of 33.'], ['vectorbt', 2, 'Re-ran the trades: 33 of 33 matched.'], ['backtesting.py', 2, 'Re-ran the trades: 108 of 108 matched.'], ['jesse', 2, 'EMA, ATR, ADX and RSI numbers match, and the Supertrend line matches 99.8%.'], ['Lean', 2, 'Compared EMA, ATR and ADX numbers: they match.'], ['TradingAgents', 2, 'Compared EMA, ATR, ADX and RSI numbers: they match. Its AI analysts were not run because they need a key.'], ['LangAlpha', 2, 'Compared EMA, ATR and RSI numbers: they match. Its AI part was not run because it needs a key.'], ['freqtrade', 2, 'Compared the largest drawdown and average result: they match.'], ['ccxt', 2, 'Compared Binance and Kraken candles with it: all the same.'], ['Kronos', 2, 'Tested its AI on 720 past gold forecasts: the direction was right 46% to 50% of the time, like a coin toss. So it gets no vote in the signal.'],
  ['kraken-cli', 2, 'Used it to fetch 4,320 candles for 6 forex pairs and compared them with the Kraken data used here: all the same.'], ['CLAUDE.md-for-Opus', 2, 'Used its “planted errors” method to put 12 mistakes into the signal code on purpose. The checks first caught 8, were made stronger, and now catch 12 of 12. They found no mistakes in the real code.'], ['replica-skill', 2, 'Its test list was used to check the buttons and odd inputs.'], ['financial-services', 1, 'Its catalyst calendar method: 2027 dates for the Fed, US jobs, inflation, ECB, BoE and BoJ from their official websites. When news is close, the check says “Stop”.'], ['edgartools', 1, 'Its company list gives the SEC filing link for each stock. Reading filings automatically needs a name and email sent to the SEC, so that was not done.'], ['ai-hedge-fund', 1, 'Its risk rule: halve the lot size after a 10% fall in the account, stop after 20%. Its AI was not run because it needs a key and paid data.'], ['alpaca-mcp-server', 3, 'It does not start without a key from an Alpaca account.'], ['oracle3', 1, 'Its “similar trades” rule: when markets move together, take only one of them. Its prediction market part is not used.']];
const RS = { 1: ['A', 'Runs in the dashboard'], 2: ['B', 'Used for checking'], 3: ['D', 'Not used'] };
$('rp').tBodies[0].replaceChildren(...RP.map(([n, s, t]) => { const r = el('tr'), g = el('td'); g.append(el('span', 'gr ' + RS[s][0], RS[s][1])); r.append(el('td', '', n), g, el('td', 'w', t)); return r; }));
$('rpS').textContent = [1, 2, 3].map(s => `${RP.filter(r => r[1] === s).length} ${['', 'run inside the dashboard', 'were used for checking', 'not used, with the reason shown'][s]}`).join(', ') + '.';
const Q = [['A BUY STOP is at 100 and price is 98. When does the trade start?', ['Right now', 'When price reaches 100', 'When price falls to 95'], 1, 'A STOP order waits for its level to break. Going up from 98, which number must price reach?', 'Correct. You enter only if the level breaks.'], ['You risked $10 and the trade closed at −1R. How much did you lose?', ['$1', '$10', '$100'], 1, '1R is the amount you lose when SL is hit. How much did you risk?', 'Correct. That is why lot size always comes from the SL distance.'], ['A setup wins 40% of the time. A win is +2R and a loss is −1R. What happens over time?', ['Profit', 'Loss', 'Break even'], 0, 'Think of 10 trades: 4 wins and 6 losses. What is the total R?', 'Correct. 4 × 2 − 6 = +2R. The win rate alone is not enough.'], ['TP1 is hit. Where does SL go for the other half?', ['Leave it where it is', 'Move it to entry', 'Remove it'], 1, 'The goal now is to keep the other half from losing money. Which level does that?', 'Correct. Apart from gaps or slippage, this half can no longer lose.'], ['The dashboard says WAIT, but you feel price will go up. What do you do?', ['Take a small lot', 'Wait', 'Enter without SL'], 1, 'WAIT means no setup has a good enough record. What evidence would you be trading on?', 'Correct. Not trading is a decision too.']];
let qi = 0, score = 0; function quiz() { const b = $('qa'); if (qi >= Q.length) { const r = el('button', '', 'Play again'); r.onclick = () => { qi = score = 0; quiz(); }; b.replaceChildren(el('p', '', `${score} of ${Q.length} right on the first try.`), r); return; } const [q, o, k, hint, ok] = Q[qi], m = el('p', 'mut'); let first = true; m.setAttribute('aria-live', 'polite'); m.style.marginTop = '10px';
  b.replaceChildren(el('p', '', `${qi + 1}. ${q}`), ...o.map((t, i) => { const x = el('button', '', t); x.onclick = () => { if (i === k) { x.className = 'ok'; if (first) score++; m.textContent = ok; b.querySelectorAll('button').forEach(z => z.disabled = true); const n = el('button', '', 'Next question'); n.onclick = () => { qi++; quiz(); }; b.append(n); n.focus(); } else { x.className = 'no'; first = false; m.textContent = hint; } }; return x; }), m); }
quiz();

/* ---- controls ---- */
const seg = (id, g, o, fn) => $(id).append(...Object.entries(o).map(([k, n]) => { const b = el('button', '', n); b.dataset.g = g; b.dataset.v = k; b.onclick = () => fn(k); return b; }));
function best() { const T = tfsOf(a), D = decide(a), r = D.r || rowsOf[a].filter(act).sort((x, y) => rank(x) - rank(y))[0]; if (r) { tf = r.tf; st = r.k; } else if (!T.includes(tf)) tf = T.includes('4h') ? '4h' : T[0]; }
async function pick(k) { const g = ++gen; a = k; picked = Date.now(); grp = A[k].g; mem.set('a', k); manual = false; $('bp').value = ''; $('cs').value = mem.get('cs-' + a, A[a].cs); const had = data[k]?.live; seed(k); if (!rowsOf[k]) compute(k); best(); draw(true); if (!had) { await load(k); if (g !== gen) return; if (!manual) best(); draw(true); } else if (Date.now() - data[k].ok > 30000) { await Promise.all(tfsOf(k).map(i => tick(k, i))); if (g !== gen) return; compute(k); if (!manual) best(); draw(true); } }
seg('grp', 'grp', GR, k => { grp = k; markets(); }); seg('tfs', 'tf', TN, k => { tf = k; manual = true; draw(true); }); seg('sts', 'st', Object.fromEntries(Object.entries(ST).map(([k, v]) => [k, v.name])), k => { st = k; manual = true; draw(true); });
$('old').onclick = e => { old = !old; e.target.setAttribute('aria-pressed', String(old)); draw(); }; $('stt').onclick = e => { showSt = !showSt; e.target.setAttribute('aria-pressed', String(showSt)); draw(); };
$('snd').onclick = e => { snd = !snd; ac ??= new AudioContext(); ac.resume(); e.target.setAttribute('aria-pressed', String(snd)); if (snd) toast('Sound alert is on'); };
for (const k of ['acc', 'rk', 'pk']) { $(k).value = mem.get(k, $(k).value); $(k).oninput = () => { mem.set(k, $(k).value); size(); safety(); }; } $('cs').oninput = () => { mem.set('cs-' + a, $('cs').value); size(); };
$('bp').onchange = () => { const v = +$('bp').value, r = data[a].b[tf], c = r[r.length - 1].c; if (v && Math.abs(v / c - 1) > .05) { toast('This price is very different, please check it'); return; } off[a] = v ? v - c : 0; mem.set('off', off); for (const k in last) if (k.startsWith(a)) delete last[k]; compute(a); draw(); toast(v ? `All numbers moved ${off[a] >= 0 ? 'up' : 'down'} by ${f(Math.abs(off[a]))}` : 'Back to the original price'); };
new ResizeObserver(() => view && eq()).observe($('eq'));
zones(); 
(async () => { await pick(a); for (;;) { for (const k of Object.keys(A)) { if (k !== a) { if (data[k]?.live) { for (const i of tfsOf(k)) await tick(k, i); compute(k); } else await load(k); markets(); await new Promise(r => setTimeout(r, 1000)); } } await new Promise(r => setTimeout(r, 240000)); } })();
let n = 0, busy = false; setInterval(async () => { if (busy) return; busy = true; try { const k = a, D = data[k]; n++; if (!D.live) { if (n % 12 === 0) { await load(k); if (k === a) draw(); } return; } const slow = A[k].g === 'forex'; if (slow && n % 2) return; await Promise.all(tfsOf(k).filter(i => i === tf || n % 12 === 0).map(i => tick(k, i))); if (k !== a) return; compute(k); draw(); } finally { busy = false; } }, 5000);
globalThis.SD = { state: () => ({ a, tf, st, live: data[a].live, D: Object.fromEntries(Object.keys(rowsOf).map(k => { const d = decide(k); return [k, d.d ? sd(d.d) + ' ' + d.r.tf + ' ' + d.r.k + ' ' + d.r.gr : 'WAIT ' + d.why]; })), liveN: Object.values(data).filter(d => d.live).length }), rows: k => rowsOf[k], pick, sane, safety, decide, compute, data: k => data[k] };
}
