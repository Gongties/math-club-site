/* Browser test of the Ultimate 67 mode in /logic-over-luck/ (user 10 Dec 2026): Host + 2 phones + 6 bots.
   - who becomes a Sigma Lord: exactly 67, just reached (not 67 before the round), never a Sigma Lord before
   - round 2: phone 0 -> Let Him Cook; round 4: phone 1 -> NPC Mode (Cook not in the draw again, Cook still on,
     only phone 1 acts, phone 0 is still a Sigma Lord); round 5: a bot with only 1 event left -> no choice, Brainrot
   The Host's ?test hook H.force67 picks the new Sigma Lords and the event.
   Needs: python3 -m http.server 8765 at the repo root. */
"use strict";
const { chromium } = require("playwright");
const BASE = "http://localhost:8765/logic-over-luck/";
let fails = 0;
function ok(cond, msg) { console.log((cond ? "ผ่าน  " : "ไม่ผ่าน ") + msg); if (!cond) fails++; }

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME || "/usr/bin/google-chrome", args: ["--no-sandbox"] });
  const ctx = await browser.newContext();
  await ctx.route(/cdn\.jsdelivr|fonts\.g/, (r) => r.abort());
  const errors = [];
  const watch = (p, name) => { p.on("pageerror", (e) => errors.push(name + ": " + e.message)); p.on("console", (m) => { if (m.type() === "error" && !/ERR_FAILED|net::/.test(m.text())) errors.push(name + " console: " + m.text()); }); };
  const host = await ctx.newPage(); watch(host, "host");
  await host.setViewportSize({ width: 1920, height: 1080 });
  await host.goto(BASE);
  await host.evaluate(() => { localStorage.clear(); localStorage.setItem("lol-cfg", JSON.stringify({ room: "ทดสอบ", revAuto: 1, howto: 0, tBuild: 4, tPick: 4, tRr: 2, tRev: 2, tVote: 3, tBreak: 3,
    tEv: 20, tEvVote: 20, tCook: 20, tAura: 20, tGod: 12, tGuess: 8, tNpc: 10, tLocked: 25, ult67: 1 })); });
  await host.goto(BASE + "?test#host");
  await host.waitForFunction(() => window.H && H.code);
  const code = await host.evaluate(() => H.code);
  const ph = [];
  for (let i = 0; i < 2; i++) {
    const p = await ctx.newPage(); watch(p, "phone" + i);
    await p.setViewportSize({ width: 390, height: 844 });
    await p.goto(BASE + "#join=" + code); await p.waitForSelector("#jn");
    await p.fill("#jn", ["แพรว", "บอส"][i]); await p.click("[data-p=join]");
    await p.waitForSelector("text=เข้าห้องแล้ว", { timeout: 15000 });
    ph.push(p);
  }
  await host.bringToFront();
  ok(await host.evaluate(() => Number(H.cfg.ult67) === 1), "ตั้งค่าเปิดโหมด Ultimate 67");
  await host.evaluate(() => addBots(6));
  await host.click("[data-h=start]");
  const hv = (fn, arg) => host.evaluate(fn, arg);
  const waitPh = (p, r, to) => host.waitForFunction((a) => H.phase === a[0] && (a[1] == null || H.round === a[1]), [p, r], { timeout: to || 60000 });

  /* who becomes a Sigma Lord (checked on made-up totals, then put back) */
  await waitPh("build");
  const nl = await hv(() => {
    const keep = H.players.map((p) => [p.acc0, p.lord]);
    const set = [[60, false], [67, false], [50, true], [66, false], [67, false], [10, false], [20, false], [30, false]];
    H.players.forEach((p, i) => { p.acc0 = set[i][0]; p.lord = set[i][1]; });
    const acc = [67, 67, 67, 67, 67, 40, 67, 66];
    const r = { ult: newLords(acc, true), normal: newLords(acc, false) };
    H.players.forEach((p, i) => { p.acc0 = keep[i][0]; p.lord = keep[i][1]; });
    return r;
  });
  ok(JSON.stringify(nl.ult) === "[0,3,6]", "Ultimate 67: ได้ 67 พอดี + เพิ่งมาถึง + ไม่เคยเป็น Sigma Lord เท่านั้น " + JSON.stringify(nl.ult));
  ok(JSON.stringify(nl.normal) === "[0,1,2,3,4,6]", "โหมดปกติยังนับทุกคนที่ได้ 67 พอดีเหมือนเดิม");

  /* round 2: phone 0 -> Let Him Cook */
  await hv(() => { H.force67 = { round: 2, idx: [0], ev: "cook" }; });
  await waitPh("ev", 2);
  await ph[0].bringToFront(); await ph[0].waitForSelector('[data-p=evsel][data-v="cook"]', { timeout: 10000 });
  await ph[0].click('[data-p=evsel][data-v="cook"]'); await ph[0].click("[data-p=evgo]");
  await ph[0].waitForSelector("text=✓ เลือก", { timeout: 10000 });
  await host.waitForFunction(() => H.phase !== "ev", null, { timeout: 30000 });
  await waitPh("cook", 2, 30000);
  await ph[0].waitForSelector("[data-p=cksel]", { timeout: 10000 });
  const ck = await ph[0].locator("[data-p=cksel]").first().getAttribute("data-v");
  await ph[0].click(`[data-p=cksel][data-v="${ck}"]`); await ph[0].click('[data-p=ckscope][data-v="all"]'); await ph[0].click("[data-p=ckgo]");
  await waitPh("pick", 3, 60000);
  ok(await hv(() => H.ev.how === "pick" && H.ev.pick === "cook"), "แพรวเลือก Let Him Cook เอง (ไม่ใช่ระบบสุ่ม)");
  ok(await hv(() => JSON.stringify(H.evUsed) === '["cook"]' && H.cookNow && H.cookNow.id === H.ev.cook.id), "รอบ 2 เกิด Let Him Cook แล้ว ใช้กฎ " + ck);

  /* round 4: phone 1 -> NPC Mode; Cook must not be drawn again and must stay on */
  await hv(() => { H.force67 = { round: 4, idx: [1], ev: "npc" }; });
  await waitPh("evs", 4);
  const d4 = await hv(() => ({ opts: H.ev.opts, lords: H.ev.lords, all: H.players.filter((p) => p.lord).map((p) => p.idx), cook: !!(H.ev.cook && H.ev.cook.id) }));
  ok(d4.opts.indexOf("cook") < 0 && d4.opts.indexOf("npc") >= 0, "Event ที่ 2: ไม่สุ่ม Let Him Cook ซ้ำ " + JSON.stringify(d4.opts));
  ok(JSON.stringify(d4.all) === "[0,1]" && d4.lords.length === 1, "Sigma Lord ทั้งหมด = แพรว + บอส แต่คนเลือก Event นี้คือบอสคนเดียว");
  ok(d4.cook, "Let Him Cook จาก Event แรกยังอยู่ (ซ้อนทับกัน)");
  await waitPh("ev", 4, 30000);
  await ph[0].bringToFront(); await ph[0].waitForSelector("text=Sigma Lord กำลังเลือก 1 Event", { timeout: 10000 });
  ok(await ph[0].locator("[data-p=evgo]").count() === 0, "แพรว (Sigma Lord คนเก่า) ไม่มีปุ่มเลือก Event ครั้งนี้");
  await ph[1].bringToFront(); await ph[1].waitForSelector('[data-p=evsel][data-v="npc"]', { timeout: 10000 });
  await ph[1].screenshot({ path: "/tmp/ult67_p1_ev.png" }); await host.screenshot({ path: "/tmp/ult67_host_ev.png" });
  await ph[1].click('[data-p=evsel][data-v="npc"]'); await ph[1].click("[data-p=evgo]");
  await ph[1].waitForSelector("text=✓ เลือก", { timeout: 10000 });
  await waitPh("npc", 5, 60000);
  ok(await hv(() => H.ev.how === "pick" && H.ev.pick === "npc"), "บอสเลือก NPC Mode เอง (ไม่ใช่ระบบสุ่ม)");
  ok(await hv(() => JSON.stringify(H.evUsed) === '["cook","npc"]'), "เก็บ Event ที่เกิดแล้ว: cook, npc");
  ok(await hv(() => H.cookNow && H.cookNow.id === H.ev.cook.id), "รอบ 5 Let Him Cook ยังใช้อยู่");
  await ph[0].bringToFront(); await ph[0].waitForSelector("text=คุณเป็น Sigma Lord จึงเลือกเต๋าเองได้", { timeout: 10000 });
  ok(await ph[0].locator("[data-p=npcsel]").count() === 0, "NPC Mode: แพรวไม่ได้เป็นคนเลือกเต๋าให้ทุกคน");
  await ph[1].bringToFront(); await ph[1].waitForSelector("[data-p=npcsel]", { timeout: 10000 });
  const al = await hv(() => npcAllowed());
  await ph[1].click(`[data-p=npcsel][data-v="${al[0]}"]`); await ph[1].click("[data-p=npcgo]");
  await waitPh("pick", 5, 20000);
  const f5 = await hv(() => H.players.map((p) => [p.lord, p.npcForced]));
  ok(f5.every((q) => q[0] ? !q[1] : q[1]), "NPC Mode: Sigma Lord ทั้ง 2 คนไม่ถูกบังคับเต๋า คนอื่นถูกบังคับ");
  ok(await ph[0].evaluate(() => isLord() && P.st.lords.length === 2), "มือถือแพรวยังรู้ว่าตัวเองเป็น Sigma Lord");

  /* round 5: only 1 event left -> no choice */
  const before = await hv(() => H.players.map((p) => p.cond + "/" + p.eff));
  await hv(() => { H.evUsed = ["cook", "npc", "fanum", "aura", "god", "locked", "delulu"]; H.force67 = { round: 5, idx: [2], ev: null }; });
  await waitPh("evs", 5, 60000);
  ok(await hv(() => JSON.stringify(H.ev.opts) === '["brainrot"]'), "เหลือ Event เดียว: Brainrot");
  await ph[1].bringToFront(); await ph[1].waitForSelector("text=เหลือ Event ที่ยังไม่เคยเกิดแค่ 1 แบบ", { timeout: 10000 });
  await host.waitForFunction(() => H.phase === "evd", null, { timeout: 30000 });
  await host.screenshot({ path: "/tmp/ult67_host_only.png" });
  const b5 = await hv(() => ({ how: H.ev.how, used: H.evUsed.length, rules: H.players.map((p) => [p.lord, p.cond + "/" + p.eff]) }));
  ok(b5.how === "only" && b5.used === 8, "ไม่มีขั้นเลือก Event ระบบใช้ Event ที่เหลือเลย");
  ok(b5.rules.every((q, i) => !q[0] || q[1] === before[i]), "Brainrot: Sigma Lord ทั้ง 3 คนกฎเดิม");
  ok(await hv(() => !!(H.ev.npc && H.ev.cook)), "ผลของ Event ก่อนหน้ายังอยู่หลัง Event ที่ 3");

  /* every event has happened: nobody new becomes a Sigma Lord */
  await hv(() => { H.force67 = null; });
  await waitPh("pick", 6, 60000);
  const nb = await hv(() => { H.players[3].acc = 67; H.players[3].acc0 = 60; return newLords(H.players.map((p) => p.acc), true); });
  ok(nb.indexOf(3) >= 0, "ยังนับได้ว่าใครเพิ่งถึง 67");
  ok(await hv(() => (H.evUsed || []).length === 8 && LOL.eventDraw(false, null, H.evUsed).length === 0), "Event ครบ 8 แบบแล้ว ไม่มี Event ใหม่");

  ok(errors.length === 0, "ไม่มี JavaScript error " + JSON.stringify(errors.slice(0, 5)));
  await browser.close();
  console.log(fails ? "\nไม่ผ่าน " + fails + " ข้อ" : "\nผ่านทั้งหมด");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
