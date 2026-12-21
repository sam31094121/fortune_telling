#!/usr/bin/env python3
"""把 450 段網路直抓結果寫回技能檔，並補上現代解卦檔來源登記。"""
from __future__ import annotations

import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SKILL = ROOT / "docs/技能戰鬥檔案/易經/易經技能檔.md"
SIDECAR = ROOT / "reports/iching/網路直抓來源-20261212.json"


def replace_block(text: str, name: str, data: dict) -> str:
    pattern = rf"(```json iching-skill:{name}\n)([\s\S]*?)(\n```)"
    dumped = json.dumps(data, ensure_ascii=False, indent=2)
    new, n = re.subn(pattern, rf"\1{dumped}\3", text, count=1)
    if n != 1:
        raise SystemExit(f"找不到區塊 {name}")
    return new


def load_block(text: str, name: str) -> dict:
    m = re.search(rf"```json iching-skill:{name}\n([\s\S]*?)\n```", text)
    if not m:
        raise SystemExit(f"找不到區塊 {name}")
    return json.loads(m.group(1))


def main() -> None:
    sidecar = json.loads(SIDECAR.read_text(encoding="utf-8"))
    text = SKILL.read_text(encoding="utf-8")
    collation = load_block(text, "classical-collation")
    entries = {}
    for pid, entry in sidecar["entries"].items():
        item = {
            "label": entry["label"],
            "經": entry.get("經") or "",
            "注": entry.get("注") or "",
            "疏": entry.get("疏") or "",
            "缺欄": entry.get("注疏缺欄") or [],
            "url": entry["url"],
            "周易正義url": entry.get("周易正義url"),
            "fetchedAt": entry["fetchedAt"],
        }
        if entry.get("原因"):
            item["原因"] = entry["原因"]
        if entry.get("補欄說明"):
            item["補欄說明"] = entry["補欄說明"]
        if entry.get("字形備註"):
            item["字形備註"] = entry["字形備註"]
        entries[pid] = item
    collation["網路直抓"] = {
        "標記": "網路直抓",
        "驗收狀態": sidecar["驗收狀態"],
        "驗收時間": sidecar["createdAt"],
        "writer": sidecar["writer"],
        "說明": sidecar["說明"],
        "sourceSidecar": "reports/iching/網路直抓來源-20261212.json",
        "sidecarFetchedAt": sidecar["createdAt"],
        "版本": sidecar["sourceEdition"],
        "段數": sidecar["統計"]["直抓成功"],
        "統計": sidecar["統計"],
        "缺注段": sidecar.get("missingZhu") or [],
        "缺疏段": sidecar.get("missingShu") or [],
        "entries": entries,
    }
    text = replace_block(text, "classical-collation", collation)

    registry = load_block(text, "source-registry")
    source_ids = {s["source_id"] for s in registry["sources"]}
    new_sources = [
        {
            "source_id": "S-WIKISOURCE-SKQS-ZHOUYI-ZHUSHU",
            "author": "魏・王弼注；唐・孔穎達疏；維基文庫轉錄文淵閣四庫全書本",
            "locator": "https://zh.wikisource.org/wiki/周易注疏_(四庫全書本)",
            "data_type": "公開古籍頁：六十四卦經、王注、孔疏",
            "kind": "古籍版本注疏",
            "can_cite": "PASS",
            "can_reproduce": "PASS",
            "bulk_extraction": "待查核",
            "automated_crawl": "待查核",
            "training_use": "待查核",
            "license_terms": "古籍原文屬公有領域；維基文庫編輯層依 CC BY-SA 4.0",
            "accessed_at": sidecar["createdAt"][:10],
            "edition": "文淵閣四庫全書本《周易注疏》，維基文庫卷01–卷10固定修訂",
            "trust": "A",
            "tracked_path": "reports/iching/網路直抓來源-20261212.json",
            "note": "業主同意以公開古籍頁補齊450段。缺王注處已對照《周易正義》，兩本皆無則如實標記，不補寫。"
        },
        {
            "source_id": "S-ICHING-MODERN-READING-DRAFT",
            "author": "本站整理",
            "locator": "docs/技能戰鬥檔案/鬼魅阿修羅/易經現代解卦話術.json",
            "data_type": "現代白話解卦稿，須對上古籍段指紋與引文後才可顯示",
            "kind": "本站整理",
            "can_cite": "PASS",
            "can_reproduce": "PASS",
            "bulk_extraction": "PASS",
            "automated_crawl": "PASS",
            "training_use": "PASS",
            "license_terms": "本站自行撰寫之現代對照稿，不是古籍原文",
            "accessed_at": "2026-12-21",
            "edition": "2026-12-10.1",
            "trust": "C",
            "tracked_path": "docs/技能戰鬥檔案/鬼魅阿修羅/易經現代解卦話術.json",
            "note": "多數條目仍為待逐段審定；正式環境不得在未審定時顯示。缺古籍來源時整段不得產出解說。"
        },
    ]
    for source in new_sources:
        if source["source_id"] not in source_ids:
            registry["sources"].append(source)

    for claim in registry["claims"]:
        if claim["claim_id"] == "C-ZHOUYI-PASSAGES":
            for path in [
                "reports/iching/網路直抓來源-20261212.json",
                "lib/iching-wikisource-source-gate.ts",
            ]:
                if path not in claim["files"]:
                    claim["files"].append(path)
            if "S-WIKISOURCE-SKQS-ZHOUYI-ZHUSHU" not in claim["cross_references"]:
                claim["cross_references"].append("S-WIKISOURCE-SKQS-ZHOUYI-ZHUSHU")
            claim["note"] = "450段已補維基文庫四庫全書本經注疏直抓；影像核定仍見校勘簿，未因此升格VERIFIED。"

    claim_ids = {c["claim_id"] for c in registry["claims"]}
    if "C-ICHING-MODERN-READING" not in claim_ids:
        registry["claims"].append({
            "claim_id": "C-ICHING-MODERN-READING",
            "title": "現代解卦話術與審定閘門",
            "domain": "易經知識",
            "files": [
                "lib/iching-modern-reading.ts",
                "docs/技能戰鬥檔案/鬼魅阿修羅/易經現代解卦話術.json",
            ],
            "authority_files": [
                "S-ZHOUYI-ZHENGYI",
                "S-WIKISOURCE-SKQS-ZHOUYI-ZHUSHU",
            ],
            "big_data_sources": [
                "S-ICHING-MODERN-READING-DRAFT",
            ],
            "cross_references": [
                "S-ZHOUYI-ZHENGYI",
                "S-WIKISOURCE-SKQS-ZHOUYI-ZHUSHU",
                "S-WIKISOURCE-ZHOUYI",
            ],
            "conflicts": [],
            "status": "PENDING_POOL",
            "note": "現代白話不是古籍原文。顯示前必須通過段指紋、引文與450段古籍來源閘門；未審定稿不得在正式環境出現。",
        })
    registry["updatedAt"] = "2026-12-21"
    text = replace_block(text, "source-registry", registry)
    SKILL.write_text(text, encoding="utf-8")
    print("updated skill file", SKILL)


if __name__ == "__main__":
    main()
