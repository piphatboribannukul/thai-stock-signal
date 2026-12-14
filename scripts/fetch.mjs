// ดึงราคาหุ้นไทยรายวันจาก Yahoo Finance (ดีเลย์ราว 15 นาที) แล้วสร้างโฟลเดอร์ site/ สำหรับขึ้นเว็บ
// รัน: node scripts/fetch.mjs      ทดสอบโดยไม่ต่อเน็ต: MOCK=1 node scripts/fetch.mjs
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const Core = require(path.join(ROOT, "web/core.js"));
const OUT = path.join(ROOT, "site");
const COST = 0.0017;
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function readWatchlist() {
  const txt = await fs.readFile(path.join(ROOT, "watchlist.txt"), "utf8");
  const seen = new Set();
  return txt.split(/\r?\n/).map((l) => l.replace(/#.*/, "").trim().toUpperCase().replace(/\.BK$/, ""))
    .filter((s) => /^[A-Z0-9&.\-]{1,12}$/.test(s) && !seen.has(s) && seen.add(s));
}

function mockChart(sym, k) {
  const s = Core.samples(new Date())[k % 3].rows;
  const scale = 0.4 + (k % 7) * 0.35;
  const ts = s.map((r) => Date.UTC(Math.floor(r[0] / 1e4), (Math.floor(r[0] / 100) % 100) - 1, r[0] % 100, 3) / 1000);
  const col = (i) => s.map((r) => +(r[i] * scale).toFixed(2));
  return { chart: { result: [{ meta: { symbol: sym + ".BK", longName: sym + " Public Company Limited", gmtoffset: 25200, regularMarketTime: ts[ts.length - 1] + 6 * 3600 },
    timestamp: ts, indicators: { quote: [{ open: col(1), high: col(2), low: col(3), close: col(4), volume: s.map((r) => r[5]) }] } }] } };
}

async function getChart(sym, k) {
  if (process.env.MOCK) return mockChart(sym, k);
  const q = encodeURIComponent(sym + ".BK") + "?range=5y&interval=1d&includePrePost=false";
  let last = "";
  for (let a = 0; a < 4; a++) {
    const host = a % 2 ? "query2" : "query1";
    try {
      const r = await fetch(`https://${host}.finance.yahoo.com/v8/finance/chart/${q}`, { headers: { "User-Agent": UA, Accept: "application/json" } });
      if (r.status === 404) return null;
      if (r.ok) return await r.json();
      last = "HTTP " + r.status;
    } catch (e) { last = String(e.message || e); }
    await sleep(800 * (a + 1));
  }
  throw new Error(last);
}

function toRows(json) {
  const res = json?.chart?.result?.[0];
  if (!res || !res.timestamp) return null;
  const q = res.indicators?.quote?.[0] || {}, off = res.meta?.gmtoffset ?? 25200, map = new Map();
  const r2 = (x) => Math.round(x * 100) / 100;
  for (let i = 0; i < res.timestamp.length; i++) {
    const c = q.close?.[i];
    if (c == null || !(c > 0)) continue;
    const d = new Date((res.timestamp[i] + off) * 1000), ymd = d.getUTCFullYear() * 10000 + (d.getUTCMonth() + 1) * 100 + d.getUTCDate();
    let o = q.open?.[i] ?? c, h = q.high?.[i] ?? c, l = q.low?.[i] ?? c;
    h = Math.max(h, o, c); l = Math.min(l, o, c);
    map.set(ymd, [ymd, r2(o), r2(h), r2(l), r2(c), Math.round(q.volume?.[i] || 0)]);
  }
  return { rows: [...map.values()].sort((a, b) => a[0] - b[0]), name: res.meta?.longName || res.meta?.shortName || "", time: res.meta?.regularMarketTime || 0 };
}

// วิจัยรวมทุกหุ้น: หลังเกิดสัญญาณแต่ละแบบ ราคาไปทางไหนใน 5/10/20/60 วัน เทียบกับวันทั่วไป แยกช่วงแรก 60% กับช่วงหลัง 40%
const HZ = [5, 10, 20, 60], RT = 0.0034;
function runStudy(pool) {
  if (!pool.length) return null;
  // โมเมนตัมเทียบทั้งกลุ่ม: ผลตอบแทน 6 เดือนไม่นับเดือนล่าสุด ติด 20% บนของกลุ่ม และราคาเหนือ EMA200
  const byDate = new Map();
  for (const p of pool) { const X = p.a.X; p.mom = new Array(X.n).fill(null);
    for (let i = 147; i < X.n; i++) { p.mom[i] = X.c[i - 21] / X.c[i - 147] - 1; if (!byDate.has(X.d[i])) byDate.set(X.d[i], []); byDate.get(X.d[i]).push(p.mom[i]); } }
  for (const v of byDate.values()) v.sort((x, y) => x - y);
  for (const p of pool) { const X = p.a.X, cond = new Array(X.n).fill(false);
    for (let i = Core.SIG_START - 1; i < X.n; i++) { const v = byDate.get(X.d[i]); if (!v || v.length < 20) continue; cond[i] = p.mom[i] >= v[Math.floor(v.length * 0.8)] && X.c[i] > X.ema200[i]; }
    p.sig.now.mom = cond; p.sig.ev.mom = cond.map((c, i) => i >= Core.SIG_START && c && !cond[i - 1]); }
  const brN = new Map(), brA = new Map();
  for (const p of pool) { const X = p.a.X; for (let i = 200; i < X.n; i++) { brN.set(X.d[i], (brN.get(X.d[i]) || 0) + 1); if (X.c[i] > X.ema200[i]) brA.set(X.d[i], (brA.get(X.d[i]) || 0) + 1); } }
  const breadth = new Map(); for (const [d, n] of brN) breadth.set(d, (brA.get(d) || 0) / n);
  const dates = [...byDate.keys()].sort((x, y) => x - y), split = dates[Math.floor(dates.length * 0.6)];
  const keys = Object.keys(pool[0].sig.ev), acc = {};
  const slot = () => ({ is: HZ.map(() => []), oos: HZ.map(() => []) });
  keys.concat("base").forEach((k) => (acc[k] = slot()));
  for (const p of pool) { const X = p.a.X;
    for (let i = Core.SIG_START; i < X.n - 1; i++) {
      const part = X.d[i] < split ? "is" : "oos";
      HZ.forEach((h, hi) => { if (i + h >= X.n) return; const r = X.c[i + h] / X.o[i + 1] - 1 - RT; acc.base[part][hi].push(r); for (const k of keys) if (p.sig.ev[k][i]) acc[k][part][hi].push(r); });
    } }
  const st = (a) => { if (!a.length) return { n: 0 }; const s = [...a].sort((x, y) => x - y); return { n: a.length, win: +(a.filter((x) => x > 0).length / a.length).toFixed(3), mean: +(a.reduce((x, y) => x + y, 0) / a.length).toFixed(4), med: +s[Math.floor(s.length / 2)].toFixed(4) }; };
  const out = { split, hz: HZ, sig: {} };
  for (const k of keys.concat("base")) out.sig[k] = { is: acc[k].is.map(st), oos: acc[k].oos.map(st) };
  const f = (x) => (x.n ? `${String(x.n).padStart(6)} ${(x.win * 100).toFixed(0).padStart(3)}% ${(x.mean * 100).toFixed(2).padStart(6)} ${(x.med * 100).toFixed(2).padStart(6)}` : "     0   -      -      -");
  console.log(`\nวิจัยสัญญาณ รวม ${pool.length} หุ้น แบ่งช่วงที่ ${split}  (n ชนะ% เฉลี่ย% กลาง%  หลังหักต้นทุนไปกลับ ${(RT * 100).toFixed(2)}%)`);
  HZ.forEach((h, hi) => { if (h !== 20) return; console.log(`\n== ถือ ${h} วัน ==        ช่วงแรก                      ช่วงหลัง`);
    for (const k of ["base", ...keys]) console.log(k.padEnd(9), f(out.sig[k].is[hi]), "  |", f(out.sig[k].oos[hi])); });
  out.trades = runTrades(pool, split, breadth);
  const lastD = dates[dates.length - 1]; out.market = { date: lastD, breadth: +(breadth.get(lastD) || 0).toFixed(3), above: brA.get(lastD) || 0, total: brN.get(lastD) || 0 };
  return out;
}

// จำลองซื้อขายจริงทีละไม้ต่อหุ้น: เข้าด้วยสัญญาณที่ผ่านการทดสอบ แล้วลองกติกาออกหลายแบบ
function runTrades(pool, split, breadth) {
  const ENT = { strong: ["thr80", "hi52v"], strong_up: ["thr80", "hi52v"], strong_dn: ["thr80", "hi52v"], thr80: ["thr80"], hi52v: ["hi52v"] };
  const GATE = { strong_up: (d) => (breadth.get(d) || 0) >= 0.5, strong_dn: (d) => (breadth.get(d) || 0) < 0.5 };
  const EXITS = {
    t20: (c) => c.held >= 19, t40: (c) => c.held >= 39,
    t20_ema50: (c) => c.held >= 19 || c.X.c[c.j] < c.X.ema50[c.j],
    t40_ema50: (c) => c.held >= 39 || c.X.c[c.j] < c.X.ema50[c.j],
    t20_cut8: (c) => c.held >= 19 || c.X.c[c.j] <= c.ep * 0.92,
    t40_cut8: (c) => c.held >= 39 || c.X.c[c.j] <= c.ep * 0.92,
    trail3: (c) => c.held >= 119 || c.X.c[c.j] < c.stop,
    thr45_trail: (c) => c.held >= 119 || c.X.c[c.j] < c.stop || (c.p.a.thrust.scores[c.j] != null && c.p.a.thrust.scores[c.j] < 45),
    ema50: (c) => c.held >= 119 || c.X.c[c.j] < c.X.ema50[c.j],
  };
  const res = {};
  for (const [en, keys] of Object.entries(ENT)) for (const [xn, xf] of Object.entries(EXITS)) {
    const R = { is: [], oos: [] }, hold = { is: 0, oos: 0 };
    for (const p of pool) { const X = p.a.X; let i = Core.SIG_START;
      while (i < X.n - 2) {
        if (!keys.some((k) => p.sig.ev[k][i]) || (GATE[en] && !GATE[en](X.d[i]))) { i++; continue; }
        const e = i + 1, c = { X, p, ep: X.o[e], j: e, held: 0, stop: -Infinity }; let hh = X.h[e], out = null;
        for (let j = e; j < X.n; j++) { c.j = j; c.held = j - e; if (X.h[j] > hh) hh = X.h[j]; const ns = hh - 3 * X.atr[j]; if (ns > c.stop) c.stop = ns;
          if (xf(c)) { const timed = c.held >= (xn.startsWith("t20") ? 19 : xn.startsWith("t40") ? 39 : 119); out = { j, px: timed || j + 1 >= X.n ? X.c[j] : X.o[j + 1] }; break; } }
        if (!out) break;
        const part = X.d[i] < split ? "is" : "oos"; R[part].push(out.px / c.ep - 1 - RT); hold[part] += out.j - e + 1; i = out.j + 1;
      } }
    const st = (a, h) => { if (!a.length) return { n: 0 }; const w = a.filter((x) => x > 0), l = a.filter((x) => x <= 0), m = (v) => (v.length ? v.reduce((x, y) => x + y, 0) / v.length : 0);
      return { n: a.length, win: +(w.length / a.length).toFixed(3), mean: +m(a).toFixed(4), aw: +m(w).toFixed(4), al: +m(l).toFixed(4), days: Math.round(h / a.length) }; };
    res[en + "|" + xn] = { is: st(R.is, hold.is), oos: st(R.oos, hold.oos) };
  }
  const f = (x) => (x.n ? `${String(x.n).padStart(4)} ${(x.win * 100).toFixed(0).padStart(3)}% ${(x.mean * 100).toFixed(2).padStart(6)} +${(x.aw * 100).toFixed(1).padStart(4)}/${(x.al * 100).toFixed(1).padStart(5)} ${String(x.days).padStart(3)}ว` : "   0");
  console.log("\n== จำลองซื้อขาย (n ชนะ% เฉลี่ย% กำไรเฉลี่ย/ขาดทุนเฉลี่ย วันถือ) ==   ช่วงแรก                      | ช่วงหลัง");
  for (const [k, v] of Object.entries(res)) console.log(k.padEnd(20), f(v.is), " |", f(v.oos));
  return res;
}

async function readHoldings() {
  let txt = ""; try { txt = await fs.readFile(path.join(ROOT, "holdings.txt"), "utf8"); } catch { return []; }
  return txt.split(/\r?\n/).map((l) => l.replace(/#.*/, "").trim()).filter(Boolean).map((l) => { const p = l.split(/[,\s]+/);
    const d = (p[2] || "").match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/); return { s: (p[0] || "").toUpperCase().replace(/\.BK$/, ""), buy: parseFloat(p[1]), date: d ? +d[1] * 10000 + +d[2] * 100 + +d[3] : null }; })
    .filter((h) => /^[A-Z0-9&.\-]{1,12}$/.test(h.s));
}

async function main() {
  const list = await readWatchlist(), holds = await readHoldings();
  for (const h of holds) if (!list.includes(h.s)) list.push(h.s);
  await fs.rm(OUT, { recursive: true, force: true });
  await fs.mkdir(path.join(OUT, "data/h"), { recursive: true });
  await fs.cp(path.join(ROOT, "web"), OUT, { recursive: true });

  const stocks = [], failed = [], pool = [], bySym = new Map();
  let maxTime = 0, next = 0;
  async function worker() {
    while (next < list.length) {
      const k = next++, sym = list[k];
      try {
        const got = toRows((await getChart(sym, k)) || {});
        if (!got || got.rows.length < 30) { failed.push(sym + " (ไม่พบข้อมูล)"); continue; }
        const rows = got.rows, n = rows.length, last = rows[n - 1], prev = rows[n - 2];
        const a = Core.analyze(rows, COST);
        maxTime = Math.max(maxTime, got.time);
        await fs.writeFile(path.join(OUT, "data/h", sym + ".json"), JSON.stringify({ s: sym, name: got.name, rows }));
        const e = { k, s: sym, name: got.name, last: last[4], prev: prev[4], date: last[0], n,
          state: a.error ? null : a.state, score: a.error ? null : a.last.score,
          thrust: a.error || a.thrust.score == null ? null : Math.round(a.thrust.score), vol: a.error ? null : a.vol.label };
        stocks.push(e); bySym.set(sym, { e, a, rows });
        if (!a.error && n > Core.SIG_START + 80) { const p = { sym, a, sig: Core.signals(a) }; pool.push(p); bySym.get(sym).p = p; }
      } catch (e) { failed.push(sym + " (" + e.message + ")"); }
      if (!process.env.MOCK) await sleep(250);
    }
  }
  await Promise.all([worker(), worker(), worker()]);
  stocks.sort((a, b) => a.k - b.k).forEach((s) => delete s.k);

  const study = runStudy(pool);

  // หุ้นที่เพิ่งเกิดสัญญาณซื้อแรงใน 3 วันทำการล่าสุด และระดับ EMA50 ที่ใช้เป็นเส้นออก
  const r2 = (x) => Math.round(x * 100) / 100;
  for (const { e, a, p } of bySym.values()) {
    if (a.error) continue; const X = a.X, n = X.n; e.ema50 = r2(X.ema50[n - 1]);
    let hh = 0; for (let j = Math.max(0, n - 250); j < n; j++) if (X.h[j] > hh) hh = X.h[j]; e.hi52 = +(X.c[n - 1] / hh).toFixed(3);
    if (!p) continue; const pick = [];
    for (const k of ["thr80", "hi52v"]) for (let b = 0; b < 3; b++) if (p.sig.ev[k][n - 1 - b]) { pick.push({ k, date: X.d[n - 1 - b] }); break; }
    if (pick.length) e.pick = pick;
  }

  // หุ้นที่ถืออยู่: ขายเมื่อราคาปิดหลุด EMA50 หรือถือครบ 20 วันทำการ
  const holdings = holds.map((h) => { const b = bySym.get(h.s); if (!b || b.a.error) return { s: h.s, buy: h.buy || null, date: h.date, error: "ยังไม่มีข้อมูลราคา" };
    const X = b.a.X, n = X.n, last = X.c[n - 1], ema = X.ema50[n - 1], days = h.date ? X.d.filter((d) => d > h.date).length : null, reasons = [];
    if (last < ema) reasons.push("ราคาปิดหลุด EMA50"); if (days != null && days >= 20) reasons.push("ถือครบ " + days + " วันทำการ เกินระยะ 20 วันที่ทดสอบไว้");
    if (b.a.state === "sell") reasons.push("ระบบ 5 เงื่อนไขส่งสัญญาณขาย");
    return { s: h.s, buy: h.buy || null, date: h.date, last, pl: h.buy ? +(last / h.buy - 1).toFixed(4) : null, days, ema50: r2(ema), gap: +(last / ema - 1).toFixed(4),
      action: reasons.some((r) => !r.startsWith("ระบบ")) ? "sell" : last / ema - 1 < 0.02 ? "watch" : "hold", reasons, state: b.a.state, bar: X.d[n - 1] }; });

  const asOf = maxTime ? new Date(maxTime * 1000).toISOString() : null, built = new Date().toISOString();
  await fs.writeFile(path.join(OUT, "data/index.json"), JSON.stringify({
    built, asOf, source: process.env.MOCK ? "mock" : "Yahoo Finance", delayMin: 15, repo: process.env.GITHUB_REPOSITORY || "", study, market: study ? study.market : null, holdings, stocks, failed }));
  const picks = stocks.filter((s) => s.pick).map((s) => ({ s: s.s, last: s.last, ema50: s.ema50, thrust: s.thrust, signals: s.pick }));
  await fs.writeFile(path.join(OUT, "data/alerts.json"), JSON.stringify({ built, asOf, barDate: stocks[0] ? stocks[0].date : null, market: study ? study.market : null, holdings, picks,
    counts: stocks.reduce((m, s) => ((m[s.state || "na"] = (m[s.state || "na"] || 0) + 1), m), {}) }, null, 1));
  const by = {}; stocks.forEach((s) => (by[s.state || "na"] = (by[s.state || "na"] || 0) + 1));
  console.log(`\nสำเร็จ ${stocks.length}/${list.length} ตัว`, JSON.stringify(by));
  if (study) console.log("สภาพตลาด:", JSON.stringify(study.market));
  console.log("สัญญาณซื้อแรง:", picks.map((p) => `${p.s} ${p.last} [${p.signals.map((x) => x.k + "@" + x.date).join(",")}]`).join(" | ") || "ไม่มี");
  console.log("หุ้นที่ถือ:", holdings.map((h) => `${h.s} ${h.action || h.error}`).join(" | ") || "ยังไม่ได้ใส่");
  if (failed.length) console.log("ไม่สำเร็จ:", failed.join(", "));
  if (stocks.length < Math.max(3, list.length * 0.5)) { console.error("ดึงข้อมูลได้น้อยเกินไป ยกเลิกการขึ้นเว็บรอบนี้"); process.exit(1); }
}
main().catch((e) => { console.error(e); process.exit(1); });
