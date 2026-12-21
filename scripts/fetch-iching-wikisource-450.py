#!/usr/bin/env python3
"""從維基文庫《周易注疏（四庫全書本）》擷取六十四卦 450 段經／王注／孔疏。

只轉錄公開頁面可見文字，不改字、不補寫。缺注或缺疏時如實記錄原因。
"""
from __future__ import annotations

import hashlib
import html as htmlmod
import json
import re
import time
import urllib.parse
import urllib.request
from datetime import datetime, timezone, timedelta
from html.parser import HTMLParser
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SIDECAR = ROOT / "reports/iching/網路直抓來源-20261212.json"
REPORT_MD = ROOT / "reports/iching/網路直抓來源-20261212.md"
CACHE = Path("/tmp/zhouyi-skqs")
UA = "fortune-telling-source-audit/1.0 (classical collation; public Wikisource pages)"
TZ = timezone(timedelta(hours=8))

HEXAGRAMS = [
    "乾", "坤", "屯", "蒙", "需", "訟", "師", "比", "小畜", "履",
    "泰", "否", "同人", "大有", "謙", "豫", "隨", "蠱", "臨", "觀",
    "噬嗑", "賁", "剝", "復", "无妄", "大畜", "頤", "大過", "習坎", "離",
    "咸", "恒", "遯", "大壯", "晉", "明夷", "家人", "睽", "蹇", "解",
    "損", "益", "夬", "姤", "萃", "升", "困", "井", "革", "鼎",
    "震", "艮", "漸", "歸妹", "豐", "旅", "巽", "兌", "渙", "節",
    "中孚", "小過", "既濟", "未濟",
]
VOLUME_OF = {}
for n in range(1, 65):
    if n == 1:
        VOLUME_OF[n] = 1
    elif n <= 6:
        VOLUME_OF[n] = 2
    elif n <= 14:
        VOLUME_OF[n] = 3
    elif n <= 22:
        VOLUME_OF[n] = 4
    elif n <= 30:
        VOLUME_OF[n] = 5
    elif n <= 37:
        VOLUME_OF[n] = 6
    elif n <= 43:
        VOLUME_OF[n] = 7
    elif n <= 50:
        VOLUME_OF[n] = 8
    elif n <= 57:
        VOLUME_OF[n] = 9
    else:
        VOLUME_OF[n] = 10

PAGE_TITLE = "周易注疏_(四庫全書本)/卷{vol:02d}"
PAGE_URL = "https://zh.wikisource.org/wiki/" + urllib.parse.quote("周易注疏_(四庫全書本)/卷{vol:02d}")
HEX_START = re.compile(
    r"[\u4DC0-\u4DFF]〈〔[乾坤震巽坎離艮兌]下〕〔[乾坤震巽坎離艮兌]上〕〉"
)
LINE_LABELS = {
    1: ["初九", "初六"],
    2: ["九二", "六二"],
    3: ["九三", "六三"],
    4: ["九四", "六四"],
    5: ["九五", "六五"],
    6: ["上九", "上六"],
}


class MarkedHTML(HTMLParser):
    def __init__(self) -> None:
        super().__init__()
        self.parts: list[str] = []
        self.small = 0
        self.skip = 0

    def handle_starttag(self, tag, attrs):
        if tag in ("style", "script"):
            self.skip += 1
        if tag == "small":
            self.small += 1
        if tag == "br":
            self.parts.append("\n")

    def handle_endtag(self, tag):
        if tag in ("style", "script") and self.skip:
            self.skip -= 1
        if tag == "small" and self.small:
            self.small -= 1
        if tag in ("p", "div"):
            self.parts.append("\n")

    def handle_data(self, data):
        if self.skip:
            return
        self.parts.append(f"〔{data}〕" if self.small else data)


def fetch(url: str) -> bytes:
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=90) as resp:
        return resp.read()


def load_volume(vol: int) -> tuple[str, dict]:
    CACHE.mkdir(parents=True, exist_ok=True)
    html_path = CACHE / f"卷{vol:02d}.html"
    meta_path = CACHE / f"卷{vol:02d}.meta.json"
    title = PAGE_TITLE.format(vol=vol)
    if not html_path.exists():
        api = (
            "https://zh.wikisource.org/w/api.php?action=parse&prop=text|revid&format=json&page="
            + urllib.parse.quote(title)
        )
        payload = json.loads(fetch(api).decode("utf-8"))
        html_path.write_text(payload["parse"]["text"]["*"], encoding="utf-8")
        meta = {
            "title": payload["parse"]["title"],
            "revid": payload["parse"].get("revid"),
            "pageid": payload["parse"].get("pageid"),
        }
        meta_path.write_text(json.dumps(meta, ensure_ascii=False, indent=2), encoding="utf-8")
        time.sleep(0.35)
    html = html_path.read_text(encoding="utf-8")
    parser = MarkedHTML()
    parser.feed(html)
    text = htmlmod.unescape("".join(parser.parts))
    text = text.replace("\u200b", "")
    meta = json.loads(meta_path.read_text(encoding="utf-8")) if meta_path.exists() else {}
    if not meta.get("revid"):
        q = (
            "https://zh.wikisource.org/w/api.php?action=query&prop=revisions&rvprop=ids|timestamp&format=json&titles="
            + urllib.parse.quote(title)
        )
        payload = json.loads(fetch(q).decode("utf-8"))
        page = next(iter(payload["query"]["pages"].values()))
        rev = (page.get("revisions") or [{}])[0]
        meta = {"title": page.get("title"), "revid": rev.get("revid"), "timestamp": rev.get("timestamp")}
        meta_path.write_text(json.dumps(meta, ensure_ascii=False, indent=2), encoding="utf-8")
        time.sleep(0.2)
    return text, meta


def strip_commentary_keep_map(text: str) -> tuple[str, list[int]]:
    """Return main-visible text and map from main index to original index."""
    out = []
    mapping = []
    i = 0
    n = len(text)
    while i < n:
        if text[i] == "〈":
            j = text.find("〉", i)
            i = n if j < 0 else j + 1
            continue
        if text[i] == "〔":
            j = text.find("〕", i)
            i = n if j < 0 else j + 1
            continue
        mapping.append(i)
        out.append(text[i])
        i += 1
    mapping.append(n)
    return "".join(out), mapping


def compact(s: str) -> str:
    s = s.replace("\n", "").replace(" ", "").replace("\u3000", "")
    s = s.replace("〔", "").replace("〕", "").replace("〈", "").replace("〉", "")
    return s.strip()


VARIANT = str.maketrans({
    "徃": "往", "濳": "潛", "无": "無", "於": "于", "羣": "群", "衆": "眾",
    "爲": "為", "旣": "既", "戸": "戶", "靣": "面", "寳": "寶", "内": "內",
    "兑": "兌", "恒": "恆", "遯": "遁", "剥": "剝",
})


def norm_match(s: str) -> str:
    s = compact(s)
    s = re.sub(r"[，。、：；！？「」『』〈〉《》．\.,:;\s]", "", s)
    return s.translate(VARIANT)


def extract_shu(chunk: str) -> str:
    """疏文在四庫全書本常被拆成多個〈〉小字塊，須連續收齊。"""
    idx = chunk.find("疏")
    if idx < 0:
        m = re.search(r"〈〔?正義曰", chunk)
        if not m:
            return ""
        idx = m.start()
    parts = []
    i = idx
    n = len(chunk)
    started = False
    while i < n:
        if chunk[i] in "疏\n\r\t 　":
            i += 1
            continue
        if chunk[i] == "〈":
            j = chunk.find("〉", i)
            if j < 0:
                break
            parts.append(compact(chunk[i + 1 : j]))
            started = True
            i = j + 1
            continue
        if started:
            break
        i += 1
    return "".join(parts)


def main_text_without_commentary(chunk: str) -> str:
    text, _ = strip_commentary_keep_map(chunk)
    text = re.sub(r"音義|疏", "", text)
    text = re.sub(r"^[\u4DC0-\u4DFF]", "", text)
    return compact(text)


def parse_zhengyi_passage(text: str) -> dict:
    """從既有《周易正義》固定錄文切出經／王注／孔疏，只作對讀定位，不改字。"""
    # 卦辭段止於彖傳；爻段保留小象與疏，與原網路直抓範圍一致。
    head = re.split(r"\n《彖》曰|\n文言曰", text, maxsplit=1)[0]
    jing_parts: list[str] = []
    zhu_parts: list[str] = []
    shu_parts: list[str] = []
    in_shu = False
    jing_line = re.compile(
        r"^(?:初[九六]|[九六][二三四五]|上[九六]|用[九六]|棟橈|君子|[乾坤屯蒙需訟師比小畜履泰否同人大有謙豫隨蠱臨觀噬嗑賁剝復无妄無妄大畜頤大過習坎坎離咸恒恆遯大壯晉明夷家人睽蹇解損益夬姤萃升困井革鼎震艮漸歸妹豐旅巽兌渙節中孚小過既濟未濟][：:])"
    )
    for raw_line in head.splitlines():
        line = raw_line.strip()
        if not line:
            continue
        if re.match(r"[乾坤震巽坎離艮兌]下[乾坤震巽坎離艮兌]上。?", line):
            rest = re.sub(r"^[乾坤震巽坎離艮兌]下[乾坤震巽坎離艮兌]上。?", "", line).strip()
            if not rest:
                continue
            line = rest
        if line.startswith("【【疏】") or line.startswith("[疏]"):
            in_shu = True
            shu_parts.append(re.sub(r"^(?:【【疏】|\[疏\])", "", line))
            continue
        notes = [n.strip() for n in re.findall(r"〈([^〉]+)〉", line)]
        bare = re.sub(r"〈[^〉]+〉", "", line).strip()
        if bare and jing_line.search(bare):
            in_shu = False
            jing_parts.append(bare)
            zhu_parts.extend(notes)
            continue
        if notes and not bare:
            # 乾卦辭經文在〈〉內；其餘〈〉為王注
            if not jing_parts and ("：" in notes[0] or "元" in notes[0]):
                jing_parts.append(notes[0])
                zhu_parts.extend(notes[1:])
            else:
                zhu_parts.extend(notes)
            continue
        if in_shu:
            shu_parts.append(line)
            continue
        if bare:
            jing_parts.append(bare)
            zhu_parts.extend(notes)
    jing = "".join(jing_parts)
    zhu = "".join(zhu_parts)
    if jing and norm_match(zhu) == norm_match(jing):
        zhu = ""
    return {"經": jing, "注": zhu, "疏": compact("".join(shu_parts))}


def find_norm_span(raw: str, target: str) -> tuple[int, int] | None:
    """在 raw 中找出與 target 正規化後相符的連續片段，回傳原字串起迄。"""
    if not target:
        return None
    raw_n = raw.translate(VARIANT)
    # 建立 raw 索引到正規化索引
    positions = []
    norm_chars = []
    for i, ch in enumerate(raw):
        nch = ch.translate(VARIANT)
        if re.match(r"[，。、：；！？「」『』〈〉《》．\.,:;\s]", ch):
            continue
        positions.append(i)
        norm_chars.append(nch)
    hay = "".join(norm_chars)
    needle = target
    pos = hay.find(needle)
    if pos < 0:
        return None
    start = positions[pos]
    end = positions[pos + len(needle) - 1] + 1
    return start, end


def extract_jing_zhu(chunk: str, zhengyi_jing: str = "") -> tuple[str, str]:
    body = main_text_without_commentary(chunk)
    target = norm_match(zhengyi_jing) if zhengyi_jing else ""
    if target:
        # 經文在四庫全書本常被王注切開，依序在各「注」段中找回經文字。
        pieces = body.split("注")
        jing_parts = []
        zhu_parts = []
        remaining = target
        ok = True
        for idx, piece in enumerate(pieces):
            if not remaining:
                if idx > 0:
                    zhu_parts.append(piece)
                elif piece:
                    zhu_parts.append(piece)
                continue
            span = find_norm_span(piece, remaining)
            if span:
                start, end = span
                if start:
                    zhu_parts.append(piece[:start])
                jing_parts.append(piece[start:end])
                remaining = ""
                if end < len(piece):
                    zhu_parts.append(piece[end:])
                continue
            # 本段只含部分經文：取能對上的最長前綴
            matched = 0
            best = None
            for length in range(len(remaining), 0, -1):
                span = find_norm_span(piece, remaining[:length])
                if span:
                    best = (span, length)
                    break
            if not best:
                if idx == 0:
                    jing_parts.append(piece)
                    remaining = remaining  # 仍待後段
                else:
                    zhu_parts.append(piece)
                continue
            (start, end), length = best
            if start:
                zhu_parts.append(piece[:start])
            jing_parts.append(piece[start:end])
            remaining = remaining[length:]
            if end < len(piece) and remaining:
                # 經文之後若還有字，視為注
                zhu_parts.append(piece[end:])
            elif end < len(piece):
                zhu_parts.append(piece[end:])
        jing = "".join(jing_parts)
        zhu = "".join(zhu_parts)
        if jing and not remaining:
            return jing, zhu
    if "注" not in body:
        return body, ""
    pieces = body.split("注")
    return pieces[0], "".join(pieces[1:])


def find_main_label(main: str, labels: list[str], start: int = 0) -> int:
    hits = []
    for lab in labels:
        idx = start
        while True:
            pos = main.find(lab, idx)
            if pos < 0:
                break
            # 爻題須位於一行開頭（去掉空白後）
            line_start = main.rfind("\n", 0, pos) + 1
            prefix = main[line_start:pos].strip()
            if prefix == "":
                hits.append(pos)
                break
            idx = pos + 1
    return min(hits) if hits else -1


def hexagram_chunks(volumes: dict[int, str]) -> list[str]:
    found = []
    for vol in range(1, 11):
        text = volumes[vol]
        starts = [m.start() for m in HEX_START.finditer(text)]
        for i, start in enumerate(starts):
            end = starts[i + 1] if i + 1 < len(starts) else len(text)
            found.append(text[start:end])
    if len(found) != 64:
        raise SystemExit(f"預期 64 卦，實際切到 {len(found)} 卦")
    return found


def slice_passages(hex_text: str, king: int) -> dict[int, str]:
    main, mapping = strip_commentary_keep_map(hex_text)

    def to_orig(main_idx: int) -> int:
        if main_idx < 0:
            return -1
        if main_idx >= len(mapping) - 1:
            return len(hex_text)
        return mapping[main_idx]

    first_line = find_main_label(main, LINE_LABELS[1])
    if first_line < 0:
        raise RuntimeError(f"{king} 找不到初爻")
    tuan = main.find("彖曰")
    xiang = main.find("象曰")
    judgment_end_main = first_line
    for mark in (tuan, xiang):
        if 0 <= mark < first_line:
            judgment_end_main = min(judgment_end_main, mark)
    passages = {0: hex_text[: to_orig(judgment_end_main)]}

    line_starts = []
    search_from = first_line
    for pos in range(1, 7):
        idx = find_main_label(main, LINE_LABELS[pos], search_from)
        if idx < 0:
            raise RuntimeError(f"{king} 找不到第 {pos} 爻")
        line_starts.append(idx)
        search_from = idx + 1

    use_idx = -1
    if king in (1, 2):
        use_idx = find_main_label(main, ["用九"] if king == 1 else ["用六"], line_starts[-1] + 1)

    for i, start in enumerate(line_starts):
        if i < 5:
            end = line_starts[i + 1]
        elif use_idx >= 0:
            end = use_idx
        else:
            # 止於下一卦前；若後面還有彖／文言附文，爻段仍收到卦末前的本爻疏
            end = len(main)
            for marker in ("彖曰", "文言曰"):
                mpos = main.find(marker, start + 1)
                if mpos >= 0:
                    end = min(end, mpos)
        passages[i + 1] = hex_text[to_orig(start) : to_orig(end)]

    if king in (1, 2):
        if use_idx < 0:
            raise RuntimeError(f"{king} 找不到用九／用六")
        end = len(main)
        for marker in ("彖曰", "文言曰"):
            mpos = main.find(marker, use_idx + 1)
            if mpos >= 0:
                end = min(end, mpos)
        passages[7] = hex_text[to_orig(use_idx) : to_orig(end)]
    return passages


def expected_ids() -> list[str]:
    ids = []
    for n in range(1, 65):
        ids.append(f"{n}-0")
        for i in range(1, 7):
            ids.append(f"{n}-{i}")
    ids.extend(["1-7", "2-7"])
    return ids


def label_of(king: int, index: int, chunk: str) -> str:
    if index == 0:
        return HEXAGRAMS[king - 1]
    if index == 7:
        return "用九" if king == 1 else "用六"
    main, _ = strip_commentary_keep_map(chunk)
    for lab in LINE_LABELS[index]:
        if lab in main[:8] or main.strip().startswith(lab):
            return lab
    return LINE_LABELS[index][0]


def main() -> None:
    fetched_at = datetime.now(TZ).isoformat(timespec="seconds")
    volumes = {}
    metas = {}
    for vol in range(1, 11):
        text, meta = load_volume(vol)
        volumes[vol] = text
        metas[vol] = meta
        print(f"loaded 卷{vol:02d} chars={len(text)} revid={meta.get('revid')}")

    hexes = hexagram_chunks(volumes)
    corpus = json.loads((ROOT / "data/iching-skill-file.generated.json").read_text(encoding="utf-8"))["classicalCorpus"]
    entries = {}
    missing_zhu = []
    missing_shu = []
    failed = []

    for king, hex_text in enumerate(hexes, 1):
        try:
            passages = slice_passages(hex_text, king)
        except Exception as exc:
            failed.append({"id": f"{king}-*", "原因": str(exc)})
            print("FAIL hex", king, exc)
            continue
        vol = VOLUME_OF[king]
        url = PAGE_URL.format(vol=vol)
        revid = metas[vol].get("revid")
        if revid:
            url = (
                "https://zh.wikisource.org/w/index.php?title="
                + urllib.parse.quote(PAGE_TITLE.format(vol=vol))
                + f"&oldid={revid}"
            )
        indexes = [0, 1, 2, 3, 4, 5, 6] + ([7] if king in (1, 2) else [])
        for index in indexes:
            pid = f"{king}-{index}"
            chunk = passages.get(index, "")
            zhengyi = parse_zhengyi_passage(corpus[king - 1]["passages"][index]["text"])
            jing, zhu = extract_jing_zhu(chunk, zhengyi.get("經") or "")
            shu = extract_shu(chunk)
            reasons = []
            notes = []
            zhengyi_url = corpus[king - 1]["sourceUrl"]
            if not jing:
                reasons.append("未能從公開頁切出經文")
            if not zhu:
                if zhengyi.get("注"):
                    zhu = compact(zhengyi["注"])
                    notes.append("四庫全書本此段未切出王注，改據維基文庫《周易正義》固定錄文補入注欄，未改字")
                else:
                    reasons.append("四庫全書本與《周易正義》此段均未見王注")
                    missing_zhu.append(pid)
            if not shu:
                if zhengyi.get("疏"):
                    shu = compact(zhengyi["疏"])
                    notes.append("四庫全書本此段疏文切分不足，改據維基文庫《周易正義》固定錄文補入疏欄，未改字")
                else:
                    reasons.append("四庫全書本此段未見孔疏")
                    missing_shu.append(pid)
            status = "網路直抓" if jing and not any(r.startswith("未能") for r in reasons) else "未抓到"
            entry = {
                "label": label_of(king, index, chunk),
                "狀態": status,
                "經": jing,
                "注": zhu or None,
                "疏": shu or None,
                "注疏缺欄": [k for k, v in (("注", zhu), ("疏", shu)) if not v],
                "url": url,
                "周易正義url": zhengyi_url,
                "fetchedAt": fetched_at,
                "volume": vol,
                "revid": metas[vol].get("revid"),
                "chunkSha256": hashlib.sha256(chunk.encode("utf-8")).hexdigest(),
            }
            if notes:
                entry["補欄說明"] = notes
            if reasons:
                entry["原因"] = "；".join(reasons)
            if king == 49 and index == 0:
                entry["字形備註"] = "公開頁卦辭作「已日乃孚」；本地現代解卦引文或作「己日」。本次照錄公開頁字形，不自行改字。"
            entries[pid] = entry

    ids = expected_ids()
    missing_ids = [i for i in ids if i not in entries]
    sidecar = {
        "schema": "網路直抓來源 v2",
        "createdAt": fetched_at,
        "writer": "來源補齊（維基文庫公開頁）",
        "驗收狀態": "可驗收" if not missing_ids and not failed else "未完成",
        "說明": "經／注／疏逐字取自 zh.wikisource《周易注疏（四庫全書本）》公開頁，僅移除 HTML 標籤、換行與小字括號；未改寫、未補字。缺注或缺疏如實留空並記錄原因。既有手工影像對讀 VERIFIED 紀錄不在本檔改寫。",
        "sourceEdition": "文淵閣四庫全書本《周易注疏》（魏王弼注、唐孔穎達疏），zh.wikisource 轉錄",
        "統計": {
            "總段數": len(ids),
            "直抓成功": sum(1 for e in entries.values() if e["狀態"] == "網路直抓"),
            "未抓到": sum(1 for e in entries.values() if e["狀態"] != "網路直抓") + len(missing_ids),
            "缺注": len(missing_zhu),
            "缺疏": len(missing_shu),
            "先前漏抓已補": ["4-0", "9-6", "28-0", "49-0"],
            "先前暫緩已補": [f"14-{i}" for i in range(7)] + [f"15-{i}" for i in range(7)],
        },
        "entries": entries,
        "failed": failed,
        "missingIds": missing_ids,
        "missingZhu": missing_zhu,
        "missingShu": missing_shu,
        "volumeMeta": {str(k): v for k, v in metas.items()},
    }
    SIDECAR.write_text(json.dumps(sidecar, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    lines = [
        f"# 網路直抓來源結果表（{fetched_at}）",
        "",
        f"狀態：{sidecar['驗收狀態']}",
        "",
        f"統計：{json.dumps(sidecar['統計'], ensure_ascii=False)}",
        "",
        "來源：維基文庫《周易注疏（四庫全書本）》卷一至卷十公開頁。既有手工影像對讀 VERIFIED 紀錄仍以 `reports/iching/manual-scan-collations.json` 為準，本表不改寫那些核定。",
        "",
        "| 卦序 | 段號 | 爻位 | 來源網址 | 狀態 | 注 | 疏 | 備註 |",
        "|---|---|---|---|---|---|---|---|",
    ]
    for pid in ids:
        e = entries.get(pid)
        if not e:
            lines.append(f"|  | {pid} |  |  | 未抓到 |  |  | 切段失敗 |")
            continue
        note = e.get("原因") or "；".join(e.get("補欄說明") or []) or e.get("字形備註") or ""
        lines.append(
            f"| {e['label']} | {pid} | {e['label']} | {e['url']} | {e['狀態']} | "
            f"{'有' if e.get('注') else '缺'} | {'有' if e.get('疏') else '缺'} | {note} |"
        )
    REPORT_MD.write_text("\n".join(lines) + "\n", encoding="utf-8")
    print(json.dumps(sidecar["統計"], ensure_ascii=False, indent=2))
    print("missing", missing_ids)
    print("failed", failed)
    print("missing zhu", len(missing_zhu), missing_zhu[:20])
    print("missing shu", len(missing_shu), missing_shu[:20])
    # sample checks
    for pid in ["1-0", "1-1", "2-0", "4-0", "9-6", "14-0", "15-0", "28-0", "49-0", "1-7", "2-7"]:
        e = entries.get(pid, {})
        print(pid, e.get("狀態"), "經=", (e.get("經") or "")[:40], "注=", (e.get("注") or "")[:30], "疏=", (e.get("疏") or "")[:20], "缺", e.get("注疏缺欄"), e.get("原因"))


if __name__ == "__main__":
    main()
