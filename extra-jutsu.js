// Jutsu that belong to no element (taijutsu, genjutsu, sealing, clan and
// medical techniques, space-time and Rinnegan techniques), which the
// Wikipedia list leaves out. Written by hand in the same shape as
// jutsu-data.js; they go in the archive under 其他忍術.

export const EXTRA_JUTSU = [
  // 體術
  { id: "x001", name: "八門遁甲", engine: "generic", params: { kind: "body", mode: "armor", palette: "heal" } },
  { id: "x002", name: "八門遁甲・死門・夜凱", engine: "generic", params: { kind: "beam", mode: "sweep", palette: "fire" } },
  { id: "x003", name: "木葉旋風", engine: "generic", params: { kind: "gust", strength: 1.6, palette: "wind" } },
  { id: "x004", name: "柔拳・八卦六十四掌", engine: "generic", params: { kind: "projectiles", shape: "bullet", size: 0.08, count: 8, from: "hand", palette: "bubble" } },
  { id: "x005", name: "八卦掌回天", engine: "generic", params: { kind: "dome", layout: "sphere", palette: "bubble" } },
  // 幻術
  { id: "x006", name: "魔幻・奈落見之術", engine: "generic", params: { kind: "fog", palette: "ash" } },
  { id: "x007", name: "魔幻・樹縛殺", engine: "generic", params: { kind: "body", mode: "stone" } },
  { id: "x008", name: "魔幻・花樹界降臨", engine: "generic", params: { kind: "curtain", palette: "petal" } },
  { id: "x009", name: "涅槃精舍之術", engine: "generic", params: { kind: "rain", palette: "steam" } },
  // 封印術
  { id: "x010", name: "八卦封印", engine: "generic", params: { kind: "curtain", layout: "ring", palette: "purple" } },
  { id: "x011", name: "屍鬼封盡", engine: "generic", params: { kind: "body", mode: "rise", palette: "purple" } },
  { id: "x012", name: "四赤陽陣", engine: "generic", params: { kind: "dome", palette: "purple" } },
  // 秘傳
  { id: "x013", name: "影子模仿術", engine: "generic", params: { kind: "flood", from: "side", palette: "oil" } },
  { id: "x014", name: "影首縛術", engine: "generic", params: { kind: "flood", from: "top", palette: "oil" } },
  { id: "x015", name: "心轉身之術", engine: "generic", params: { kind: "beam", mode: "between", palette: "purple" } },
  { id: "x016", name: "秘術・蟲玉", engine: "generic", params: { kind: "orbs", count: 10, palette: "oil" } },
  { id: "x017", name: "牙通牙", engine: "generic", params: { kind: "tornado", palette: "ash" } },
  { id: "x018", name: "木遁・樹界降誕", engine: "generic", params: { kind: "spikes", count: 9, palette: "earth" } },
  { id: "x019", name: "木遁・四柱家之術", engine: "generic", params: { kind: "dome", layout: "pillars", palette: "earth" } },
  // 醫療忍術
  { id: "x020", name: "掌仙術", engine: "generic", params: { kind: "hand", palette: "heal" } },
  { id: "x021", name: "百豪之術", engine: "generic", params: { kind: "body", mode: "armor", palette: "heal" } },
  { id: "x022", name: "創造再生", engine: "generic", params: { kind: "body", mode: "rise", palette: "heal" } },
  // 時空間・口寄
  { id: "x023", name: "飛雷神斬", engine: "generic", params: { kind: "projectiles", shape: "blade", count: 3, from: "hand", palette: "lightning" } },
  { id: "x024", name: "口寄・羅生門", engine: "earth", params: { size: "wall" } },
  { id: "x025", name: "口寄・三重羅生門", engine: "earth", params: { size: "huge" } },
  { id: "x026", name: "多重影分身之術", engine: "clone", params: {} },
  { id: "x027", name: "變身術", engine: "generic", params: { kind: "fog", palette: "steam" } },
  // 仙術・輪迴眼
  { id: "x028", name: "仙法・白激之術", engine: "generic", params: { kind: "gust", strength: 1.6, palette: "steam" } },
  { id: "x029", name: "神羅天征", engine: "generic", params: { kind: "gust", strength: 1.6, palette: "purple" } },
  { id: "x030", name: "萬象天引", engine: "vacuum", params: {} },
  { id: "x031", name: "地爆天星", engine: "generic", params: { kind: "dome", layout: "press", palette: "earth" } },
  { id: "x032", name: "求道玉", engine: "generic", params: { kind: "orbs", count: 9, palette: "oil" } },
].map((j) => ({ element: "other", rank: "", seals: [], ...j }));
