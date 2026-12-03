/* Teacher view of everyone's personal rules: short games with bots + 1 phone; The 67 Event forced after round 2.
   Run from the repo root with python3 -m http.server 8765. */
"use strict";
const { chromium } = require("playwright");
const fs = require("fs");
const BASE = "http://localhost:8765/logic-over-luck/";
let fails = 0;
const ok = (c, m) => { console.log((c ? "ผ่าน  " : "ไม่ผ่าน ") + m); if (!c) fails++; };
(async () => {
  const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox"] });
  for (const ev of (process.argv[2] || "locked,aura,brainrot").split(",")) {
    console.log("== " + ev);
    const ctx = await browser.newContext({ acceptDownloads: true });
    await ctx.route(/cdn\.jsdelivr|fonts\.g/, (r) => r.abort());
    const errors = [];
    const host = await ctx.newPage(); host.on("pageerror", (e) => errors.push("host: " + e.message));
    await host.setViewportSize({ width: 1920, height: 1080 });
    await host.goto(BASE);
    await host.evaluate(() => { localStorage.clear(); localStorage.setItem("lol-cfg", JSON.stringify({ room: "ทดสอบ", revAuto: 1, howto: 0, anim: 0, sound: 0, tBuild: 8, tPick: 4, tRr: 3, tRev: 1, tVote: 4, tBreak: 6, tLocked: 6, tAura: 4, tEv: 4 })); });
    await host.goto(BASE + "?test#host");
    await host.waitForFunction(() => window.H && H.code);
    const code = await host.evaluate(() => H.code);
    const spy = await ctx.newPage();
    await spy.goto(BASE + "engine.js");
    await spy.evaluate((c) => { window.LOG = []; const b = new BroadcastChannel("lol-" + c); b.onmessage = (e) => LOG.push(JSON.stringify(e.data)); }, code);
    const ph = await ctx.newPage(); ph.on("pageerror", (e) => errors.push("phone: " + e.message));
    await ph.setViewportSize({ width: 390, height: 844 });
    await ph.goto(BASE + "#join=" + code); await ph.waitForSelector("#jn");
    await ph.fill("#jn", "แพรว"); await ph.click("[data-p=join]");
    await ph.waitForSelector("text=เข้าห้องแล้ว", { timeout: 15000 });
    await host.bringToFront();
    await host.evaluate(() => addBots(9));
    await host.click("[data-h=start]");
    await host.evaluate((e) => { H.force67 = { round: 2, idx: [1], ev: e }; }, ev);
    /* the phone never builds (auto rule); everything else: bots. The Sigma Lord (a bot) picks the event before the bots act */
    await host.waitForFunction(() => H.phase === "ev", null, { timeout: 200000, polling: 30 });
    await host.evaluate((e) => hostAct(H.players[1], { a: "ev", ev: e }), ev);
    await host.waitForFunction(() => H.phase === "end", null, { timeout: 400000, polling: 500 });
    const d = await host.evaluate(() => H.players.map((p) => ({ name: p.name, lord: p.lord, rlog: p.rlog, rstat: p.rstat, hist: p.hist, accH: p.accH, acc: p.acc, cond: p.cond, eff: p.eff })));
    ok(await host.evaluate(() => H.ev.pick) === ev, "Event ที่เกิดคือ " + ev);
    ok(d.every((p) => p.rstat.length === 12), "ทุกคนมีสถิติครบ 12 รอบ");
    ok(d[0].rlog[0].how === "auto" && d.slice(1).every((p) => p.rlog[0].how === "start" && p.rlog[0].r === 0), "กฎก่อนเกม: มือถือที่ไม่ส่ง = สุ่มให้, บอท = สร้างเอง");
    let cons = true, consMsg = "";
    d.forEach((p) => {
      p.rstat.forEach((s, k) => {
        const cur = p.rlog.filter((g) => (g.r === 0 ? 1 : g.r + 1) <= s.r).pop();
        if (!cur || cur.c !== s.c || cur.e !== s.e) { cons = false; consMsg = p.name + " r" + s.r; }
        if (s.rp !== p.hist[k] || s.acc !== p.accH[k]) { cons = false; consMsg = p.name + " pts r" + s.r; }
        if ((s.e === "random") !== !!s.re) { cons = false; consMsg = p.name + " random"; }
      });
      const last = p.rlog[p.rlog.length - 1];
      if (last.c !== p.cond || last.e !== p.eff) { cons = false; consMsg = p.name + " last"; }
    });
    ok(cons, "กฎที่บันทึกตรงกับกฎที่ใช้คิดคะแนนทุกรอบ และคะแนนรอบ/คะแนนสะสมตรง " + consMsg);
    const hows = [].concat(...d.map((p) => p.rlog.map((g) => g.how + "@" + g.r)));
    const cnt = (h) => hows.filter((x) => x.startsWith(h + "@")).length;
    console.log("   การเปลี่ยน:", ["break", "locked", "lockAuto", "aura", "auraAuto", "brainrot"].map((h) => h + " " + cnt(h)).join(", "));
    if (ev === "locked") ok(d.every((p) => p.rlog.some((g) => /^lock/.test(g.how) && g.r === 2)), "Locked In: ทุกคนมีการเปลี่ยนหลังรอบ 2");
    if (ev === "aura") ok(d[1].rlog.some((g) => /^aura/.test(g.how) && g.r === 2) && d.filter((p) => p.rlog.some((g) => /^aura/.test(g.how))).length === 1, "Aura: เฉพาะ Sigma Lord มีการเปลี่ยนหลังรอบ 2");
    if (ev === "brainrot") ok(d.filter((p, i) => i !== 1).every((p) => p.rlog.some((g) => g.how === "brainrot" && g.r === 2)) && !d[1].rlog.some((g) => g.how === "brainrot"), "Brainrot: ทุกคนยกเว้น Sigma Lord ถูกบันทึก");
    ok(cnt("break") > 0 && d.every((p) => p.rlog.filter((g) => g.how === "break").every((g) => g.r === 6)), "พักครึ่ง: มีคนเปลี่ยน และบันทึกเป็นหลังรอบ 6");
    /* nothing of the teacher's view reaches the phones */
    const log = await spy.evaluate(() => LOG);
    const bad = log.filter((m) => /rlog|rstat/.test(m)); if (bad.length) console.log("   พบ:", bad[0].match(/.{0,80}(rlog|rstat).{0,80}/)[0]);
    ok(log.length > 50 && !bad.length, "ข้อความที่ส่งไปมือถือ " + log.length + " ข้อความ ไม่มีข้อมูลหน้าครู");
    /* the overlay */
    await host.click("[data-h=rulesOpen]");
    await host.waitForSelector("#rulov table");
    const rows = await host.locator("#rulov tbody tr").count();
    const hdr = await host.locator("#rulov thead th").count();
    ok(rows === 10 && hdr === 4 + 12 + 2, "ตารางบนจอ 10 แถว 18 คอลัมน์");
    const firstName = await host.locator("#rulov tbody tr").first().locator("td").nth(1).textContent();
    const p1 = await host.evaluate(() => { const i = H.places.indexOf(1); return H.players[i].name; });
    ok(firstName.startsWith(p1), "แถวแรกคืออันดับ 1 (" + p1 + ")");
    await host.screenshot({ path: "/tmp/rv-" + ev + ".png" });
    const [dl] = await Promise.all([host.waitForEvent("download"), host.click("[data-r=csv]")]);
    const f = "/tmp/rv-" + ev + ".csv"; await dl.saveAs(f);
    const csv = fs.readFileSync(f, "utf8");
    const lines = csv.replace(/^﻿/, "").trim().split(/\r\n/);
    ok(csv.charCodeAt(0) === 0xfeff && lines.length === 1 + 10 * 12 && /\.csv$/.test(dl.suggestedFilename()), "CSV มี BOM, หัว + 120 แถว, ชื่อ " + dl.suggestedFilename());
    const ch = lines.slice(1).filter((l) => /เปลี่ยนตอนพักครึ่ง/.test(l));
    ok(ch.every((l) => l.split(",")[5] === "7"), "CSV: การเปลี่ยนตอนพักครึ่งอยู่ในแถวรอบ 7 (" + ch.length + " แถว)");
    await host.click("[data-r=close]");
    ok(await host.locator("#rulov").count() === 0, "ปิดหน้าต่างได้");
    await host.click("[data-h=rulesOpen]"); await host.click("[data-h=again]").catch(() => {});
    await host.evaluate(() => HACT.again());
    ok(await host.locator("#rulov").count() === 0, "กลับล็อบบี้แล้วหน้าต่างปิด");
    ok(errors.length === 0, "ไม่มี JS error " + errors.join(" | "));
    await ctx.close();
  }
  await browser.close();
  console.log(fails ? "ไม่ผ่าน " + fails : "ผ่านทั้งหมด");
  process.exit(fails ? 1 : 0);
})();
