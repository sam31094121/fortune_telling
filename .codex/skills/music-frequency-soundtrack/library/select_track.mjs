#!/usr/bin/env node
// 個人化自動配樂選曲器（Node.js 版，與 select_track.py 規則相同；給沒有 Python 的 Windows 電腦使用）
// 用法：
//   node select_track.mjs --element 水 --age senior --style 命盤靜心閱讀
//   node select_track.mjs --json "{\"element\":\"火\",\"ageGroup\":\"young\",\"style\":\"神獸展示\"}"
//   node select_track.mjs --selftest
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const manifest = JSON.parse(fs.readFileSync(path.join(HERE, "tracks-manifest.json"), "utf8"));

const ELEMENT_ALIAS = { "木": "木", wood: "木", "火": "火", fire: "火", "土": "土", earth: "土", "金": "金", metal: "金", "水": "水", water: "水" };
const AGE_ALIAS = { young: "young", "年輕": "young", "青年": "young", "少年": "young", middle: "middle", "中壯年": "middle", "中年": "middle", "壯年": "middle", senior: "senior", "長輩": "senior", "長者": "senior", "年長": "senior", "老年": "senior" };
const EPIC_WORDS = ["震撼", "莊嚴", "氣勢", "開場", "神獸", "戰鬥", "史詩", "epic", "battle", "opening", "grand"];
const RELAX_WORDS = ["放鬆", "靜心", "命盤", "閱讀", "柔和", "冥想", "relax", "calm", "meditation", "reading"];
const SENIOR_EPIC_EXCLUDE = ["beethoven-symphony-no5-mvt1", "wagner-ride-of-the-valkyries"];

const alias = (map, v) => (v == null || v === "" ? null : map[String(v).trim().toLowerCase()] ?? map[String(v).trim()] ?? null);

function normCategory(style, mood) {
  const text = [style, mood].filter(Boolean).map(String).join(" ").toLowerCase();
  if (EPIC_WORDS.some((w) => text.includes(w.toLowerCase()))) return "epic";
  if (RELAX_WORDS.some((w) => text.includes(w.toLowerCase()))) return "relaxation";
  return null;
}

function select({ element, ageGroup, style, mood } = {}) {
  const m = manifest;
  const el = alias(ELEMENT_ALIAS, element);
  const age = alias(AGE_ALIAS, ageGroup);
  const cat = normCategory(style, mood);
  const scored = m.tracks.map((t) => {
    let s = 0;
    const why = [];
    if (cat) {
      if (t.category === cat) { s += 100; why.push("情境類別相符 +100"); } else { s -= 100; }
    }
    if (el) {
      if (t.elements.includes(el)) { s += 10; why.push("五行" + el + "相符 +10"); }
      const pref = m.personalization.elementPreference[el]?.[t.category] ?? [];
      const i = pref.indexOf(t.id);
      if (i >= 0) { s += 6 - i; why.push("五行" + el + "偏好序 +" + (6 - i)); }
      // 五行主推薦：偏好序第 1 首額外 +30（長輩震撼類除外，仍以舒適度優先）
      if (i === 0 && !(age === "senior" && t.category === "epic")) { s += 30; why.push("五行" + el + "主推薦 +30"); }
    }
    if (age === "senior" && t.category === "epic") {
      if (SENIOR_EPIC_EXCLUDE.includes(t.id)) { s -= 20; why.push("長輩震撼類排除強弱起伏大的曲目 −20"); }
      const b = (t.comfortScore ?? 0) * 6;
      s += b; why.push("長輩震撼類舒適度優先 +" + b);
    } else if (age) {
      if (t.ageGroups.includes(age)) { s += 4; why.push("年齡層" + age + "相符 +4"); }
      const pref = m.personalization.agePreference[age]?.[t.category] ?? [];
      const i = pref.indexOf(t.id);
      if (i >= 0) { s += 5 - i; why.push("年齡層" + age + "偏好序 +" + (5 - i)); }
    }
    s += (t.comfortScore ?? 0) * 0.1;
    return { s, tie: -(t.order ?? 99), t, why };
  });
  scored.sort((a, b) => b.s - a.s || b.tie - a.tie);
  const best = scored[0];
  const t = best.t;
  return {
    input: { element: el, ageGroup: age, style: style ?? null, mood: mood ?? null, category: cat ?? "未指定（依五行與年齡層判斷）" },
    selected: { id: t.id, title: t.title, path: t.file, absolutePath: path.join(HERE, ...t.file.split("/")), listeningFeel: t.listeningFeel, layerType: t.layerType },
    reasons: best.why,
    alternatives: scored.slice(1, 3).map((x) => ({ id: x.t.id, path: x.t.file })),
  };
}

// 五行細分檢查：5 五行 × 3 年齡層 × 放鬆／震撼，列出每個組合的選曲；放鬆類要求同一年齡層下五種五行主推薦各不相同
function elementGrid() {
  const els = ["木", "火", "土", "金", "水"];
  const ages = ["young", "middle", "senior"];
  const styles = [["命盤靜心閱讀", "relaxation"], ["莊嚴開場", "epic"]];
  const rows = [];
  let relaxDistinct = true;
  for (const [style, cat] of styles) {
    for (const age of ages) {
      const picks = {};
      for (const el of els) picks[el] = select({ element: el, ageGroup: age, style }).selected.id;
      const uniq = new Set(Object.values(picks)).size;
      if (cat === "relaxation" && uniq !== 5) relaxDistinct = false;
      rows.push({ category: cat, ageGroup: age, picks, distinctCount: uniq });
    }
  }
  return { rows, relaxDistinct };
}

const SELFTEST = [
  { element: "水", ageGroup: "senior", style: "命盤靜心閱讀" },
  { element: "木", ageGroup: "young", style: "命盤靜心閱讀" },
  { element: "土", ageGroup: "middle", style: "命盤靜心閱讀" },
  { element: "金", ageGroup: "senior", style: "放鬆" },
  { element: "火", ageGroup: "young", style: "神獸展示" },
  { element: "火", ageGroup: "senior", style: "氣勢開場" },
  { element: "土", ageGroup: "middle", style: "莊嚴開場" },
  { element: "水", ageGroup: "middle", style: "震撼" },
  { element: "金", ageGroup: "young", style: "史詩戰鬥" },
  { element: "木", ageGroup: "senior", style: "靜心" },
];

function selftest() {
  let ok = true;
  const cases = SELFTEST.map((q) => {
    const r = select(q);
    const exists = fs.existsSync(path.join(HERE, ...r.selected.path.split("/")));
    ok = ok && exists;
    return { ...q, selected: r.selected.id, path: r.selected.path, fileExists: exists };
  });
  const distinct = [...new Set(cases.map((c) => c.selected))].sort();
  const grid = elementGrid();
  const out = { cases, distinctTracks: distinct, distinctCount: distinct.length, allFilesExist: ok, elementGrid: grid.rows, relaxationPrimaryDistinct: grid.relaxDistinct, pass: ok && distinct.length >= 5 && grid.relaxDistinct };
  console.log(JSON.stringify(out, null, 2));
  return out.pass ? 0 : 1;
}

const args = process.argv.slice(2);
const opt = (name) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : undefined; };
if (args.includes("--selftest")) process.exit(selftest());
let q;
if (opt("--json")) {
  const j = JSON.parse(opt("--json"));
  q = { element: j.element, ageGroup: j.ageGroup ?? j.age, style: j.style, mood: j.mood };
} else {
  q = { element: opt("--element"), ageGroup: opt("--age"), style: opt("--style"), mood: opt("--mood") };
}
console.log(JSON.stringify(select(q), null, 2));
