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
  HZ.forEach((h, hi) => { if (h === 5) return; console.log(`\n== ถือ ${h} วัน ==        ช่วงแรก                      ช่วงหลัง`);
    for (const k of ["base", ...keys]) console.log(k.padEnd(9), f(out.sig[k].is[hi]), "  |", f(out.sig[k].oos[hi])); });
  return out;
}

async function main() {
  const list = await readWatchlist();
  await fs.rm(OUT, { recursive: true, force: true });
  await fs.mkdir(path.join(OUT, "data/h"), { recursive: true });
  await fs.cp(path.join(ROOT, "web"), OUT, { recursive: true });

  const stocks = [], failed = [], pool = [];
  let maxTime = 0, next = 0;
  async function worker() {
    while (next < list.length) {
      const k = next++, sym = list[k];
      try {
        const got = toRows((await getChart(sym, k)) || {});
        if (!got || got.rows.length < 30) { failed.push(sym + " (ไม่พบข้อมูล)"); continue; }
        const rows = got.rows, n = rows.length, last = rows[n - 1], prev = rows[n - 2];
        const a = Core.analyze(rows, COST);
        if (!a.error && n > Core.SIG_START + 80) pool.push({ sym, a, sig: Core.signals(a) });
        maxTime = Math.max(maxTime, got.time);
        await fs.writeFile(path.join(OUT, "data/h", sym + ".json"), JSON.stringify({ s: sym, name: got.name, rows }));
        stocks.push({ k, s: sym, name: got.name, last: last[4], prev: prev[4], date: last[0], n,
          state: a.error ? null : a.state, score: a.error ? null : a.last.score,
          thrust: a.error || a.thrust.score == null ? null : Math.round(a.thrust.score), vol: a.error ? null : a.vol.label });
      } catch (e) { failed.push(sym + " (" + e.message + ")"); }
      if (!process.env.MOCK) await sleep(250);
    }
  }
  await Promise.all([worker(), worker(), worker()]);
  stocks.sort((a, b) => a.k - b.k).forEach((s) => delete s.k);

  const study = runStudy(pool);
  await fs.writeFile(path.join(OUT, "data/index.json"), JSON.stringify({
    built: new Date().toISOString(), asOf: maxTime ? new Date(maxTime * 1000).toISOString() : null,
    source: process.env.MOCK ? "mock" : "Yahoo Finance", delayMin: 15, study, repo: process.env.GITHUB_REPOSITORY || "", stocks, failed }));
  const by = {}; stocks.forEach((s) => (by[s.state || "na"] = (by[s.state || "na"] || 0) + 1));
  console.log(`สำเร็จ ${stocks.length}/${list.length} ตัว`, JSON.stringify(by));
  if (stocks.length) console.log("ตัวอย่าง:", stocks.slice(0, 4).map((s) => `${s.s} ${s.last} (${s.date}) ${s.state} ${s.score}/5 n=${s.n}`).join(" | "));
  if (failed.length) console.log("ไม่สำเร็จ:", failed.join(", "));
  if (stocks.length < Math.max(3, list.length * 0.5)) { console.error("ดึงข้อมูลได้น้อยเกินไป ยกเลิกการขึ้นเว็บรอบนี้"); process.exit(1); }
}
main().catch((e) => { console.error(e); process.exit(1); });
