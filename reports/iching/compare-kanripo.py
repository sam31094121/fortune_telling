"""Compare fixed WYG electronic witnesses; offsets refer to Han characters only."""
import difflib
import hashlib
import json
import re
import subprocess
import sys
from pathlib import Path

root = Path(__file__).resolve().parents[2]
repo = Path(sys.argv[1])
rev = "0fa05af11e9229b6cc6febe312d541fc6d4ec3bf"
target = Path(__file__).with_name("kanripo-passage-comparison.json")
corpus = json.loads((root / "data/iching-skill-file.generated.json").read_text("utf8"))["classicalCorpus"]
han = re.compile(r"[\u3400-\u9fff\uf900-\ufaff\U00020000-\U000323af]")


def chars(s):
    return "".join(han.findall(s))


records = []
for book in range(12, 31, 2):
    name = f"KR1a0007_{book:03}.txt"
    raw = subprocess.check_output(["git", "-C", str(repo), "show", f"{rev}:{name}"]).decode()
    rows = raw.splitlines()
    heads = [i for i, s in enumerate(rows) if re.match(r"^[䷀-䷿]", s)]
    pages = []
    page = ""
    for line in rows:
        tag = re.match(r"<pb:([^>]+)>", line)
        if tag:
            page = tag[1]
        pages.append(page)
    for start, end in zip(heads, heads[1:] + [len(rows)]):
        number = ord(rows[start][0]) - ord("䷀") + 1
        if name == "KR1a0007_018.txt" and rows[start].startswith("䷳(巽下/艮上)") and rows[start+1].startswith("蠱元亨"):
            number = 18  # The electronic glyph says 艮; the title and trigrams say 蠱.
        passages = corpus[number - 1]["passages"]
        bounds = [start]
        for passage in passages[1:]:
            found = next((i for i in range(bounds[-1] + 1, end) if rows[i].startswith(passage["label"])), None)
            assert found is not None, (number, passage["label"], name, bounds[-1]+1, end)
            bounds.append(found)
        for slot, (a, b, passage) in enumerate(zip(bounds, bounds[1:] + [end], passages)):
            lines = [(i, rows[i]) for i in range(a, b) if rows[i].strip(" ¶　") and not rows[i].startswith("<pb:")]
            while lines and ("卷" in lines[-1][1] and "周易" in lines[-1][1]):
                lines.pop()
            source = "".join(s for _, s in lines)
            current = chars(passage["text"])
            witness = chars(source)
            # 音義、疏等篇章位置也會形成差異；完整保存差異，不自動校改。
            matcher = difflib.SequenceMatcher(None, current, witness, autojunk=False)
            changes = [[i, current[i:j], witness[k:l]] for op, i, j, k, l in matcher.get_opcodes() if op != "equal"]
            lemma_block = "".join(s for _, s in (lines[1:] if slot == 0 else lines))
            lemma = chars(re.split(r"音義|注|疏|彖曰|象曰", lemma_block, maxsplit=1)[0])
            records.append(dict(id=f"{number}-{slot}", label=passage["label"], primaryTextSha256=passage["sha256"],
                                source=f"https://github.com/kanripo/KR1a0007/blob/{rev}/{name}#L{a+1}-L{lines[-1][0]+1}",
                                folios=[pages[a], pages[lines[-1][0]]], witnessHeadingCandidate=lemma,
                                headingMatchesLiterally=bool(lemma and current.startswith((chars(lines[0][1]) if slot == 0 else "") + lemma)),
                                witnessHanSha256=hashlib.sha256(witness.encode()).hexdigest(),
                                differences=changes))
            rebuilt = current
            for i, old, new in reversed(changes):
                assert rebuilt[i:i+len(old)] == old
                rebuilt = rebuilt[:i] + new + rebuilt[i+len(old):]
            assert rebuilt == witness
assert [r["id"] for r in records] == [f"{h['kingWen']}-{i}" for h in corpus for i in range(len(h["passages"]))]
target.write_text(json.dumps(dict(source="Kanripo 文淵閣四庫全書本《周易註疏》", revision=rev,
    license="CC BY-SA 4.0 https://creativecommons.org/licenses/by-sa/4.0/", attribution="https://github.com/kanripo",
    method="按卦符及依序出現的爻題定位。文淵閣有音義等額外文字。差異為去標點後的文字操作（原段漢字位置、原字、新字），包括編排差異，不是定讞校記。爻辭候選依版面分隔；不核發影像通過狀態。",
    passages=records), ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf8")
print(len(records), "aligned passages;", sum(r["headingMatchesLiterally"] for r in records), "literal heading candidates")


