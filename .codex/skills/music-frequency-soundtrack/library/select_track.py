#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""個人化自動配樂選曲器（music-frequency-soundtrack 音樂庫）

用法：
  python select_track.py --element 水 --age senior --style 命盤靜心閱讀
  python select_track.py --json '{"element":"火","ageGroup":"young","style":"神獸展示"}'
  python select_track.py --selftest

輸入：element（木/火/土/金/水，八字喜用五行）、ageGroup（young/middle/senior）、
      style 或 mood（情境或風格）。輸出：最適合的真實公領域音樂檔路徑與備選。
只用 Python 標準庫，Windows / Linux 皆可執行。
"""
import argparse, json, os, sys

HERE = os.path.dirname(os.path.abspath(__file__))
MANIFEST = os.path.join(HERE, "tracks-manifest.json")

ELEMENT_ALIAS = {"木": "木", "wood": "木", "火": "火", "fire": "火", "土": "土", "earth": "土",
                 "金": "金", "metal": "金", "水": "水", "water": "水"}
AGE_ALIAS = {"young": "young", "年輕": "young", "青年": "young", "少年": "young",
             "middle": "middle", "中壯年": "middle", "中年": "middle", "壯年": "middle",
             "senior": "senior", "長輩": "senior", "長者": "senior", "年長": "senior", "老年": "senior"}
EPIC_WORDS = ["震撼", "莊嚴", "氣勢", "開場", "神獸", "戰鬥", "史詩", "epic", "battle", "opening", "grand"]
RELAX_WORDS = ["放鬆", "靜心", "命盤", "閱讀", "柔和", "冥想", "relax", "calm", "meditation", "reading"]


def load():
    with open(MANIFEST, encoding="utf-8") as f:
        return json.load(f)


def norm_category(style, mood):
    text = " ".join(str(x) for x in (style, mood) if x).lower()
    if any(w.lower() in text for w in EPIC_WORDS):
        return "epic"
    if any(w.lower() in text for w in RELAX_WORDS):
        return "relaxation"
    return None


def select(element=None, ageGroup=None, style=None, mood=None, manifest=None):
    m = manifest or load()
    el = ELEMENT_ALIAS.get(str(element).strip().lower() if element else "", None) if element else None
    if element and el is None:
        el = ELEMENT_ALIAS.get(str(element).strip(), None)
    age = AGE_ALIAS.get(str(ageGroup).strip().lower(), None) if ageGroup else None
    if ageGroup and age is None:
        age = AGE_ALIAS.get(str(ageGroup).strip(), None)
    cat = norm_category(style, mood)
    scored = []
    for t in m["tracks"]:
        s = 0.0
        why = []
        if cat:
            if t["category"] == cat:
                s += 100; why.append("情境類別相符 +100")
            else:
                s -= 100
        if el:
            if el in t["elements"]:
                s += 10; why.append(f"五行{el}相符 +10")
            pref = m["personalization"]["elementPreference"].get(el, {}).get(t["category"], [])
            if t["id"] in pref:
                idx = pref.index(t["id"])
                bonus = 6 - idx
                s += bonus; why.append(f"五行{el}偏好序 +{bonus}")
                # 五行主推薦：偏好序第 1 首額外 +30（長輩震撼類除外，仍以舒適度優先）
                if idx == 0 and not (age == "senior" and t["category"] == "epic"):
                    s += 30; why.append(f"五行{el}主推薦 +30")
        if age == "senior" and t["category"] == "epic":
            if t["id"] in ("beethoven-symphony-no5-mvt1", "wagner-ride-of-the-valkyries"):
                s -= 20; why.append("長輩震撼類排除強弱起伏大的曲目 −20")
            b = t.get("comfortScore", 0) * 6
            s += b; why.append(f"長輩震撼類舒適度優先 +{b}")
        elif age:
            if age in t["ageGroups"]:
                s += 4; why.append(f"年齡層{age}相符 +4")
            pref = m["personalization"]["agePreference"].get(age, {}).get(t["category"], [])
            if t["id"] in pref:
                bonus = 5 - pref.index(t["id"])
                s += bonus; why.append(f"年齡層{age}偏好序 +{bonus}")
        s += t.get("comfortScore", 0) * 0.1  # 同分時以聽感舒適度優先
        scored.append((s, -t.get("order", 99), t, why))
    scored.sort(key=lambda x: (x[0], x[1]), reverse=True)
    best = scored[0]
    t = best[2]
    return {
        "input": {"element": el, "ageGroup": age, "style": style, "mood": mood, "category": cat or "未指定（依五行與年齡層判斷）"},
        "selected": {"id": t["id"], "title": t["title"], "path": t["file"],
                     "absolutePath": os.path.join(HERE, t["file"].replace("/", os.sep)),
                     "listeningFeel": t["listeningFeel"], "layerType": t["layerType"]},
        "reasons": best[3],
        "alternatives": [{"id": x[2]["id"], "path": x[2]["file"]} for x in scored[1:3]],
    }


SELFTEST = [
    {"element": "水", "ageGroup": "senior", "style": "命盤靜心閱讀"},
    {"element": "木", "ageGroup": "young", "style": "命盤靜心閱讀"},
    {"element": "土", "ageGroup": "middle", "style": "命盤靜心閱讀"},
    {"element": "金", "ageGroup": "senior", "style": "放鬆"},
    {"element": "火", "ageGroup": "young", "style": "神獸展示"},
    {"element": "火", "ageGroup": "senior", "style": "氣勢開場"},
    {"element": "土", "ageGroup": "middle", "style": "莊嚴開場"},
    {"element": "水", "ageGroup": "middle", "style": "震撼"},
    {"element": "金", "ageGroup": "young", "style": "史詩戰鬥"},
    {"element": "木", "ageGroup": "senior", "style": "靜心"},
]


def element_grid(m):
    """五行細分檢查：5 五行 × 3 年齡層 × 放鬆／震撼；放鬆類要求同一年齡層下五種五行主推薦各不相同"""
    rows, relax_distinct = [], True
    for style, cat in (("命盤靜心閱讀", "relaxation"), ("莊嚴開場", "epic")):
        for age in ("young", "middle", "senior"):
            picks = {el: select(el, age, style, manifest=m)["selected"]["id"] for el in ("木", "火", "土", "金", "水")}
            uniq = len(set(picks.values()))
            if cat == "relaxation" and uniq != 5:
                relax_distinct = False
            rows.append({"category": cat, "ageGroup": age, "picks": picks, "distinctCount": uniq})
    return rows, relax_distinct


def selftest():
    m = load()
    rows, ok = [], True
    for q in SELFTEST:
        r = select(manifest=m, **q)
        p = os.path.join(HERE, r["selected"]["path"].replace("/", os.sep))
        exists = os.path.isfile(p)
        ok = ok and exists
        rows.append({**q, "selected": r["selected"]["id"], "path": r["selected"]["path"], "fileExists": exists})
    distinct = sorted(set(r["selected"] for r in rows))
    grid = element_grid(m)
    out = {"cases": rows, "distinctTracks": distinct, "distinctCount": len(distinct),
           "allFilesExist": ok, "elementGrid": grid[0], "relaxationPrimaryDistinct": grid[1],
           "pass": ok and len(distinct) >= 5 and grid[1]}
    print(json.dumps(out, ensure_ascii=False, indent=2))
    return 0 if out["pass"] else 1


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--element"); ap.add_argument("--age"); ap.add_argument("--style"); ap.add_argument("--mood")
    ap.add_argument("--json"); ap.add_argument("--selftest", action="store_true")
    a = ap.parse_args()
    if a.selftest:
        sys.exit(selftest())
    if a.json:
        q = json.loads(a.json)
        r = select(q.get("element"), q.get("ageGroup") or q.get("age"), q.get("style"), q.get("mood"))
    else:
        r = select(a.element, a.age, a.style, a.mood)
    print(json.dumps(r, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
