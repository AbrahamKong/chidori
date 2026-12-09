#!/usr/bin/env python3
"""Build jutsu-data.js from the Wikipedia jutsu list.

Usage: python3 tools/build-jutsu-data.py jutsu_list.html jutsu-data.js

jutsu_list.html is a saved copy of the jutsu tables on the Chinese Wikipedia
page 火影忍者術列表 (kept locally, not in the repo). Each row is mapped to an
effect below; only names, element, rank, seals and effect settings are
written out, not Wikipedia's descriptions.
"""

import json
import re
import sys
from html.parser import HTMLParser

SEAL_IDS = {
    "子": "rat", "丑": "ox", "寅": "tiger", "卯": "hare", "辰": "dragon", "巳": "snake",
    "午": "horse", "未": "ram", "末": "ram", "申": "monkey", "酉": "bird", "戌": "dog", "亥": "boar",
}

# Row index -> (engine, params). "custom:<id>" rows already have a hand-built
# effect in main.js and are left out. Indexes follow the table order on the
# page; duplicates of earlier rows are dropped by name.
B = lambda **p: ("breath", p)
G = lambda kind, **p: ("generic", dict(kind=kind, **p))
R = lambda variant: ("rasengan", {"variant": variant})
C = lambda tint: ("clone", {"tint": tint})
E = lambda **p: ("earth", p)
K = lambda **p: ("kirin", dict(qilin=False, **p))
L = lambda **p: ("chidori", p)
V = ("vacuum", {})
WATER, LIGHT, ROCK = "90, 170, 240", "160, 200, 255", "140, 115, 85"

EFFECTS = {
    0: "custom:fireball", 1: B(mode="fireball", scale=0.6), 2: "custom:phoenix", 3: B(mode="phoenix", count=9),
    4: B(mode="jet"), 5: B(mode="dragons", count=1, scale=1.6), 6: B(mode="jet", scale=2), 7: B(mode="jet"),
    8: B(mode="jet", scale=1.6), 9: "custom:dragonFire", 10: G("explosions", palette="fire", count=9, gap=120, high=True, tint=0.2),
    11: B(mode="fireball", scale=2.2), 12: B(mode="jet", scale=2), 13: B(mode="jet", scale=0.8),
    14: B(mode="jet", palette="lava"), 15: B(mode="jet", scale=2.4), 16: B(mode="jet", scale=1.2),
    17: G("fog", palette="ash"), 18: B(mode="dragons", count=5), 19: B(mode="phoenix", count=14, scale=0.6),
    20: G("explosions", palette="fire", count=10, gap=150), 21: G("orbs", palette="fire", count=10),
    22: G("hand", palette="fire"), 23: G("hand", palette="fire", tint=0.15), 24: G("hand", palette="fire", shape="blade"),
    25: G("tornado", palette="fire"), 26: B(mode="phoenix", palette="blueFire", count=5),

    27: G("projectiles", shape="bubble", palette="bubble", count=10, gap=120), 28: G("dome", palette="bubble"),
    29: G("projectiles", shape="bubble", palette="acid", count=10, gap=120),
    30: G("projectiles", shape="bubble", palette="bubble", count=8, gap=150), 31: G("fog", palette="steam", mist=True),
    32: "custom:waterWave", 33: G("projectiles", shape="bubble", palette="bubble", count=16, gap=80),
    34: G("dome", palette="water"), 35: C(WATER), 36: G("projectiles", shape="bullet", palette="water", size=0.12, count=3),
    37: G("curtain", palette="water"), 38: G("hand", palette="water", shape="spear"),
    39: B(mode="dragons", count=1, palette="water", scale=1.8),
    40: G("projectiles", shape="shark", palette="water", count=1, size=0.2, flight=1900, splash=True, duration=3400),
    41: G("projectiles", shape="shark", palette="water", count=1, size=0.34, flight=2100, splash=True, duration=3600),
    42: G("projectiles", shape="shark", palette="water", count=5, **{"from": "hand"}),
    43: G("projectiles", shape="shark", palette="water", count=18, gap=110, size=0.13, flight=1600, splash=True,
          bubbles=True, tint=0.18, duration=5200, **{"from": "around"}),
    44: G("projectiles", shape="shark", palette="water", count=6, **{"from": "around"}, tint=0.15),
    45: G("spikes", palette="water", count=7), 46: G("flood", palette="water", **{"from": "top"}),
    47: B(mode="water", scale=1.8), 48: G("flood", palette="water", **{"from": "bottom"}),
    49: G("projectiles", shape="shark", palette="water", count=8, **{"from": "around"}, tint=0.2),
    50: G("flood", palette="water", **{"from": "top"}), 51: G("projectiles", shape="bullet", palette="water", count=5, **{"from": "hand"}),
    52: B(mode="water", scale=1.4), 53: G("projectiles", shape="needle", palette="water", count=30, gap=40, **{"from": "around"}),
    54: G("dome", palette="water"), 55: G("flood", palette="water", **{"from": "top"}), 56: G("curtain", palette="water"),
    57: G("quake", palette="water", mode="swamp"), 58: G("body", palette="water", mode="liquid"), 59: G("hand", palette="water"),
    60: G("quake", palette="water", mode="swamp"), 61: G("beam", palette="water", mode="sweep"), 62: G("rain", palette="water"),
    63: G("body", palette="water", mode="liquid"), 64: G("projectiles", shape="bullet", palette="water", size=0.3, count=1),
    65: G("flood", palette="water", **{"from": "side"}), 66: G("rain", palette="oil"), 67: G("tornado", palette="water"),
    68: G("beam", palette="water", mode="sweep"), 69: B(mode="water", scale=2), 70: G("explosions", palette="steam", count=6),
    71: B(mode="water", scale=1.2), 72: G("projectiles", shape="bullet", palette="water", size=0.06, count=1, **{"from": "hand"}),
    73: C("180, 220, 255"), 74: G("projectiles", shape="bullet", palette="water", count=8, gap=120, **{"from": "hand"}),
    75: G("projectiles", shape="bubble", palette="oil", count=10, gap=110), 76: B(mode="water"),
    77: G("curtain", palette="water", layout="ring"), 78: G("projectiles", shape="bullet", palette="water", count=14, gap=100, **{"from": "sky"}),
    79: G("beam", palette="water", mode="sweep"), 80: G("hand", palette="water", shape="drill"), 81: G("spikes", palette="water", count=9),
    82: G("curtain", palette="water"), 83: G("projectiles", shape="bullet", palette="water", count=20, gap=70, **{"from": "hand"}),
    84: G("body", palette="water", mode="liquid"), 85: G("projectiles", shape="blade", palette="water", count=3),
    86: G("projectiles", shape="needle", palette="water", count=3), 87: G("tornado", palette="water"),
    88: G("rain", palette="water", shape="bubble"), 89: G("rain", palette="water", tint=0.15), 90: G("fog", palette="steam"),
    91: G("fog", palette="steam", mist=True), 92: G("hand", palette="heal"), 93: G("hand", palette="water", shape="blade"),
    94: G("hand", palette="heal"), 95: G("orbs", palette="water", count=6), 96: G("beam", palette="water", mode="between"),
    97: G("projectiles", shape="bubble", palette="water", count=6), 98: G("beam", palette="lightning", mode="sweep"),
    99: G("curtain", palette="water"), 100: G("projectiles", shape="bullet", palette="water", size=0.1, count=2, **{"from": "hand"}),
    101: G("rain", palette="water", shape="shark"), 102: B(mode="water", scale=1.6), 103: G("curtain", palette="water"),

    104: G("gust", palette="wind"), 105: G("gust", palette="wind", strength=1.6), 106: G("projectiles", shape="blade", palette="wind", count=4, **{"from": "hand"}),
    107: G("projectiles", shape="blade", palette="wind", count=6, gap=140), 108: G("projectiles", shape="blade", palette="wind", count=12, gap=90, size=0.14),
    109: G("projectiles", shape="blade", palette="wind", count=10, **{"from": "around"}), 110: G("gust", palette="wind", strength=1.2),
    111: G("gust", palette="wind", strength=1.8), 112: G("fog", palette="sand", storm=True), 113: V, 114: G("gust", palette="wind", strength=2),
    115: G("projectiles", shape="blade", palette="wind", count=5), 116: "custom:vacuum", 117: V, 118: V, 119: V,
    120: G("gust", palette="wind", strength=1.4), 121: G("projectiles", shape="blade", palette="wind", count=4, **{"from": "hand"}),
    122: G("gust", palette="wind", strength=1.6), 123: G("fog", palette="sand", storm=True), 124: G("tornado", palette="wind", petals=True),
    125: G("orbs", palette="wind", count=6), 126: G("projectiles", shape="blade", palette="wind", count=6),
    127: G("hand", palette="wind", shape="drill"), 128: R("invisible"), 129: R("wind"), 130: "custom:shuriken",
    131: R("tornado"), 132: R("taiji"), 133: R("miniShuriken"), 134: G("projectiles", shape="bullet", palette="wind", size=0.22, count=1),
    135: B(mode="jet", scale=2.2), 136: G("hand", palette="wind"), 137: G("gust", palette="wind"), 138: G("gust", palette="wind", strength=2.2),
    139: E(material="sand", size="huge"), 140: B(mode="jet", palette="sand"),

    141: G("body", mode="stone", palette="earth"), 142: C(ROCK), 143: G("body", mode="stone", palette="mud"),
    144: G("spikes", palette="earth", count=9), 145: G("explosions", palette="earth", count=6, gap=200), 146: G("spikes", palette="earth", count=14),
    147: G("quake", palette="earth"), 148: G("flood", palette="sand", **{"from": "side"}), 149: G("flood", palette="earth", **{"from": "side"}),
    150: G("flood", palette="mud", **{"from": "side"}), 151: G("quake", palette="earth", mode="sinkhole"), 152: G("quake", palette="earth", mode="sinkhole"),
    153: G("body", mode="stone", palette="earth"), 154: G("projectiles", shape="rock", palette="earth", count=1, size=0.3, flight=1300, **{"from": "ground"}),
    155: G("dome", palette="earth", layout="press"), 156: G("dome", palette="earth", layout="pillars"), 157: E(size="low"),
    158: G("projectiles", shape="beast", palette="earth", count=3, **{"from": "ground"}), 159: G("dome", palette="earth", layout="press"),
    160: "custom:earthWall", 161: G("spikes", palette="earth", count=1), 162: E(size="huge"), 163: G("quake", palette="earth"),
    164: G("quake", palette="mud", mode="swamp"), 165: G("dome", palette="earth", layout="press"), 166: G("quake", palette="sand", mode="sinkhole"),
    167: G("flood", palette="mud", **{"from": "side"}), 168: G("spikes", palette="earth", count=1),
    169: G("projectiles", shape="spear", palette="earth", count=3, **{"from": "hand"}),
    170: G("projectiles", shape="rock", palette="earth", count=1, size=0.35, **{"from": "sky"}),
    171: G("dome", palette="earth", layout="pillars"), 172: B(mode="dragons", count=1, palette="mud", scale=1.6),
    173: B(mode="dragons", count=1, palette="sand", scale=2), 174: G("quake", palette="earth", tint=0.2),
    175: G("quake", palette="earth", mode="sinkhole"), 176: G("quake", palette="earth", mode="swamp"),
    177: G("explosions", palette="lava", count=8), 178: G("projectiles", shape="rock", palette="earth", count=12, gap=120, **{"from": "sky"}),
    179: G("flood", palette="mud", **{"from": "top"}), 180: G("projectiles", shape="fist", palette="earth", count=1, size=0.25, **{"from": "hand"}),
    181: G("body", mode="rise", palette="sand"), 182: G("body", mode="rise", palette="sand"), 183: G("body", mode="stone", palette="earth"),
    184: G("quake", palette="earth"), 185: E(size="huge"), 186: G("dome", palette="earth", layout="press"),
    187: G("spikes", palette="earth", count=1), 188: G("quake", palette="earth"),

    189: G("curtain", palette="lightning"), 190: L(), 191: "custom:chidori", 192: L(), 193: G("beam", palette="lightning", mode="between"),
    194: G("projectiles", shape="beast", palette="lightning", count=1, size=0.2, flight=1100, **{"from": "hand"}), 195: L(color="purple"),
    196: G("body", mode="armor", palette="lightning"), 197: L(spear=True),
    198: G("projectiles", shape="needle", palette="lightning", count=12, gap=60, **{"from": "hand"}),
    199: G("hand", palette="lightning", shape="blade"), 200: G("orbs", palette="lightning", count=3),
    201: G("body", mode="armor", palette="lightning"), 202: G("tornado", palette="lightning", bolts=True),
    203: G("hand", palette="lightning", shape="blade"), 204: G("quake", palette="lightning"),
    205: G("tornado", palette="lightning", bolts=True), 206: K(strikes=2), 207: G("quake", palette="lightning"),
    208: G("quake", palette="lightning"), 209: L(spear=True), 210: C(LIGHT), 211: G("dome", palette="lightning", layout="pillars"),
    212: G("dome", palette="lightning", layout="pillars"), 213: G("body", mode="glow", palette="lightning"), 214: K(strikes=4),
    215: "custom:kirin", 216: G("body", mode="armor", palette="lightning"), 217: G("beam", palette="lightning", mode="between"),
    218: K(strikes=4), 219: G("explosions", palette="lightning", count=6),
    220: G("projectiles", shape="beast", palette="blackLightning", count=1, size=0.32, flight=1200),
    221: G("projectiles", shape="beast", palette="lightning", count=1, size=0.26, flight=1000, **{"from": "hand"}),
    222: L(spear=True), 223: G("beam", palette="lightning", mode="up"),
    224: G("projectiles", shape="fish", palette="lightning", count=4),

    225: "custom:rasengan", 226: R("oodama"), 227: "custom:barrage", 233: R("lava"), 234: "custom:planetary",
    235: R("sageBig"), 236: R("ranmaru"), 237: R("suction"), 238: R("fireRasengan"),

    239: "custom:summon", 240: G("coffin", count=2), 241: G("coffin", count=2, release=True), 242: G("coffin", count=1, release=True),
}

# Rows sharing the 五行 tables but belonging with the Rasengan family.
RASENGAN_ROWS = set(range(128, 134)) | set(range(225, 239))


def element_of(i):
    if i in RASENGAN_ROWS:
        return "rasengan"
    if i <= 26:
        return "fire"
    if i <= 103:
        return "water"
    if i <= 140:
        return "wind"
    if i <= 188:
        return "earth"
    if i <= 224:
        return "lightning"
    return "other"


def parse_seals(text):
    """Seal ids, and a note when part of the sequence had to be approximated."""
    text = text.strip()
    if not text or text in ("無", "-") or "不需" in text or "不須" in text:
        return [], ""
    note = ""
    tail = []
    if "五指張開" in text:
        tail, note = ["twoPalms"], "最後的「五指張開、雙手拇指和食指相抵」以雙手張開代替"
        text = text.split("五指張開")[0]
    if "合掌" in text or "合十" in text:
        tail, note = ["prayer"], "最後的雙手合掌以合掌印代替"
        text = re.split(r"雙手合[掌十]|最後", text)[0]
    if "寅變化印" in text:
        note = "寅變化印以寅印代替"
        text = text.replace("寅變化印", "寅")
    text = text.split("(")[0].split("（")[0]
    seals = [SEAL_IDS[ch] for ch in text if ch in SEAL_IDS]
    return seals + tail, note


class Rows(HTMLParser):
    def __init__(self):
        super().__init__()
        self.rows, self.row, self.cell, self.skip = [], None, None, 0

    def handle_starttag(self, tag, attrs):
        if tag in ("script", "style"):
            self.skip += 1
        if tag == "tr":
            self.row = []
        if tag in ("td", "th") and self.row is not None:
            self.cell = []
        if tag == "br" and self.cell is not None:
            self.cell.append(" ")

    def handle_endtag(self, tag):
        if tag in ("script", "style"):
            self.skip -= 1
        if tag in ("td", "th") and self.cell is not None and self.row is not None:
            self.row.append(re.sub(r"\s+", " ", "".join(self.cell)).strip())
            self.cell = None
        if tag == "tr" and self.row is not None:
            self.rows.append(self.row)
            self.row = None

    def handle_data(self, data):
        if self.cell is not None and not self.skip:
            self.cell.append(data)


def clean_name(name):
    name = re.sub(r"〈.*?〉", "", name).strip()
    return re.sub(r"\s+", "", name).replace("．", "‧").replace(".", "‧").replace("·", "‧").replace("・", "‧")


def main(src, out):
    parser = Rows()
    parser.feed(open(src, encoding="utf-8", errors="replace").read())
    rows = [(r + [""] * 5)[:5] for r in parser.rows if r and r[0] != "招式"]
    seen, data = set(), []
    for i, (name, rank, _desc, seal_text, _users) in enumerate(rows):
        name = clean_name(name)
        key = name.replace("‧", "")
        if key in seen:
            continue
        seen.add(key)
        effect = EFFECTS.get(i)
        if effect is None:
            raise SystemExit(f"row {i} {name} has no effect")
        if isinstance(effect, str):
            continue  # hand-built in main.js
        engine, params = effect
        seals, note = parse_seals(seal_text)
        entry = {"id": f"w{i:03d}", "name": name, "element": element_of(i), "rank": rank.strip("- "), "seals": seals,
                 "engine": engine, "params": params}
        if note:
            entry["sealNote"] = note
        data.append(entry)

    header = ("// Generated by tools/build-jutsu-data.py from the jutsu tables on the Chinese\n"
              "// Wikipedia page 火影忍者術列表. Names, ranks and seal orders only; each entry\n"
              "// names the engine and settings that draw it. Do not edit by hand.\n\n")
    body = ",\n".join("  " + json.dumps(e, ensure_ascii=False) for e in data)
    open(out, "w", encoding="utf-8").write(header + "export const LIST_JUTSU = [\n" + body + ",\n];\n")
    print(f"{len(data)} jutsu written to {out}")


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
