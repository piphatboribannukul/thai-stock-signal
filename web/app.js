(function () {
"use strict";
var $ = function (id) { return document.getElementById(id); };
var LC = window.LightweightCharts, app = $("app"), LS = "thaisignal.web.v1";
var TM = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."];
var CALL = { buy: "ซื้อ", hold: "ถือ", sell: "ขาย", wait: "รอ" };
var VOL = { in: "เงินไหลเข้า", out: "เงินไหลออก", mixed: "ยังไม่ชัด", none: "ไม่มีข้อมูลวอลุ่ม" };
var st = { idx: null, sym: null, rows: null, a: null, range: 252, cost: 0.17, cap: 100000, risk: 1, tab: "signal", filter: "all",
  show: { ema: true, stop: true, rsi: true, macd: false, obv: true }, hist: {}, timeIdx: {} };

function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
function thDate(d) { var y = Math.floor(d / 10000), m = Math.floor(d / 100) % 100; return (d % 100) + " " + TM[m - 1] + " " + String((y + 543) % 100).padStart(2, "0"); }
function tstr(d) { var y = Math.floor(d / 10000), m = Math.floor(d / 100) % 100, dd = d % 100; return y + "-" + String(m).padStart(2, "0") + "-" + String(dd).padStart(2, "0"); }
function px(x) { return x == null || !isFinite(x) ? "–" : x.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
function baht(x) { return x.toLocaleString("en-US", { maximumFractionDigits: 0 }); }
function pct(x, sign) { if (x == null || !isFinite(x)) return "–"; return (sign && x > 0 ? "+" : "") + (x * 100).toFixed(1) + "%"; }
function cls(x) { return x > 0 ? "up" : x < 0 ? "down" : ""; }
function vol(x) { return x >= 1e9 ? (x / 1e9).toFixed(2) + "B" : x >= 1e6 ? (x / 1e6).toFixed(2) + "M" : x >= 1e3 ? (x / 1e3).toFixed(1) + "K" : String(x); }
function css(n) { return getComputedStyle(document.documentElement).getPropertyValue(n).trim(); }
function bkkToday() { var p = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Bangkok", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date()); return +p.replace(/-/g, ""); }

function loadPrefs() { try { var j = JSON.parse(localStorage.getItem(LS) || "null"); if (!j) return; ["range", "cost", "cap", "risk", "filter"].forEach(function (k) { if (j[k] != null) st[k] = j[k]; }); if (j.show) Object.keys(st.show).forEach(function (k) { if (typeof j.show[k] === "boolean") st.show[k] = j.show[k]; }); st._sym = j.sym; } catch (e) {} }
function savePrefs() { try { localStorage.setItem(LS, JSON.stringify({ range: st.range, cost: st.cost, cap: st.cap, risk: st.risk, filter: st.filter, show: st.show, sym: st.sym })); } catch (e) {} }

/* ---------- กราฟ ---------- */
var C = { bg: css("--bg"), ink: css("--ink"), muted: css("--muted"), line: css("--line"), up: css("--up"), down: css("--down"), accent: css("--accent"), ema2: css("--ema2") };
function mk(el, opt) {
  return LC.createChart($(el), Object.assign({
    autoSize: true,
    layout: { background: { color: C.bg }, textColor: C.muted, fontFamily: '"IBM Plex Sans Thai", system-ui, sans-serif', fontSize: 11 },
    grid: { vertLines: { color: "rgba(255,255,255,.035)" }, horzLines: { color: "rgba(255,255,255,.05)" } },
    rightPriceScale: { borderColor: C.line, minimumWidth: 66 },
    timeScale: { borderColor: C.line, rightOffset: 5, minBarSpacing: 0.4 },
    crosshair: { mode: LC.CrosshairMode.Normal },
    handleScroll: { vertTouchDrag: false },
    localization: { locale: "th-TH" }
  }, opt || {}));
}
var subLayout = { background: { color: C.bg }, textColor: C.muted, fontFamily: '"IBM Plex Sans Thai", system-ui, sans-serif', fontSize: 11, attributionLogo: false };
var noAxis = { layout: subLayout, timeScale: { visible: false, borderColor: C.line, rightOffset: 5, minBarSpacing: 0.4 } };
var quiet = { priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false };
var ch = {}, se = {};
function buildCharts() {
  ch.main = mk("cMain");
  se.held = ch.main.addHistogramSeries(Object.assign({ priceScaleId: "held", color: "rgba(31,184,148,.08)", priceFormat: { type: "volume" } }, quiet));
  ch.main.priceScale("held").applyOptions({ scaleMargins: { top: 0, bottom: 0 }, visible: false });
  se.vol = ch.main.addHistogramSeries(Object.assign({ priceScaleId: "vol", priceFormat: { type: "volume" } }, quiet));
  ch.main.priceScale("vol").applyOptions({ scaleMargins: { top: 0.84, bottom: 0 }, visible: false });
  se.candle = ch.main.addCandlestickSeries({ upColor: C.up, downColor: C.down, wickUpColor: C.up, wickDownColor: C.down, borderVisible: false });
  ch.main.priceScale("right").applyOptions({ scaleMargins: { top: 0.09, bottom: 0.2 } });
  se.ema200 = ch.main.addLineSeries(Object.assign({ color: C.ema2, lineWidth: 2 }, quiet));
  se.ema50 = ch.main.addLineSeries(Object.assign({ color: C.accent, lineWidth: 2 }, quiet));
  se.stop = ch.main.addLineSeries(Object.assign({ color: C.down, lineWidth: 1, lineStyle: LC.LineStyle.Dashed, lineType: LC.LineType.WithSteps }, quiet));

  ch.rsi = mk("cRsi", noAxis);
  se.rsi = ch.rsi.addLineSeries({ color: C.ink, lineWidth: 1.5, priceLineVisible: false, autoscaleInfoProvider: function () { return { priceRange: { minValue: 10, maxValue: 90 } }; } });
  [30, 70].forEach(function (v) { se.rsi.createPriceLine({ price: v, color: C.muted, lineWidth: 1, lineStyle: LC.LineStyle.Dotted, axisLabelVisible: true, title: "" }); });

  ch.macd = mk("cMacd", noAxis);
  se.hist = ch.macd.addHistogramSeries(Object.assign({}, quiet));
  se.macd = ch.macd.addLineSeries(Object.assign({ color: C.ink, lineWidth: 1.5 }, quiet));
  se.sig = ch.macd.addLineSeries(Object.assign({ color: C.muted, lineWidth: 1 }, quiet));

  ch.obv = mk("cObv", noAxis);
  se.obv = ch.obv.addLineSeries({ color: C.accent, lineWidth: 2, priceLineVisible: false, priceFormat: { type: "volume" } });
  se.obvMa = ch.obv.addLineSeries(Object.assign({ color: C.muted, lineWidth: 1, priceFormat: { type: "volume" } }, quiet));

  ch.eq = mk("cEq", { layout: subLayout, crosshair: { mode: LC.CrosshairMode.Magnet } });
  se.eqB = ch.eq.addLineSeries(Object.assign({ color: C.muted, lineWidth: 1.5 }, quiet, { lastValueVisible: true }));
  se.eqS = ch.eq.addAreaSeries({ lineColor: C.accent, topColor: "rgba(242,182,60,.22)", bottomColor: "rgba(242,182,60,0)", lineWidth: 2, priceLineVisible: false });

  var syncing = false, group = [ch.main, ch.rsi, ch.macd, ch.obv];
  group.forEach(function (c) {
    c.timeScale().subscribeVisibleLogicalRangeChange(function (r) {
      if (syncing || !r) return; syncing = true;
      group.forEach(function (o) { if (o !== c) o.timeScale().setVisibleLogicalRange(r); });
      syncing = false;
    });
  });
  ch.main.subscribeCrosshairMove(function (p) {
    var t = p && p.time; if (t && typeof t === "object") t = t.year + "-" + String(t.month).padStart(2, "0") + "-" + String(t.day).padStart(2, "0");
    legend(t != null && st.timeIdx[t] != null ? st.timeIdx[t] : null);
  });
}
function series(arr, X, f) { var out = new Array(X.n); for (var i = 0; i < X.n; i++) { var v = arr[i]; out[i] = v == null ? { time: X.t[i] } : (f ? f(v, i) : { time: X.t[i], value: v }); } return out; }
function setRange() {
  if (!st.a || st.a.error) return; var n = st.a.X.n;
  if (!st.range) ch.main.timeScale().fitContent(); else ch.main.timeScale().setVisibleLogicalRange({ from: n - st.range - 0.5, to: n + 4 });
  var r = ch.main.timeScale().getVisibleLogicalRange(); if (r) [ch.rsi, ch.macd, ch.obv].forEach(function (o) { o.timeScale().setVisibleLogicalRange(r); });
}
function drawCharts() {
  var a = st.a; if (!a || a.error) { Object.keys(se).forEach(function (k) { se[k].setData([]); }); se.candle.setMarkers([]); return; }
  var X = a.X; X.t = X.d.map(tstr); st.timeIdx = {}; X.t.forEach(function (t, i) { st.timeIdx[t] = i; });
  se.candle.setData(X.t.map(function (t, i) { return { time: t, open: X.o[i], high: X.h[i], low: X.l[i], close: X.c[i] }; }));
  se.vol.setData(X.t.map(function (t, i) { return { time: t, value: X.v[i], color: X.c[i] >= X.o[i] ? "rgba(31,184,148,.42)" : "rgba(240,80,110,.42)" }; }));
  se.held.setData(X.t.map(function (t, i) { return a.comp.held[i] ? { time: t, value: 1 } : { time: t }; }));
  se.ema50.setData(st.show.ema ? series(X.ema50, X) : []);
  se.ema200.setData(st.show.ema ? series(X.ema200, X) : []);
  se.stop.setData(st.show.stop ? series(a.cw.stop, X) : []);
  var mk2 = [];
  a.comp.buys.forEach(function (i) { mk2.push({ time: X.t[i], position: "belowBar", color: C.up, shape: "arrowUp", text: "ซื้อ" }); });
  a.comp.sells.forEach(function (i) { mk2.push({ time: X.t[i], position: "aboveBar", color: C.down, shape: "arrowDown", text: "ขาย" }); });
  mk2.sort(function (p, q) { return p.time < q.time ? -1 : 1; }); se.candle.setMarkers(mk2);
  se.rsi.setData(series(X.rsi, X));
  se.hist.setData(series(X.hist, X, function (v, i) { return { time: X.t[i], value: v, color: v >= 0 ? "rgba(31,184,148,.55)" : "rgba(240,80,110,.55)" }; }));
  se.macd.setData(series(X.macd, X)); se.sig.setData(series(X.sig, X));
  se.obv.setData(series(X.obv, X)); se.obvMa.setData(series(X.obvMa, X));
  var S = a.start, eS = [], eB = [];
  for (var i = S; i < X.n; i++) { eS.push({ time: X.t[i], value: a.comp.curve[i] * 100 }); eB.push({ time: X.t[i], value: a.bh.curve[i] * 100 }); }
  se.eqS.setData(eS); se.eqB.setData(eB); ch.eq.timeScale().fitContent();
  setRange(); legend(null);
}
function legend(i) {
  var a = st.a; if (!a || a.error) { $("lgMain").textContent = ""; return; } var X = a.X; if (i == null) i = X.n - 1;
  var chg = i > 0 ? X.c[i] / X.c[i - 1] - 1 : 0;
  $("qOhlc").innerHTML = "<span>" + thDate(X.d[i]) + "</span><span>เปิด <b>" + px(X.o[i]) + "</b></span><span>สูง <b>" + px(X.h[i]) + "</b></span><span>ต่ำ <b>" + px(X.l[i]) + "</b></span><span>ปิด <b class=\"" + cls(chg) + "\">" + px(X.c[i]) + " " + pct(chg, true) + "</b></span><span>วอลุ่ม <b>" + vol(X.v[i]) + "</b></span>";
  $("lgMain").innerHTML = (st.show.ema ? '<i style="color:' + C.accent + '">EMA50 ' + px(X.ema50[i]) + '</i><i style="color:' + C.ema2 + '">EMA200 ' + px(X.ema200[i]) + "</i>" : "") + (st.show.stop && a.cw.stop[i] != null ? '<i style="color:' + C.down + '">จุดขาย ' + px(a.cw.stop[i]) + "</i>" : "") + (a.cw.score[i] != null ? "<i>ผ่าน " + a.cw.score[i] + "/5</i>" : "");
  $("lgRsi").textContent = X.rsi[i] != null ? X.rsi[i].toFixed(1) : "";
  $("lgMacd").textContent = X.macd[i] != null && X.sig[i] != null ? X.macd[i].toFixed(2) + " / " + X.sig[i].toFixed(2) : "";
  $("lgObv").textContent = vol(Math.abs(X.obv[i])) === "0" ? "" : (X.obv[i] < 0 ? "-" : "") + vol(Math.abs(X.obv[i])) + (X.obvMa[i] != null ? (X.obv[i] > X.obvMa[i] ? " เหนือค่าเฉลี่ย" : " ต่ำกว่าค่าเฉลี่ย") : "");
}
function applyPanes() {
  $("pRsi").hidden = !st.show.rsi; $("pMacd").hidden = !st.show.macd; $("pObv").hidden = !st.show.obv;
  [].forEach.call($("toggles").children, function (b) { b.setAttribute("aria-pressed", !!st.show[b.dataset.k]); });
  var vis = [["rsi", ch.rsi], ["macd", ch.macd], ["obv", ch.obv]].filter(function (p) { return st.show[p[0]]; });
  ch.main.applyOptions({ timeScale: { visible: !vis.length } });
  [ch.rsi, ch.macd, ch.obv].forEach(function (c) { c.applyOptions({ timeScale: { visible: false } }); });
  if (vis.length) vis[vis.length - 1][1].applyOptions({ timeScale: { visible: true } });
}

/* ---------- แผงสัญญาณ ---------- */
function renderQuote() {
  var e = st.idx.stocks.find(function (s) { return s.s === st.sym; }) || {}, a = st.a;
  $("qSym").textContent = st.sym; $("qName").textContent = e.name || ""; document.title = st.sym + " " + (a && !a.error ? CALL[a.state] + " " + px(a.last.close) : "") + " | สัญญาณหุ้นไทย";
  if (!a || a.error) { $("qPx").textContent = ""; $("qChg").textContent = ""; return; }
  var c = a.last.close / a.last.prev - 1; $("qPx").textContent = px(a.last.close);
  $("qChg").textContent = (a.last.close - a.last.prev > 0 ? "+" : "") + px(a.last.close - a.last.prev) + " (" + pct(c, true) + ")"; $("qChg").className = cls(c);
}
function renderSig() {
  var a = st.a, h;
  if (!a) h = "";
  else if (a.error) { app.dataset.state = "wait"; h = '<div class="call">–</div><p class="sub">' + esc(a.error) + "</p>"; }
  else {
    app.dataset.state = a.state; var L = a.last, X = a.X, sub;
    if (a.state === "buy") sub = "เกิดสัญญาณซื้อเมื่อ " + thDate(X.d[a.since]) + (a.since === L.i ? " ซื้อที่ราคาเปิดวันทำการถัดไป" : "");
    else if (a.state === "hold") { var ot = a.comp.openTrade; sub = "ถือมาตั้งแต่ " + thDate(X.d[ot ? ot.ei : a.since]) + (ot ? " ตอนนี้ " + pct(ot.ret, true) + " จากราคาซื้อ " + px(ot.ep) : ""); }
    else if (a.state === "sell") sub = "สัญญาณขายเมื่อ " + thDate(X.d[a.since]) + (a.reason === "stop" ? " เพราะราคาปิดหลุดจุดขาย" : " เพราะผ่านไม่ถึง 3 เงื่อนไข");
    else sub = "ยังไม่เข้าเงื่อนไขซื้อ ต้องผ่าน 4 ใน 5 ข้อ และราคาอยู่เหนือ EMA200";
    var m = ""; for (var i = 0; i < 5; i++) m += '<span class="' + (i < L.score ? "on" : "") + '"></span>';
    var stop = L.stop != null ? L.stop : L.initStop, live = L.date === bkkToday() && st.idx.asOf && new Date(st.idx.asOf).getUTCHours() < 10;
    h = '<div class="call">' + CALL[a.state] + '</div><p class="sub">' + sub + '</p><div class="meter" role="img" aria-label="ผ่าน ' + L.score + ' จาก 5 เงื่อนไข">' + m + "<b>ผ่าน " + L.score + "/5</b></div>" +
      '<div class="facts"><div><span>' + (L.stop != null ? "จุดขาย" : "จุดตัดขาดทุนถ้าซื้อ") + "</span><b>" + px(stop) + "</b></div><div><span>ต่ำกว่าราคาล่าสุด</span><b>" + pct(1 - stop / L.close) + "</b></div><div><span>คะแนนแรงส่ง</span><b>" + (a.thrust.score != null ? a.thrust.score.toFixed(0) : "–") + "/100</b></div><div><span>วอลุ่มสะสม</span><b>" + VOL[a.vol.label] + "</b></div></div>" +
      '<p class="asof">' + (live ? "ราคาระหว่างวันของ " + thDate(L.date) + " แท่งยังไม่ปิด สัญญาณเปลี่ยนได้จนกว่าตลาดปิด" : "คิดจากราคาปิด " + thDate(L.date) + " ใช้สำหรับวันทำการถัดไป") + "</p>";
  }
  $("sigDesk").innerHTML = h; $("sigMobile").innerHTML = h;
}
var LAB = [["ราคาใกล้จุดสูงสุด 1 ปี", 30], ["โมเมนตัม 6 เดือน ไม่นับเดือนล่าสุด", 25], ["เทรนด์เรียบ ไม่แกว่งไปมา", 20], ["วอลุ่มวันขึ้นมากกว่าวันลง", 15], ["ความผันผวนกำลังหดตัว", 10]];
function renderDetail() {
  var a = st.a; if (!a || a.error) { ["reasons", "volBox", "labBars", "sizeOut"].forEach(function (k) { $(k).innerHTML = ""; }); $("labN").textContent = "–"; $("labPill").textContent = ""; return; }
  var L = a.last, X = a.X, i0 = L.i, rs = X.rsi[i0];
  var rows = [["ราคาล่าสุดเหนือ EMA200", px(X.c[i0]) + " / " + px(X.ema200[i0])], ["EMA50 เหนือ EMA200", px(X.ema50[i0]) + " / " + px(X.ema200[i0])], ["MACD เหนือเส้นสัญญาณ", X.macd[i0].toFixed(2) + " / " + X.sig[i0].toFixed(2)], ["RSI เกิน 50" + (rs > 70 ? " (เกิน 70 แล้ว ราคาร้อนแรง)" : ""), rs.toFixed(0)], ["ADX เกิน 20 และ +DI นำ", X.adx[i0].toFixed(0) + " และ " + X.pdi[i0].toFixed(0) + "/" + X.mdi[i0].toFixed(0)]];
  $("reasons").innerHTML = rows.map(function (r, j) { var ok = L.conds[j]; return '<li><span class="tick' + (ok ? "" : " no") + '" role="img" aria-label="' + (ok ? "ผ่าน" : "ไม่ผ่าน") + '">' + (ok ? "✓" : "✕") + "</span><span>" + r[0] + '</span><span class="v">' + r[1] + "</span></li>"; }).join("");
  var v = a.vol;
  $("volBox").innerHTML = '<div class="volcall ' + (v.label === "in" ? "up" : v.label === "out" ? "down" : "muted") + '">' + VOL[v.label] + "</div>" + (v.has ? '<div class="kv"><span>OBV เทียบค่าเฉลี่ย 20 วัน</span><span class="' + (v.obvUp ? "up" : "down") + '">' + (v.obvUp ? "อยู่เหนือ" : "อยู่ต่ำกว่า") + '</span><span>Chaikin Money Flow 20 วัน</span><span class="' + cls(v.cmf) + '">' + (v.cmf > 0 ? "+" : "") + v.cmf.toFixed(2) + '</span></div><p class="hint">นับว่าไหลเข้าเมื่อ OBV อยู่เหนือค่าเฉลี่ยและ CMF เกิน +0.05 ตัวเลขนี้ประเมินจากราคากับวอลุ่ม ไม่ได้บอกว่าใครเป็นผู้ซื้อ</p>' : "");
  var t = a.thrust;
  if (t.score == null) { $("labN").textContent = "–"; $("labPill").textContent = ""; $("labBars").innerHTML = ""; }
  else { $("labN").innerHTML = t.score.toFixed(0) + "<small> / 100</small>"; $("labPill").className = "pill " + t.state; $("labPill").textContent = CALL[t.state];
    $("labBars").innerHTML = LAB.map(function (l, j) { var p = t.parts[j]; return '<div class="bw"><span>' + l[0] + '</span><span class="muted">' + (p * l[1]).toFixed(0) + "/" + l[1] + '</span><span class="t"><i style="width:' + (p * 100).toFixed(0) + '%"></i></span></div>'; }).join(""); }
  renderSize();
}
function renderSize() {
  var a = st.a, o = $("sizeOut"); if (!a || a.error) { o.textContent = ""; return; } var L = a.last, stop = L.stop != null ? L.stop : L.initStop, per = L.close - stop;
  if (!(per > 0)) { o.textContent = "ราคาอยู่ต่ำกว่าจุดขายแล้ว ระบบไม่ให้เปิดไม้ใหม่"; return; }
  var riskAmt = st.cap * st.risk / 100, sh = Math.floor(riskAmt / per / 100) * 100, mx = Math.floor(st.cap / L.close / 100) * 100, capped = sh > mx; if (capped) sh = mx;
  if (sh < 100) { o.innerHTML = "เงินที่ยอมเสีย <b>" + baht(riskAmt) + "</b> บาท ไม่พอซื้อ 100 หุ้นที่ระยะตัดขาดทุน " + px(per) + " บาทต่อหุ้น"; return; }
  var val = sh * L.close;
  o.innerHTML = "ซื้อ <b>" + sh.toLocaleString() + " หุ้น</b> ราว <b>" + baht(val) + "</b> บาท คิดเป็น " + pct(val / st.cap) + " ของพอร์ต ถ้าหลุดจุดขายที่ " + px(stop) + " จะเสียราว <b>" + baht(sh * per) + "</b> บาท" + (capped ? " จำนวนหุ้นถูกจำกัดด้วยเงินทั้งพอร์ต" : "") + (a.state === "wait" || a.state === "sell" ? '<br><span class="hint">ตอนนี้ยังไม่มีสัญญาณซื้อ ตัวเลขนี้ไว้ดูล่วงหน้า</span>' : "");
}
function renderTest() {
  var a = st.a; if (!a || a.error) { ["tiles", "cmpBody", "trBody", "halfBody"].forEach(function (k) { $(k).innerHTML = ""; }); $("accPeriod").textContent = a ? a.error : ""; $("accNote").textContent = ""; $("halfNote").textContent = ""; return; }
  var s = a.comp.stats, b = a.bh.stats, X = a.X, n = X.n, S = a.start, M = a.mid;
  $("accPeriod").textContent = "ถ้าทำตามสัญญาณนี้ตั้งแต่ " + thDate(X.d[S]) + " ถึง " + thDate(X.d[n - 1]) + " ราว " + ((n - S) / 245).toFixed(1) + " ปี หักค่าคอมฯ " + st.cost + "% ต่อข้าง";
  function tile(k, v, sub, c) { return '<div class="tile"><div class="k">' + k + '</div><div class="v ' + (c || "") + '">' + v + '</div><div class="s">' + sub + "</div></div>"; }
  $("tiles").innerHTML = tile("ชนะ", s.n ? pct(s.winRate) : "–", s.n ? s.wins + " จาก " + s.n + " รอบ" : "ยังไม่มีรอบที่ปิดแล้ว") + tile("ผลตอบแทนรวม", pct(s.total, true), "ซื้อแล้วถือ " + pct(b.total, true), cls(s.total)) + tile("รอบชนะ เฉลี่ย", pct(s.avgWin, true), "รอบแพ้ เฉลี่ย " + pct(s.avgLoss)) + tile("ขาดทุนสูงสุดระหว่างทาง", pct(s.maxDD), "ซื้อแล้วถือ " + pct(b.maxDD), "down");
  var win = s.total > b.total, lessDD = s.maxDD > b.maxDD, t = [(win ? "ชนะ" : "แพ้") + "ซื้อแล้วถือ " + (Math.abs(s.total - b.total) * 100).toFixed(0) + " จุด", (win === lessDD ? "และ" : "แต่") + "ขาดทุนระหว่างทาง" + (lessDD ? "น้อยกว่า" : "มากกว่า")];
  if (s.n < 10) t.push("มีแค่ " + s.n + " รอบ ยังน้อยเกินกว่าจะเชื่ออัตราชนะ");
  $("accNote").textContent = t.join(" ");
  $("cmpBody").innerHTML = a.table.map(function (r) { var q = r.r.stats, bh = r.key === "bh"; return '<tr class="' + (r.key === "comp" ? "me" : bh ? "bh" : "") + '"><td>' + r.name + "</td><td>" + (bh ? "–" : (!q.n && r.r.openTrade) ? "ถืออยู่" : q.n) + "</td><td>" + (bh || !q.n ? "–" : (q.winRate * 100).toFixed(0) + "%") + '</td><td class="' + (bh ? "" : cls(q.total)) + '">' + pct(q.total, true) + "</td><td>" + pct(q.maxDD) + "</td></tr>"; }).join("");
  function hv(c) { return [c[M] / c[S] - 1, c[n - 1] / c[M] - 1, c[n - 1] / c[S] - 1]; }
  var H = [["ระบบ 5 เงื่อนไข", hv(a.comp.curve), "me"], ["คะแนนแรงส่ง", hv(a.thrust.r.curve), "me"], ["ซื้อแล้วถือ", hv(a.bh.curve), "bh"]];
  $("halfBody").innerHTML = H.map(function (r) { return '<tr class="' + r[2] + '"><td>' + r[0] + "</td>" + r[1].map(function (v) { return '<td class="' + (r[2] === "bh" ? "" : cls(v)) + '">' + pct(v, true) + "</td>"; }).join("") + "</tr>"; }).join("");
  function w(k) { return (H[k][1][0] > H[2][1][0] ? 1 : 0) + (H[k][1][1] > H[2][1][1] ? 1 : 0); }
  function say(nm, x) { return nm + (x === 2 ? " ชนะทั้งสองครึ่ง" : x === 1 ? " ชนะครึ่งเดียว" : " แพ้ทั้งสองครึ่ง"); }
  $("halfNote").textContent = say("ระบบ 5 เงื่อนไข", w(0)) + " " + say("คะแนนแรงส่ง", w(1)) + " ควรดูหลายตัวก่อนเชื่อ";
  var tr = a.comp.trades.slice(); if (a.comp.openTrade) tr.push(a.comp.openTrade);
  $("trBody").innerHTML = tr.length ? tr.reverse().slice(0, 60).map(function (x) { return "<tr><td>" + thDate(X.d[x.ei]) + " ถึง " + (x.open ? "ยังถืออยู่" : thDate(X.d[x.xi])) + "</td><td>" + px(x.ep) + "</td><td>" + px(x.xp) + '</td><td class="' + cls(x.ret) + '">' + pct(x.ret, true) + "</td></tr>"; }).join("") : '<tr><td colspan="4" class="muted">ยังไม่มีรอบซื้อขายในช่วงที่ทดสอบ</td></tr>';
}

/* ---------- รายการเฝ้าดู ---------- */
function renderWatch() {
  var all = st.idx.stocks, cnt = { all: all.length, pick: 0, buy: 0, hold: 0, sell: 0, wait: 0 }; all.forEach(function (s) { if (cnt[s.state] != null) cnt[s.state]++; if (s.pick) cnt.pick++; });
  $("filters").innerHTML = [["all", "ทั้งหมด"], ["pick", "ซื้อแรง"], ["buy", "ซื้อ"], ["hold", "ถือ"], ["sell", "ขาย"], ["wait", "รอ"]].map(function (f) { return '<button type="button" data-f="' + f[0] + '" aria-pressed="' + (st.filter === f[0]) + '">' + f[1] + " " + cnt[f[0]] + "</button>"; }).join("");
  var list = all.filter(function (s) { return st.filter === "all" || (st.filter === "pick" ? !!s.pick : s.state === st.filter); });
  $("wList").innerHTML = list.length ? list.map(rowHtml).join("") : '<p class="empty">ไม่มีหุ้นในกลุ่มนี้ตอนนี้</p>';
}
function rowHtml(s) { var c = s.prev ? s.last / s.prev - 1 : 0, g = s.state || "na"; return '<button type="button" class="w-row" data-s="' + esc(s.s) + '" aria-pressed="' + (s.s === st.sym) + '"><span class="nm"><b>' + esc(s.s) + "</b><small>" + esc(s.name || "") + '</small></span><span class="pr"><b>' + px(s.last) + '</b><small class="' + cls(c) + '">' + pct(c, true) + '</small></span><span class="badge ' + g + '">' + (CALL[g] || "–") + "</span></button>"; }
$("wList").addEventListener("click", function (e) { var b = e.target.closest(".w-row"); if (b) { select(b.dataset.s); if (window.innerWidth < 1000) window.scrollTo({ top: 0 }); } });
$("filters").addEventListener("click", function (e) { var b = e.target.closest("button"); if (!b) return; st.filter = b.dataset.f; savePrefs(); renderWatch(); });

/* ---------- ค้นหา ---------- */
var q = $("q"), sug = $("sug");
function suggest() {
  var v = q.value.trim().toUpperCase().replace(/\.BK$/, ""); if (!v || !st.idx) { sug.hidden = true; return; }
  var m = st.idx.stocks.filter(function (s) { return s.s.indexOf(v) === 0; }).concat(st.idx.stocks.filter(function (s) { return s.s.indexOf(v) > 0 || (s.name || "").toUpperCase().indexOf(v) >= 0 && s.s.indexOf(v) < 0; })).slice(0, 8);
  sug.innerHTML = m.length ? m.map(function (s, i) { return '<button type="button" role="option" data-s="' + esc(s.s) + '" class="' + (i ? "" : "on") + '"><span><b>' + esc(s.s) + '</b> <small class="muted">' + esc(s.name || "") + '</small></span><span class="badge ' + (s.state || "na") + '">' + (CALL[s.state] || "–") + "</span></button>"; }).join("")
    : "<p>ยังไม่มี " + esc(v) + " ในรายการ" + (st.idx.repo ? ' เพิ่มชื่อได้ที่ <a href="https://github.com/' + esc(st.idx.repo) + '/edit/main/watchlist.txt" target="_blank" rel="noopener">watchlist.txt</a> แล้วรอรอบอัปเดตถัดไป' : " เพิ่มชื่อในไฟล์ watchlist.txt แล้วรอรอบอัปเดตถัดไป") + "</p>";
  sug.hidden = false;
}
q.addEventListener("input", suggest); q.addEventListener("focus", suggest);
q.addEventListener("keydown", function (e) { if (e.key === "Enter") { var b = sug.querySelector("button"); if (b && !sug.hidden) pick(b.dataset.s); } else if (e.key === "Escape") { sug.hidden = true; } });
sug.addEventListener("click", function (e) { var b = e.target.closest("button"); if (b) pick(b.dataset.s); });
document.addEventListener("click", function (e) { if (!e.target.closest(".search")) sug.hidden = true; });
function pick(s) { q.value = ""; sug.hidden = true; q.blur(); select(s); }

/* ---------- ควบคุม ---------- */
$("rangeSeg").addEventListener("click", function (e) { var b = e.target.closest("button"); if (!b) return; st.range = +b.dataset.r; markRange(); savePrefs(); setRange(); });
function markRange() { [].forEach.call($("rangeSeg").children, function (x) { x.setAttribute("aria-pressed", +x.dataset.r === st.range); }); }
$("toggles").addEventListener("click", function (e) { var b = e.target.closest("button"); if (!b) return; st.show[b.dataset.k] = !st.show[b.dataset.k]; savePrefs(); applyPanes(); drawCharts(); });
$("tabs").addEventListener("click", function (e) { var b = e.target.closest("button"); if (!b) return; st.tab = b.dataset.tab; [].forEach.call($("tabs").children, function (x) { if (x === b) x.setAttribute("aria-current", "page"); else x.removeAttribute("aria-current"); }); ["signal", "test", "cmp", "trades", "how"].forEach(function (t) { $("tab-" + t).hidden = t !== st.tab; }); if (st.tab === "test") ch.eq.timeScale().fitContent(); });
function bind(id, key, min, max) { var el = $(id); el.value = st[key]; el.addEventListener("input", function () { var v = parseFloat(el.value); if (!isFinite(v) || v < min || v > max) return; st[key] = v; savePrefs(); if (key === "cost") { analyze(); renderAll(); } else renderSize(); }); }

/* ---------- ข้อมูล ---------- */
function analyze() { st.a = st.rows ? Core.analyze(st.rows, st.cost / 100) : null; }
function renderAll() { renderQuote(); renderSig(); renderDetail(); renderTest(); renderWatch(); drawCharts(); }
function select(sym) {
  st.sym = sym; savePrefs(); try { history.replaceState(null, "", "#" + sym); } catch (e) {}
  var key = sym + "|" + st.idx.built, hit = st.hist[key];
  var p = hit ? Promise.resolve(hit) : fetch("data/h/" + encodeURIComponent(sym) + ".json?v=" + encodeURIComponent(st.idx.built)).then(function (r) { if (!r.ok) throw new Error("โหลดข้อมูล " + sym + " ไม่ได้"); return r.json(); }).then(function (j) { st.hist[key] = j; return j; });
  return p.then(function (j) { if (st.sym !== sym) return; st.rows = j.rows; analyze(); renderAll(); })
    .catch(function (e) { if (st.sym !== sym) return; st.rows = null; st.a = { error: e.message }; renderAll(); });
}
function renderStatus() {
  var i = st.idx, t = i.asOf ? new Date(i.asOf).toLocaleString("th-TH", { timeZone: "Asia/Bangkok", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "–";
  $("status").innerHTML = "ราคาล่าสุด <b>" + esc(t) + " น.</b><br>" + esc(i.source || "") + " ช้ากว่าตลาดราว " + (i.delayMin || 15) + " นาที";
  var ed = $("editList"); if (i.repo) { ed.href = "https://github.com/" + i.repo + "/edit/main/watchlist.txt"; ed.hidden = false; }
}
function loadIndex(first) {
  return fetch("data/index.json?t=" + Date.now()).then(function (r) { if (!r.ok) throw new Error("no index"); return r.json(); }).then(function (j) {
    var changed = !st.idx || st.idx.built !== j.built; st.idx = j; renderStatus(); window.ThaiSignalIndex = j; if (window.ThaiSignalPages) window.ThaiSignalPages.render(j);
    if (first) { var h = decodeURIComponent(location.hash.slice(1)).toUpperCase(), has = function (s) { return s && j.stocks.some(function (x) { return x.s === s; }); }; return select(has(h) ? h : has(st._sym) ? st._sym : j.stocks[0].s); }
    if (changed) return select(st.sym);
  });
}
window.addEventListener("hashchange", function () { var h = decodeURIComponent(location.hash.slice(1)).toUpperCase(); if (st.idx && h && h !== st.sym && st.idx.stocks.some(function (x) { return x.s === h; })) select(h); });

loadPrefs(); buildCharts(); applyPanes(); markRange();
bind("inCost", "cost", 0, 2); bind("inCap", "cap", 1, 1e12); bind("inRisk", "risk", 0.1, 10);
loadIndex(true).catch(function () { $("qSym").textContent = "ยังไม่มีข้อมูลราคา"; $("qName").textContent = "รอบดึงราคาครั้งแรกยังไม่เสร็จ ลองโหลดหน้านี้ใหม่ในอีกสักครู่"; });
setInterval(function () { if (!document.hidden) loadIndex(false).catch(function () {}); }, 5 * 60 * 1000);
})();

/* ---------- หน้าคัดหุ้นซื้อ และหน้าหุ้นที่ถือ ---------- */
(function () {
"use strict";
var $ = function (id) { return document.getElementById(id); };
var TM = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."];
var NAME = { thr80: "คะแนนแรงส่งถึง 80", hi52v: "ทำจุดสูงสุด 1 ปี พร้อมวอลุ่ม 1.5 เท่า", hi52: "ทำจุดสูงสุด 1 ปี", hi52v25: "จุดสูงสุด 1 ปี วอลุ่ม 2.5 เท่า", hi120v: "จุดสูงสุด 6 เดือน พร้อมวอลุ่ม", thr: "คะแนนแรงส่งถึง 70", comp: "ระบบ 5 เงื่อนไข", don55: "ทะลุสูงสุด 55 วัน", golden: "EMA50 ตัดขึ้น EMA200", macdup: "MACD ตัดขึ้นในขาขึ้น", rsi2: "RSI 2 วันต่ำกว่า 10 ในขาขึ้น", obvhi: "OBV ทำจุดสูงสุด 60 วัน", squeeze: "บีบตัวแล้วทะลุกรอบบน", pull: "ย่อแล้วกลับตัวในขาขึ้น", gapvol: "วันพุ่งแรง วอลุ่ม 3 เท่า", rsi14os: "RSI ต่ำกว่า 30", bblow: "หลุดกรอบล่าง Bollinger ในขาขึ้น", dd3: "ลง 3 วันติดในขาขึ้น", vcp: "ผันผวนหดแล้วทะลุพร้อมวอลุ่ม", mom: "โมเมนตัมติด 20% บนของกลุ่ม",
  x_stop: "ปิดหลุดจุดขาย 3 ATR", x_score: "คะแนนเหลือ 2 จาก 5", x_ema50: "ปิดหลุด EMA50", x_macd: "MACD ตัดลง", x_don20: "หลุดต่ำสุด 20 วัน", x_rsi70: "RSI หลุด 70", x_lo52: "ทำจุดต่ำสุด 1 ปี", x_ema200: "ปิดหลุด EMA200", x_death: "EMA50 ตัดลง EMA200", x_dump: "วันร่วงแรง วอลุ่ม 3 เท่า", x_thr45: "คะแนนแรงส่งต่ำกว่า 45", x_adx: "−DI นำ และ ADX เกิน 25" };
var SHORT = { thr80: "แรงส่ง 80", hi52v: "สูงสุด 1 ปี + วอลุ่ม" };
function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
function thDate(d) { var y = Math.floor(d / 10000), m = Math.floor(d / 100) % 100; return (d % 100) + " " + TM[m - 1] + " " + String((y + 543) % 100).padStart(2, "0"); }
function px(x) { return x == null || !isFinite(x) ? "–" : x.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
function pp(x, s) { return x == null || !isFinite(x) ? "–" : (s && x > 0 ? "+" : "") + (x * 100).toFixed(1) + "%"; }
function pt(x) { return (x > 0 ? "+" : "") + (x * 100).toFixed(1); }
function cls(x) { return x > 0.0005 ? "up" : x < -0.0005 ? "down" : ""; }
var idx = null;

function render(i) {
  idx = i; var S = i.study, stocks = i.stocks || [];
  var picks = stocks.filter(function (s) { return s.pick; }).sort(function (a, b) { return (b.thrust || 0) - (a.thrust || 0); });
  var hold = i.holdings || [], nSell = hold.filter(function (h) { return h.action === "sell"; }).length;
  var vb = $("views").children; vb[1].innerHTML = "คัดหุ้นซื้อ<i>" + picks.length + "</i>"; vb[2].innerHTML = "หุ้นที่ถือ" + (hold.length ? "<i>" + (nSell ? "ขาย " + nSell : hold.length) + "</i>" : "");
  // สภาพตลาด
  var m = i.market, T = S && S.trades, up = T && T["strong_up|t20_ema50"], dn = T && T["strong_dn|t20_ema50"];
  function line(lbl, r) { if (!r) return ""; var n = (r.is.n || 0) + (r.oos.n || 0); if (!n) return ""; var w = ((r.is.win || 0) * (r.is.n || 0) + (r.oos.win || 0) * (r.oos.n || 0)) / n, mu = ((r.is.mean || 0) * (r.is.n || 0) + (r.oos.mean || 0) * (r.oos.n || 0)) / n; return "<li>" + lbl + ": " + n + " ไม้ ชนะ " + (w * 100).toFixed(0) + '% เฉลี่ย <b class="' + cls(mu) + '">' + pp(mu, true) + "</b> ต่อไม้</li>"; }
  $("pkMarket").innerHTML = m ? "<h2>สภาพตลาดวันนี้</h2><div class=\"mkt\"><div class=\"big\">" + (m.breadth * 100).toFixed(0) + "%</div><div>ของหุ้นในรายการอยู่เหนือ EMA200<br><span class=\"muted\">" + m.above + " จาก " + m.total + " ตัว ณ " + thDate(m.date) + "</span></div><div class=\"bar\" role=\"img\" aria-label=\"" + (m.breadth * 100).toFixed(0) + " เปอร์เซ็นต์\"><i style=\"width:" + (m.breadth * 100).toFixed(0) + "%\"></i></div></div>" +
    "<p class=\"verdict\">" + (m.breadth >= 0.5 ? "หุ้นส่วนใหญ่เป็นขาขึ้น" : "หุ้นส่วนใหญ่ยังเป็นขาลง") + "</p><ul class=\"plain hint\">" + line("สัญญาณซื้อแรงที่เกิดตอนหุ้นเกินครึ่งอยู่เหนือ EMA200", up) + line("ที่เกิดตอนหุ้นไม่ถึงครึ่งอยู่เหนือ EMA200", dn) + "</ul>" : "<h2>สภาพตลาดวันนี้</h2><p class=\"hint\">ยังไม่มีข้อมูล</p>";
  // รายการซื้อแรง
  function sym(s) { return '<button type="button" class="lnk" data-s="' + esc(s.s) + '">' + esc(s.s) + "</button><small>" + esc(s.name || "") + "</small>"; }
  $("pkBody").innerHTML = picks.length ? picks.map(function (s) { var c = s.prev ? s.last / s.prev - 1 : 0; return "<tr><td>" + sym(s) + "</td><td>" + px(s.last) + '<small class="' + cls(c) + '">' + pp(c, true) + "</small></td><td>" + s.pick.map(function (p) { return '<span class="sigchip">' + SHORT[p.k] + " " + thDate(p.date) + "</span>"; }).join("") + "</td><td>" + (s.thrust != null ? s.thrust : "–") + "</td><td>" + px(s.ema50) + "<small>ต่ำกว่าราคา " + pp(1 - s.ema50 / s.last) + "</small></td></tr>"; }).join("") : '<tr><td colspan="5" class="muted">วันนี้ไม่มีหุ้นเข้าเกณฑ์ สัญญาณแบบนี้เกิดไม่บ่อย การไม่มีสัญญาณก็เป็นข้อมูล</td></tr>';
  var near = stocks.filter(function (s) { return !s.pick && s.thrust != null && s.thrust >= 70 && s.thrust < 80; }).sort(function (a, b) { return b.thrust - a.thrust; }).slice(0, 12);
  $("nearBody").innerHTML = near.length ? near.map(function (s) { return "<tr><td>" + sym(s) + "</td><td>" + px(s.last) + "</td><td>" + s.thrust + "</td><td>" + (s.hi52 != null ? pp(1 - s.hi52) : "–") + "</td></tr>"; }).join("") : '<tr><td colspan="4" class="muted">ไม่มี</td></tr>';
  // สถิติย้อนหลังของชุดสัญญาณ
  var R = T && T["strong|t20_ema50"];
  if (R && S) {
    $("pkHint").textContent = "รวมทุกหุ้นในรายการ ซื้อราคาเปิดวันถัดจากสัญญาณ ขายเมื่อปิดหลุด EMA50 หรือครบ 20 วันทำการ หักค่าคอมฯ ไปกลับ 0.34% ถือทีละไม้ต่อหุ้น";
    var row = function (lbl, r) { return r && r.n ? "<tr><td>" + lbl + "</td><td>" + r.n + "</td><td>" + (r.win * 100).toFixed(0) + '%</td><td class="' + cls(r.mean) + '">' + pp(r.mean, true) + '</td><td class="up">' + pp(r.aw, true) + '</td><td class="down">' + pp(r.al) + "</td></tr>" : ""; };
    $("pkStat").innerHTML = row("ก่อน " + thDate(S.split), R.is) + row("ตั้งแต่ " + thDate(S.split), R.oos);
    var h20 = S.hz.indexOf(20), b = S.sig.base;
    $("pkNote").textContent = "วันทั่วไปในช่วงแรกให้ผลเฉลี่ย " + pp(b.is[h20].mean, true) + " ใน 20 วัน และช่วงหลัง " + pp(b.oos[h20].mean, true) + " สัญญาณช่วยให้ดีกว่าวันทั่วไป แต่ช่วงที่ตลาดลง ไม้เฉลี่ยก็ยังขาดทุนได้";
    var keysB = Object.keys(S.sig).filter(function (k) { return k !== "base" && k.indexOf("x_") !== 0; }), keysS = Object.keys(S.sig).filter(function (k) { return k.indexOf("x_") === 0; });
    var edge = function (k) { var v = S.sig[k]; return { k: k, a: v.is[h20].n ? v.is[h20].mean - b.is[h20].mean : null, o: v.oos[h20].n ? v.oos[h20].mean - b.oos[h20].mean : null, w: v.oos[h20].win, n: (v.is[h20].n || 0) + (v.oos[h20].n || 0) }; };
    var eb = keysB.map(edge).sort(function (x, y) { return Math.min(y.a, y.o) - Math.min(x.a, x.o); });
    $("resBuy").innerHTML = eb.map(function (e) { var pass = e.a > 0.01 && e.o > 0.01; return '<tr class="' + (pass ? "pass" : "") + '"><td>' + (NAME[e.k] || e.k) + (pass ? "<small>ดีกว่าวันทั่วไปเกิน 1 จุดทั้งสองช่วง</small>" : "") + '</td><td class="' + cls(e.a) + '">' + pt(e.a) + '</td><td class="' + cls(e.o) + '">' + pt(e.o) + "</td><td>" + (e.w != null ? (e.w * 100).toFixed(0) + "%" : "–") + "</td><td>" + e.n + "</td></tr>"; }).join("");
    var es = keysS.map(edge).sort(function (x, y) { return Math.max(x.a, x.o) - Math.max(y.a, y.o); });
    $("resSell").innerHTML = es.map(function (e) { return "<tr><td>" + (NAME[e.k] || e.k) + '</td><td class="' + cls(e.a) + '">' + pt(e.a) + '</td><td class="' + cls(e.o) + '">' + pt(e.o) + "</td><td>" + e.n + "</td></tr>"; }).join("");
    var good = es.filter(function (e) { return e.a < -0.005 && e.o < -0.005; });
    $("sellNote").textContent = good.length ? "ที่ราคาลงต่อมากกว่าวันทั่วไปเกินครึ่งจุดทั้งสองช่วงมีแค่: " + good.map(function (e) { return NAME[e.k]; }).join(", ") : "ไม่มีสัญญาณขายตัวไหนที่ราคาลงต่อมากกว่าวันทั่วไปอย่างชัดเจนทั้งสองช่วง สัญญาณขายจึงทำหน้าที่จำกัดความเสียหายและบังคับวินัย ไม่ได้ทำนายว่าราคาจะลงต่อ";
  }
  // หุ้นที่ถือ
  var ACT = { sell: "ขาย", hold: "ถือต่อ", watch: "เฝ้าดู" };
  $("hdBody").innerHTML = hold.length ? hold.map(function (h) { if (h.error) return "<tr><td>" + esc(h.s) + '</td><td colspan="6" class="muted">' + esc(h.error) + "</td></tr>"; return '<tr><td><button type="button" class="lnk" data-s="' + esc(h.s) + '">' + esc(h.s) + "</button>" + (h.date ? "<small>ซื้อ " + thDate(h.date) + "</small>" : "") + "</td><td>" + px(h.buy) + "</td><td>" + px(h.last) + '</td><td class="' + cls(h.pl) + '">' + pp(h.pl, true) + "</td><td>" + (h.days != null ? h.days + " วันทำการ" : "–") + "</td><td>" + px(h.ema50) + '<small>ราคาอยู่' + (h.gap >= 0 ? "เหนือ " : "ต่ำกว่า ") + pp(Math.abs(h.gap)) + '</small></td><td><span class="act is-' + h.action + '">' + ACT[h.action] + "</span>" + (h.reasons.length ? "<small>" + h.reasons.map(esc).join(" และ ") + "</small>" : "") + "</td></tr>"; }).join("") : '<tr><td colspan="7" class="muted">ยังไม่ได้ใส่หุ้นที่ถือ</td></tr>';
  $("hdHint").innerHTML = "เพิ่มหรือลบหุ้นที่ถือได้โดยบอก Claude ว่าซื้อตัวไหน ราคาเท่าไร วันไหน" + (i.repo ? ' หรือแก้ไฟล์ <a href="https://github.com/' + esc(i.repo) + '/edit/main/holdings.txt" target="_blank" rel="noopener">holdings.txt</a> เอง' : "") + " ระบบคิดจากราคาปิดล่าสุดของแต่ละวัน";
}
function show(v) {
  ["chart", "picks", "hold"].forEach(function (k) { $("v-" + k).hidden = k !== v; });
  [].forEach.call($("views").children, function (b) { b.setAttribute("aria-pressed", b.dataset.v === v); });
  $("chartTools").hidden = v !== "chart"; $("left").scrollTop = 0; if (window.innerWidth < 1000) window.scrollTo({ top: 0 });
  if (v === "chart") window.dispatchEvent(new Event("resize"));
}
$("views").addEventListener("click", function (e) { var b = e.target.closest("button"); if (b) show(b.dataset.v); });
document.addEventListener("click", function (e) { var b = e.target.closest(".lnk"); if (!b) return; show("chart"); location.hash = "#" + b.dataset.s; });
document.addEventListener("click", function (e) { if (e.target.closest(".w-row") || e.target.closest(".sug button")) show("chart"); });
window.ThaiSignalPages = { render: render };
if (window.ThaiSignalIndex) render(window.ThaiSignalIndex);
})();
