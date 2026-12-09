#!/usr/bin/env python3
"""Build jutsu_guide.html, a readable, searchable version of the jutsu list.

Usage: python3 tools/build-jutsu-guide.py jutsu_list.html jutsu_guide.html

Like jutsu_list.html, the output contains Wikipedia's descriptions, so it is
licensed CC BY-SA 4.0 and credits the source at the top. Each jutsu also shows
where it lives in the app and which effect draws it.
"""

import html
import importlib.util
import json
import pathlib
import sys

HERE = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("data", HERE / "build-jutsu-data.py")
data = importlib.util.module_from_spec(spec)
spec.loader.exec_module(data)

ELEMENTS = [
    ("fire", "Fire Release 火遁", "#ff7a3d", "高熱查克拉，燒盡接觸的一切。剋風，被水剋。"),
    ("water", "Water Release 水遁", "#4aa8ff", "形態變化多，擅長霧、浪等輔助。剋火，被土剋。"),
    ("wind", "Wind Release 風遁", "#4fc79f", "像刀刃一樣切裂萬物，近中距離攻擊力最強。剋雷，被火剋。"),
    ("earth", "Earth Release 土遁", "#c99a5b", "改變物質的硬度或成分。剋水，被雷剋。"),
    ("lightning", "Lightning Release 雷遁", "#8fa8ff", "貫穿力與麻痺效果。剋土，被風剋。"),
    ("rasengan", "Rasengan 螺旋丸系列", "#6cc4ff", "四代火影參照尾獸玉創出的形態變化極致，不需結印。"),
    ("other", "Summoning 通靈之術", "#b892ff", "通靈與穢土轉生系列。"),
]

STYLE_NAMES = {
    "breath": "從嘴巴噴出", "orbs": "環繞的球", "hand": "手上的能量", "tornado": "龍捲漩渦", "explosions": "連環爆炸",
    "projectiles": "飛行物", "spikes": "地刺", "curtain": "水牆", "fog": "霧", "rain": "雨", "beam": "光束",
    "body": "覆蓋身體", "quake": "地面變化", "dome": "牢籠", "flood": "洪流", "gust": "強風", "coffin": "棺材",
    "rasengan": "螺旋丸", "clone": "分身", "earth": "岩牆", "chidori": "千鳥系雷光", "kirin": "落雷", "vacuum": "空氣彈",
}
SEAL_KANJI = {v: k for k, v in data.SEAL_IDS.items() if k != "末"}
SEAL_KANJI.update({"twoPalms": "雙掌", "prayer": "合掌"})
FEATURED = {31, 40, 240, 241, 242}

RANKS = [("S", "奧義、極意水準"), ("A", "禁術、超高等忍術"), ("B", "上忍水準"), ("C", "中忍水準"), ("D", "下忍水準"), ("E", "學校水準")]


def status(i):
    effect = data.EFFECTS.get(i)
    if isinstance(effect, str):
        return "main", "手工特效"
    engine, params = effect
    style = STYLE_NAMES.get(params.get("kind", engine), engine)
    return ("main" if i in FEATURED else "archive"), style


def main(src, out):
    parser = data.Rows()
    parser.feed(open(src, encoding="utf-8", errors="replace").read())
    rows = [(r + [""] * 5)[:5] for r in parser.rows if r and r[0] != "招式"]
    seen, entries = set(), []
    for i, (name, rank, desc, seal_text, users) in enumerate(rows):
        name = data.clean_name(name)
        if name.replace("‧", "") in seen:
            continue
        seen.add(name.replace("‧", ""))
        seals, note = data.parse_seals(seal_text)
        where, style = status(i)
        entries.append({
            "name": name, "element": data.element_of(i), "rank": rank.strip("- ") or "—",
            "seals": [SEAL_KANJI.get(s, s) for s in seals], "note": note, "desc": desc, "users": users,
            "where": where, "style": style,
        })

    counts = {e[0]: sum(1 for x in entries if x["element"] == e[0]) for e in ELEMENTS}
    esc = html.escape
    sections = []
    for key, title, color, blurb in ELEMENTS:
        cards = []
        for e in [x for x in entries if x["element"] == key]:
            seals = "".join(f'<span class="seal">{esc(s)}</span>' for s in e["seals"]) or '<span class="none">不需結印／未記載</span>'
            where = '<span class="tag main">主列表</span>' if e["where"] == "main" else '<span class="tag">檔案庫</span>'
            cards.append(f'''
      <article class="card" data-seals="{1 if e['seals'] else 0}" data-text="{esc(e['name'] + e['desc'] + e['users'])}">
        <header><h3>{esc(e['name'])}</h3><span class="rank r-{esc(e['rank'][:1])}">{esc(e['rank'])}</span></header>
        <div class="seals">{seals}</div>
        {f'<p class="note">{esc(e["note"])}</p>' if e['note'] else ''}
        <p class="desc">{esc(e['desc']) or '（維基百科未記載說明）'}</p>
        <footer>{f'<span class="users">{esc(e["users"])}</span>' if e['users'] else ''}{where}<span class="tag style">{esc(e['style'])}</span></footer>
      </article>''')
        sections.append(f'''
    <section class="element" id="{key}" style="--el: {color}">
      <h2>{esc(title)} <span class="count">{counts[key]}</span></h2>
      <p class="blurb">{esc(blurb)}</p>
      <div class="grid">{''.join(cards)}
      </div>
    </section>''')

    chips = "".join(f'<button class="chip" data-el="{k}" style="--el: {c}">{esc(t.split(" ")[-1])}</button>' for k, t, c, _ in ELEMENTS)
    ranks = "".join(f"<li><b>{r}</b> {d}</li>" for r, d in RANKS)
    total, signed = len(entries), sum(1 for e in entries if e["seals"])

    page = f'''<!doctype html>
<html lang="zh-Hant">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Jutsu List 忍術列表</title>
<style>
  :root {{ --bg: #f6f3ec; --fg: #1d1a16; --muted: #6b6258; --card: #fffdf8; --border: #e2dace; --accent: #c8372d; }}
  @media (prefers-color-scheme: dark) {{
    :root:not([data-theme="light"]) {{ --bg: #0f1420; --fg: #e9edf5; --muted: #98a2b3; --card: #161d2c; --border: #273246; --accent: #ff6b5e; }}
  }}
  :root[data-theme="dark"] {{ --bg: #0f1420; --fg: #e9edf5; --muted: #98a2b3; --card: #161d2c; --border: #273246; --accent: #ff6b5e; }}
  * {{ box-sizing: border-box; }}
  body {{ margin: 0; background: var(--bg); color: var(--fg); font: 15px/1.6 system-ui, -apple-system, "PingFang TC", "Noto Sans TC", sans-serif; }}
  .wrap {{ max-width: 1180px; margin: 0 auto; padding: 32px 16px 64px; }}
  h1 {{ margin: 0; font-size: 34px; }}
  .source {{ margin: -8px 0 16px; font-size: 13px; color: var(--muted); }}
  .source a {{ color: inherit; }}
  h1 small {{ display: block; font-size: 15px; font-weight: 500; color: var(--muted); }}
  .intro {{ display: grid; grid-template-columns: 2fr 1fr; gap: 16px; margin: 20px 0; }}
  .intro > div {{ background: var(--card); border: 1px solid var(--border); border-radius: 12px; padding: 14px 16px; }}
  .intro h4 {{ margin: 0 0 6px; }}
  .intro ul {{ margin: 0; padding-left: 18px; }}
  .toolbar {{ position: sticky; top: 0; z-index: 2; display: flex; flex-wrap: wrap; gap: 8px; align-items: center; padding: 10px 0; background: var(--bg); border-bottom: 1px solid var(--border); }}
  .toolbar input[type=search] {{ flex: 1 1 220px; padding: 9px 12px; border: 1px solid var(--border); border-radius: 8px; background: var(--card); color: var(--fg); font: inherit; }}
  .chip {{ padding: 6px 12px; border: 1px solid var(--border); border-left: 4px solid var(--el); border-radius: 8px; background: var(--card); color: var(--fg); font: inherit; cursor: pointer; }}
  .chip[aria-pressed="true"] {{ background: var(--el); color: #fff; }}
  label.toggle {{ display: flex; gap: 6px; align-items: center; color: var(--muted); }}
  .element {{ margin-top: 28px; }}
  .element h2 {{ margin: 0; padding-left: 10px; border-left: 5px solid var(--el); font-size: 22px; }}
  .count {{ font-size: 14px; color: var(--muted); font-weight: 500; }}
  .blurb {{ margin: 4px 0 12px; color: var(--muted); }}
  .grid {{ display: grid; grid-template-columns: repeat(auto-fill, minmax(320px, 1fr)); gap: 12px; }}
  .card {{ display: flex; flex-direction: column; gap: 6px; padding: 12px 14px; background: var(--card); border: 1px solid var(--border); border-top: 3px solid var(--el); border-radius: 10px; }}
  .card header {{ display: flex; align-items: baseline; gap: 8px; }}
  .card h3 {{ margin: 0; font-size: 17px; flex: 1; }}
  .rank {{ min-width: 26px; padding: 1px 7px; border-radius: 6px; background: var(--border); font-size: 12px; font-weight: 700; text-align: center; }}
  .r-S {{ background: #c8372d; color: #fff; }} .r-A {{ background: #e07b2e; color: #fff; }} .r-B {{ background: #3f7fd8; color: #fff; }}
  .seals {{ display: flex; flex-wrap: wrap; gap: 4px; }}
  .seal {{ padding: 0 6px; border: 1px solid var(--border); border-radius: 5px; font-weight: 700; }}
  .none {{ color: var(--muted); font-size: 13px; }}
  .note {{ margin: 0; color: var(--muted); font-size: 12px; }}
  .desc {{ margin: 0; flex: 1; }}
  .card footer {{ display: flex; flex-wrap: wrap; gap: 6px; align-items: center; font-size: 12px; color: var(--muted); }}
  .users {{ flex: 1 1 100%; }}
  .tag {{ padding: 1px 7px; border: 1px solid var(--border); border-radius: 999px; }}
  .tag.main {{ border-color: var(--accent); color: var(--accent); }}
  .hidden {{ display: none !important; }}
  .source {{ margin-top: 40px; color: var(--muted); font-size: 13px; }}
  @media (max-width: 720px) {{ .intro {{ grid-template-columns: 1fr; }} .grid {{ grid-template-columns: 1fr; }} }}
</style>
</head>
<body>
<div class="wrap">
  <h1>Jutsu List 忍術列表<small>《火影忍者》五大性質變化與螺旋丸、通靈系列，共 {total} 個術，其中 {signed} 個有記載結印。</small></h1>
  <p class="source">資料來源：中文維基百科〈<a href="https://zh.wikipedia.org/wiki/%E7%81%AB%E5%BD%B1%E5%BF%8D%E8%80%85%E8%A1%93%E5%88%97%E8%A1%A8">火影忍者術列表</a>〉，依 <a href="https://creativecommons.org/licenses/by-sa/4.0/deed.zh-hant">CC BY-SA 4.0</a> 授權使用。Source: Chinese Wikipedia, licensed CC BY-SA 4.0.</p>
  <div class="intro">
    <div>
      <h4>Five elements 五大性質變化</h4>
      <p>查克拉有火、風、雷、土、水五種性質，彼此相剋：火剋風、風剋雷、雷剋土、土剋水、水剋火。大部分忍術要依序結出十二地支命名的手印才能發動，只涉及形態變化的術（例如螺旋丸）則不需要結印。</p>
      <p>每張卡片最下面標出這個術在 app 裡的位置：「主列表」是有手工特效的忍術，「檔案庫」用通用特效呈現，只能按按鈕發動。</p>
    </div>
    <div>
      <h4>Ranks 等級</h4>
      <ul>{ranks}</ul>
    </div>
  </div>
  <div class="toolbar">
    <input type="search" id="q" placeholder="搜尋名稱、說明或使用者，例如：鮫、宇智波、水牢">
    {chips}
    <label class="toggle"><input type="checkbox" id="sealed"> 只看有結印</label>
  </div>
  {''.join(sections)}
  <p class="source">資料來源：中文維基百科〈火影忍者術列表〉，依 CC BY-SA 4.0 授權。僅供個人參考。</p>
</div>
<script>
  const q = document.getElementById("q"), sealed = document.getElementById("sealed");
  const chips = [...document.querySelectorAll(".chip")];
  let only = null;
  function apply() {{
    const text = q.value.trim();
    for (const sec of document.querySelectorAll(".element")) {{
      let shown = 0;
      for (const card of sec.querySelectorAll(".card")) {{
        const hit = (!text || card.dataset.text.includes(text)) && (!sealed.checked || card.dataset.seals === "1");
        card.classList.toggle("hidden", !hit);
        shown += hit;
      }}
      sec.classList.toggle("hidden", !shown || (only && sec.id !== only));
    }}
  }}
  q.addEventListener("input", apply);
  sealed.addEventListener("change", apply);
  for (const chip of chips) chip.addEventListener("click", () => {{
    only = only === chip.dataset.el ? null : chip.dataset.el;
    chips.forEach((c) => c.setAttribute("aria-pressed", String(c.dataset.el === only)));
    apply();
  }});
</script>
</body>
</html>
'''
    open(out, "w", encoding="utf-8").write(page)
    print(f"{total} jutsu written to {out}")


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
