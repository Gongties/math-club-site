#!/usr/bin/env python3
"""Copy the reveal scenes, avatars and sounds of the full Logic over Luck game (logic-over-luck/index.html)
into sigmarathon1/index.html (mini-game 5), between the markers /*LOLX-JS-START*/ ... /*LOLX-JS-END*/ and
/*LOLX-CSS-START*/ ... /*LOLX-CSS-END*/. The user chose this on 2026-12-15 (plan "L1").
The JS runs inside a closure whose own H is a full-game-shaped view of sigmarathon's H.lo (built by LX.view()).
The CSS is scoped under .lolx (body.ani -> .lolx.ani) and recoloured to this game's navy and yellow.
Run from the repo root: python3 tools/sig-lolx.py   (then raise SIG_V)"""
import re, sys
SRC = "logic-over-luck/index.html"; DST = "sigmarathon1/index.html"
src = open(SRC, encoding="utf-8").read()
lines = src.split("\n")
def block(start_pat, end_pat, incl_end=False):
    a = next(i for i, l in enumerate(lines) if re.match(start_pat, l))
    b = next(i for i in range(a + 1, len(lines)) if re.match(end_pat, lines[i]))
    return "\n".join(lines[a:b + (1 if incl_end else 0)])
js = []
js.append(block(r"^var RM = ", r"^/\* ---------- small helpers"))            # ANI, DIE_CLS, isPrime, avatars, SND
js.append(block(r"^function sndClear\(\)", r"^/\* the teacher pauses the reveal picture"))   # sndClear, sndAt, sndReveal
js.append(block(r"^var RV_ORDER = ", r"^/\* ---------- the end of the game"))   # the reveal
# The 67 Event screens (user 2026-12-16): cards, pictures, the fork, the result; not the how-to slides between them
js.append(block(r"^function rcard\(", r"^/\* ---------- how-to slides"))       # rcard, ecard, cookScopeT, brainPanel, SVGs, evVis
js.append(block(r"^var SIM_AV = ", r"^function voteHtml\("))                   # EV_SIM, evSlide, forkHtml, evHtml, evStepHtml
J = "\n".join(js)
# texts that differ in the mini-game (its own event rules, 2026-12-15 21:45)
FIX = [
    ("id === H.special && H.round >= 6 && cls", "id === H.special && H.round >= H.brkRound && cls"),
    ("Sigma Lord เลือกได้ 1 รอบ (ถึงรอบ 12) ว่าจะให้ลูกเต๋าออกเลขอะไร รอบนั้นทอยใหม่ไม่ได้",
     "Sigma Lord เลือกได้ 2 รอบ ว่าจะให้ลูกเต๋าของตัวเองออกเลขอะไร (เลือกตอนเลือกลูกเต๋า) รอบนั้นทอยใหม่ไม่ได้"),
    ("คนที่เปลี่ยนกฎแล้ว ต้องเปลี่ยนทั้งเงื่อนไขและผล (ห้ามดอกเบี้ยทบต้น) ไม่ทันเวลา ระบบสุ่มกฎให้",
     "คนที่เปลี่ยนกฎแล้ว ต้องเปลี่ยนทั้งเงื่อนไขและผล งบไม่เกิน 5 เหรียญ (Sigma Lord ไม่เกิน 7) ไม่ทันเวลา ระบบสุ่มกฎให้"),
    ('(others >= 2 ? "ทุกคนยกเว้น Sigma Lord ได้กฎส่วนตัวของคนอื่นแล้ว (ดูกฎใหม่บนมือถือ)" : "มีผู้เล่นที่ไม่ใช่ Sigma Lord คนเดียว จึงไม่มีการสลับ")',
     '(others >= 1 ? "ทุกคนยกเว้น Sigma Lord ได้กฎส่วนตัวใหม่แบบสุ่ม ราคา 4 เหรียญ (ดูกฎใหม่บนมือถือ)" : "ไม่มีผู้เล่นที่ไม่ใช่ Sigma Lord จึงไม่มีใครได้กฎใหม่")'),
    # the example slides before the fork (user 2026-12-16): the mini-game's prices and its last round 9
    ("ตัวอย่าง: โล่อยู่จนจบเกม และได้กฎส่วนตัวใหม่ราคา 6–7 เหรียญ", "ตัวอย่าง: โล่อยู่จนจบเกม และได้กฎส่วนตัวใหม่ราคา 7–8 เหรียญ"),
    ('"ถ้า ทอยได้เลขคู่ → ได้รับ 7 คะแนน"]]]', '"ถ้า ทอยได้เลขคู่ → ได้รับ 10 คะแนน"]]]'),
    ("(รอบ 12 ได้ ×2)", "(รอบ 9 ได้ ×2)"),
    ('"ใช้ในรอบ 12 (×2)"', '"ใช้ในรอบ 9 (×2)"'),
    ('"👑 งบ 6 เหรียญ"', '"👑 งบ 7 เหรียญ"'),
    # the rules strip on the NPC / Delulu / GOD screens: new common rules at rounds 3, 5, 7 and the special rule in round 9
    ("R === 4 || R === 7 || R === 10 ? (H.rules || [])[(H.rules || []).length - 1] : R === 12 ? H.special : null",
     "R === 3 || R === 5 || R === 7 ? (H.rules || [])[(H.rules || []).length - 1] : R === H.lastRound ? H.special : null"),
    # an example row with no number keeps an empty number cell, so its tag stays in the wide last column
    ('var val = r[2] == null ? "" :', 'var val = r[2] == null ? "<span></span>" :'),
    ('var cls = "sm" + (R === 12 && id === H.special ? " sp" : "");', 'var cls = "sm" + (R === H.lastRound && id === H.special ? " sp" : "");'),
]
for x, y in FIX:
    if x not in J: sys.exit("text not found (full game changed?): " + x[:60])
    J = J.replace(x, y)
# the wrapper element instead of <body> for the animation switches
J = J.replace('document.body.classList.toggle("ani", !!on && !RM)', 'LXroot("ani", !!on && !RM)')
J = J.replace('document.body.classList.contains("ani")', 'LXroot("ani")')
J = J.replace('if (document.body.classList.contains("host")) SND.wake();', 'if (document.body.classList.contains("host")) SND.wake();')
# the final round is 9 in the mini-game (12 in the full game)
J = J.replace("H.round === 12", "H.round === H.lastRound").replace("H.round < 12", "H.round < H.lastRound").replace("H.round >= 12", "H.round >= H.lastRound")
css = src[src.index("<style>") + 7: src.index("</style>")]
# scope every selector under .lolx
out = []; i = 0; n = len(css)
def scope_sel(sel):
    parts = []
    for s in sel.split(","):
        s = s.strip()
        if not s: continue
        s = re.sub(r"^html\s*", "", s)
        if s == "#stage": continue                     # the full game's 1920x1080 box: this page has its own
        s = re.sub(r"^#stage\s+", "", s)               # text sizes and .main of the full game's stage (user 2026-12-16)
        if s.startswith("body"):
            rest = s[4:]
            m = re.match(r"^((?:\.[\w-]+)*)(.*)$", rest)
            cls, tail = m.group(1), m.group(2)
            if ".ph" in cls or ".hlong" in cls: return None   # phone-only rules: not needed on the big screen
            s = ".lolx" + cls + tail
        elif s in ("*", "*::before", "*::after"): s = ".lolx " + s
        else: s = ".lolx " + s
        parts.append(s)
    return ", ".join(parts) if parts else None
def take_block(j):
    depth = 0
    for k in range(j, n):
        if css[k] == "{": depth += 1
        elif css[k] == "}":
            depth -= 1
            if depth == 0: return k
    return n - 1
while i < n:
    j = css.find("{", i)
    if j < 0: break
    head = css[i:j].strip(); head = re.sub(r"/\*.*?\*/", "", head, flags=re.S).strip()
    k = take_block(j)
    body = css[j:k + 1]
    if head.startswith("@keyframes"):
        nm = head.split()[1]; out.append("@keyframes lx-" + nm + " " + body)
    elif head.startswith("@media"):
        inner = body[1:-1]; sub = []; p = 0
        while p < len(inner):
            q = inner.find("{", p)
            if q < 0: break
            h2 = re.sub(r"/\*.*?\*/", "", inner[p:q], flags=re.S).strip(); r = q; d = 0
            for r in range(q, len(inner)):
                if inner[r] == "{": d += 1
                elif inner[r] == "}":
                    d -= 1
                    if d == 0: break
            sc = scope_sel(h2)
            if sc: sub.append(sc + " " + inner[q:r + 1])
            p = r + 1
        if sub: out.append(head + " {" + "\n".join(sub) + "}")
    elif head.startswith("@"):
        out.append(head + " " + body)
    else:
        sc = scope_sel(head)
        if sc: out.append(sc + " " + body)
    i = k + 1
C = "\n".join(out)
# class names that this page also uses for its own screens (.srow = the mini-game summary rows): renamed in the copy
for old, new in [("srow", "lxsrow")]:
    C = re.sub(r"\." + old + r"(?![\w-])", "." + new, C)
    J = re.sub(r'(class="[^"]*?)(?<![\w-])' + old + r'(?![\w-])', r"\g<1>" + new, J)
# keyframe names are prefixed (no clash with this page's own keyframes)
names = set(re.findall(r"@keyframes lx-([\w-]+)", C))
def ren(m):
    v = m.group(0)
    for nm in sorted(names, key=len, reverse=True):
        v = re.sub(r"(?<![\w-])" + re.escape(nm) + r"(?![\w-])", "lx-" + nm, v)
    return v
C = re.sub(r"animation(?:-name)?\s*:[^;}]*", ren, C)
# this game's colours (user 2026-12-15: navy and yellow)
for a, b in [("#0E1326", "#14213D"), ("#0e1326", "#14213D"), ("#171F3D", "#1D2C50"), ("#171E38", "#1D2C50"), ("#1B2447", "#1D2C50")]:
    C = C.replace(a, b)
dst = open(DST, encoding="utf-8").read()
def put(text, a, b, payload):
    s, e = text.index(a) + len(a), text.index(b)
    return text[:s] + "\n" + payload + "\n" + text[e:]
dst = put(dst, "/*LOLX-JS-START*/", "/*LOLX-JS-END*/", J)
dst = put(dst, "/*LOLX-CSS-START*/", "/*LOLX-CSS-END*/", C)
open(DST, "w", encoding="utf-8").write(dst)
print("js", len(J), "css", len(C), "keyframes", len(names))
