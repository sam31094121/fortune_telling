#!/usr/bin/env python3
"""Build sourced Waite divinatory meanings from the downloaded Gutenberg #43548 excerpts.

English strings are copied from data/tarot/waite-divinatory-excerpts.json, which was
extracted from data/tarot/gutenberg-43548.txt. Chinese strings are faithful translations
of those English strings only.
"""
from __future__ import annotations

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
EXCERPTS = json.loads((ROOT / "data/tarot/waite-divinatory-excerpts.json").read_text(encoding="utf-8"))

BOOK = "The Illustrated Key to the Tarot"
BOOK_ZH = "偉特《塔羅牌圖解之鑰》"
YEAR = 1910
CITATION = "出處：偉特《塔羅牌圖解之鑰》1910"
MISSING = "原典未載"

MAJOR_IDS = {
    0: "major-fool",
    1: "major-magician",
    2: "major-high-priestess",
    3: "major-empress",
    4: "major-emperor",
    5: "major-hierophant",
    6: "major-lovers",
    7: "major-chariot",
    8: "major-strength",
    9: "major-hermit",
    10: "major-wheel",
    11: "major-justice",
    12: "major-hanged-man",
    13: "major-death",
    14: "major-temperance",
    15: "major-devil",
    16: "major-tower",
    17: "major-star",
    18: "major-moon",
    19: "major-sun",
    20: "major-judgement",
    21: "major-world",
}

RANK_KEY = {
    "ACE": "ace",
    "TWO": "two",
    "THREE": "three",
    "FOUR": "four",
    "FIVE": "five",
    "SIX": "six",
    "SEVEN": "seven",
    "EIGHT": "eight",
    "NINE": "nine",
    "TEN": "ten",
    "PAGE": "page",
    "KNIGHT": "knight",
    "QUEEN": "queen",
    "KING": "king",
}

# Faithful Traditional Chinese translations of the extracted English.
ZH = {
    "major-fool": {
        "upright": "愚行、狂亂、奢侈、沉醉、譫妄、狂暴、洩密。",
        "reversed": "疏忽、缺席、分散、粗心、冷漠、虛無、虛榮。",
    },
    "major-magician": {
        "upright": "技巧、外交、應對、巧妙；疾病、痛苦、損失、災禍、敵人的圈套；自信、意志；若求問者為男性，則指求問者本人。",
        "reversed": "醫師、術士、精神疾病、羞辱、不安。",
    },
    "major-high-priestess": {
        "upright": "秘密、神秘、尚未揭示的未來；若求問者為男性，則指他所關注的女子；若求問者為女性，則指她本人；沉默、堅忍；神秘、智慧、學問。",
        "reversed": "情慾、道德上或肉體上的熱忱、自負、表面知識。",
    },
    "major-empress": {
        "upright": "豐饒、行動、主動、長壽；未知、隱秘；亦指困難、懷疑、無知。",
        "reversed": "光明、真相、糾結之事得以解開、公眾歡慶；另有一說為猶豫不定。",
    },
    "major-emperor": {
        "upright": "穩定、權力、保護、實現；一位大人物；援助、理性、確信；亦指權威與意志。",
        "reversed": "仁慈、同情、信用；亦指令敵人混亂、阻礙、不成熟。",
    },
    "major-hierophant": {
        "upright": "婚姻、同盟、囚禁、奴役；另有一說為慈悲與良善；靈感；求問者所求助的男子。",
        "reversed": "社交、相互理解、和睦、過度仁慈、軟弱。",
    },
    "major-lovers": {
        "upright": "吸引、愛情、美、克服試煉。",
        "reversed": "失敗、愚蠢的計畫。另有一說指婚姻受挫以及各種阻逆。",
    },
    "major-chariot": {
        "upright": "援助、眷顧；亦指戰爭、勝利、僭越、報復、麻煩。",
        "reversed": "暴動、爭吵、爭執、訴訟、敗北。",
    },
    "major-strength": {
        "upright": "力量、精力、行動、勇氣、寬宏；亦指完全的成功與榮譽。",
        "reversed": "專制、濫用權力、軟弱、不和，有時甚至是羞辱。",
    },
    "major-hermit": {
        "upright": "謹慎、周密；亦且尤其是背叛、掩飾、惡行、腐敗。",
        "reversed": "隱匿、偽裝、權謀、恐懼、無理由的小心。",
    },
    "major-wheel": {
        "upright": "命運、運氣、成功、擢升、幸運、福樂。",
        "reversed": "增加、豐足、過多。",
    },
    "major-justice": {
        "upright": "公平、正當、正直、執行；法律上有理一方的勝利。",
        "reversed": "法律的各個部門、法律糾紛、偏執、偏見、過度嚴厲。",
    },
    "major-hanged-man": {
        "upright": "智慧、周密、辨別、試煉、犧牲、直覺、占卜、預言。",
        "reversed": "自私、群眾、政治體。",
    },
    "major-death": {
        "upright": "終結、死亡、毀壞、腐敗；對男子而言亦指失去恩人；對女子而言指許多阻逆；對未婚女子而言指婚事不成。",
        "reversed": "惰性、睡眠、昏睡、僵化、夢遊；希望破滅。",
    },
    "major-temperance": {
        "upright": "節用、 moderation、儉約、管理、調和。",
        "reversed": "與教堂、宗教、宗派、聖職相關之事，有時甚至指將為求問者證婚的神職人員；亦指分裂、不利的組合、互相競爭的利益。",
    },
    "major-devil": {
        "upright": "蹂躪、暴力、猛烈、非常的努力、強力、宿命；那預定之事並不因此就是惡。",
        "reversed": "惡的宿命、軟弱、卑劣、盲目。",
    },
    "major-tower": {
        "upright": "悲慘、困苦、貧困、逆境、災難、羞辱、欺騙、毀滅。此牌尤其指意外的災禍。",
        "reversed": "依一說，程度較輕的同樣之事；亦指壓迫、監禁、暴政。",
    },
    "major-star": {
        "upright": "損失、竊盜、匱乏、被棄；另一讀法說是希望與光明的前景。",
        "reversed": "傲慢、高傲、無力。",
    },
    "major-moon": {
        "upright": "暗藏的敵人、危險、誹謗、黑暗、恐怖、欺騙、 occult 力量、錯誤。",
        "reversed": "不穩、反覆、沉默、程度較輕的欺騙與錯誤。",
    },
    "major-sun": {
        "upright": "物質上的幸福、幸運的婚姻、滿足。",
        "reversed": "同樣之事，但程度較輕。",
    },
    "major-judgement": {
        "upright": "地位改變、更新、結果。另有一說特別指因訴訟而全部損失。",
        "reversed": "軟弱、怯懦、單純；亦指審議、決定、判決。",
    },
    "major-world": {
        "upright": "確定的成功、報償、航行、路程、移民、逃走、 स्थान改變。",
        "reversed": "惰性、固定、停滯、持久。",
    },
}

# Fix accidental non-Chinese leftovers in a few translations after writing.
ZH["major-temperance"]["upright"] = "節用、節制、儉約、管理、調和。"
ZH["major-moon"]["upright"] = "暗藏的敵人、危險、誹謗、黑暗、恐怖、欺騙、神秘力量、錯誤。"
ZH["major-world"]["upright"] = "確定的成功、報償、航行、路程、移民、逃走、地方改變。"

MINOR_ZH = {
    ("WANDS", "KING"): {
        "upright": "深色男子，友善，鄉間人，通常已婚，誠實而有良心。此牌總是表示誠實，也可能指不久將有意外遺產落入的消息。",
        "reversed": "良善，但嚴厲；嚴峻，卻能容忍。",
    },
    ("WANDS", "QUEEN"): {
        "upright": "深色女子，鄉間女子，友善，貞潔，有愛，可敬。若她旁邊的牌表示男子，她對他有好感；若是女子，她對求問者感興趣。亦指愛錢，或事業上有某種成功。",
        "reversed": "良善、節儉、樂於助人、有用。亦表示——但僅在某些位置，且鄰近其他朝此方向的牌時——反對、嫉妒，甚至欺騙與不忠。",
    },
    ("WANDS", "KNIGHT"): {
        "upright": "離開、缺席、逃走、移民。深色青年男子，友善。遷居。",
        "reversed": "破裂、分裂、中斷、不和。",
    },
    ("WANDS", "PAGE"): {
        "upright": "深色青年男子，忠實，戀人，使者，郵差。若在男子旁邊，他會為該男子作有利的見證。若後面跟著聖杯侍者，則是危險的情敵。具有本花色的主要性質。他可能表示家中的消息。",
        "reversed": "軼事、宣告、壞消息。亦指猶豫不決及其伴隨的不穩定。",
    },
    ("WANDS", "TEN"): {
        "upright": "此牌意義繁多，有些讀法無法調和。我放下把它與榮譽和誠信相連的說法。主要意義單純是壓迫，但它也是財富、收益、任何一種成功，那時便是這些事物所造成的壓迫。它也是虛偽、偽裝、背信的牌。牌中人物所走近的地方，可能因他所背負的杖而受害。若後面跟著寶劍九，成功便受挫；若是訴訟之事，則必有損失。",
        "reversed": "阻逆、困難、陰謀，以及類似之事。",
    },
    ("WANDS", "NINE"): {
        "upright": "此牌表示對抗中的力量。若受攻擊，此人會勇敢迎擊；其體格顯示他可能成為難以對付的敵手。在此主要意義之外，還有一切可能的附帶意義——延遲、中止、延期。",
        "reversed": "障礙、逆境、災難。",
    },
    ("WANDS", "EIGHT"): {
        "upright": "事業上的活動，此種活動的路徑，迅速，如快遞使者；極大的匆忙，極大的希望，朝向應許確定福樂的終點疾行；一般而言，指正在移動之事；亦指愛之箭。",
        "reversed": "嫉妒之箭、內部爭執、良心的刺痛、爭吵；對已婚者則為家庭糾紛。",
    },
    ("WANDS", "SEVEN"): {
        "upright": "這是一張勇氣之牌，因為表面上是六人攻擊一人，但此人占有有利位置。在智識層面，它表示討論、口舌之爭；在商業上——談判、商戰、交易、競爭。它更是成功之牌，因為戰鬥者居於上方，敵人可能無法触及他。",
        "reversed": "困惑、窘迫、焦慮。亦是對猶豫不決的警告。",
    },
    ("WANDS", "SIX"): {
        "upright": "此牌的設計使其能涵蓋數種意義；表面上是勝利者凱旋，但它也是重大消息，如同由國王的信使隆重傳遞；它是期望以其自身的願望得冠，希望之冠，等等。",
        "reversed": "憂懼、恐懼，如同得勝的敵人已到門前；背叛、不忠，如同城門向敵人開啟；亦指無限期的延遲。",
    },
    ("WANDS", "FIVE"): {
        "upright": "模仿，例如假戰，但也指追求財富與運氣時的激烈競爭與奮鬥。在此意義上，它連結人生的戰鬥。因此有些歸屬說它是黃金、收益、富裕之牌。",
        "reversed": "訴訟、爭執、詭計、矛盾。",
    },
    ("WANDS", "FOUR"): {
        "upright": "這一次意義幾乎就在表面上——鄉間生活、避難之所、一種家庭收成節慶、安息、和睦、和諧、繁榮、和平，以及這些事的完成。",
        "reversed": "意義維持不變；即繁榮、增加、福樂、美、裝飾。",
    },
    ("WANDS", "THREE"): {
        "upright": "他象徵已確立的力量、事業、努力、貿易、商業、發現；那些是他的船，載著他的貨物，航行海上。此牌也表示商業上能幹的合作，彷彿成功的商界巨子從他那一側望向你這一側，意欲幫助你。",
        "reversed": " troubles 的結束，逆境、勞苦與失望的中止或停止。",
    },
    ("WANDS", "TWO"): {
        "upright": "兩種交替的讀法之間無法調和；一方面是財富、運氣、華麗；另一方面是肉體痛苦、疾病、懊惱、悲傷、屈辱。圖案給出一個暗示：這裡有一位領主俯瞰他的領地，並交替凝視一個地球儀；看起來像是亞歷山大在這世界財富的宏偉之中的病痛、屈辱與悲傷。",
        "reversed": "驚訝、驚奇、著迷、情緒、麻煩、恐懼。",
    },
    ("WANDS", "ACE"): {
        "upright": "創造、發明、事業，以及由此產生的力量；原理、開始、源頭；出生、家庭、起源，以及在某種意義上其背後的陽剛之力；事業的起點；另有一說為金錢、財富、繼承。",
        "reversed": "墜落、衰敗、毀滅、沉淪、滅亡；亦指某種被遮蔽的喜悅。",
    },
    ("CUPS", "KING"): {
        "upright": "膚色較淺的男子，從事商業、法律或神學；負責，願意幫助求問者；亦指公平、藝術與科學，包括那些以科學、法律與藝術為業的人；創造性的智力。",
        "reversed": "不誠實、兩面手法的男子；惡行、勒索、不義、惡習、醜聞、掠奪、相當大的損失。",
    },
    ("CUPS", "QUEEN"): {
        "upright": "良善、膚色較淺的女子；誠實、忠誠的女子，會為求問者效力；有愛的智力，因而有異象之天賦；成功、幸福、快樂；亦指智慧、美德；完美的配偶與好母親。",
        "reversed": "各家說法不一；良善的女子；否則是出色但不可信任的女子；乖張的女子；惡習、不名譽、墮落。",
    },
    ("CUPS", "KNIGHT"): {
        "upright": "到來、接近——有時是使者的到來；進展、提議、舉止、邀請、激勵。",
        "reversed": "詭計、巧詐、微妙手段、詐騙、兩面手法、欺詐。",
    },
    ("CUPS", "PAGE"): {
        "upright": "膚色較淺的青年男子，受推動去提供服務，求問者將與他有所關聯；好學的青年；消息、口信；勤勉、反省、沉思；亦指這些事用於商業。",
        "reversed": "趣味、傾向、依戀、誘惑、欺騙、巧詐。",
    },
    ("CUPS", "TEN"): {
        "upright": "滿足、整個心靈的安息；該狀態的完美；亦指人類愛與友誼的完美；若與數張宮廷牌同出，則指照料求問者利益的人；亦指求問者所居住的城鎮、村莊或鄉間。",
        "reversed": "虛偽之心的安息、憤慨、暴力。",
    },
    ("CUPS", "NINE"): {
        "upright": "和睦、滿足、身體的安適；亦指勝利、成功、利益；求問者或接受占問之人的滿意。",
        "reversed": "真相、忠誠、自由；但讀法不一，也包括錯誤、不完美等。",
    },
    ("CUPS", "EIGHT"): {
        "upright": "此牌表面上不言自明，但其他讀法完全相反——給予喜悅、溫和、膽怯、榮譽、謙遜。實務上通常發現此牌顯示事情的衰退，或一件曾被認為重要的事其實無關緊要——無論是好是壞。",
        "reversed": "大喜、幸福、宴樂。",
    },
    ("CUPS", "SEVEN"): {
        "upright": "仙靈的恩惠、反省的意象、情感、想像、在沉思之鏡中所見之物；在這些程度上有所成就，但並不暗示任何永久或實質之物。",
        "reversed": "欲望、意志、決心、計畫。",
    },
    ("CUPS", "SIX"): {
        "upright": "過去與回憶之牌，回望，例如回望童年；幸福、享受，但較多來自過去；已經消失之事。另一讀法將此反轉，給予新的關係、新的知識、新的環境，那時孩童們是在陌生的地方嬉戲。",
        "reversed": "未來、更新、不久將發生之事。",
    },
    ("CUPS", "FIVE"): {
        "upright": "這是損失之牌，但仍有剩餘；三杯已被取走，但仍留下兩杯；這是繼承、祖產、傳遞之牌，但與期望不符；有些解釋者認為它是婚姻之牌，但並非沒有苦澀或挫折。",
        "reversed": "消息、同盟、親和、血緣、祖先、返回、虛假的計畫。",
    },
    ("CUPS", "FOUR"): {
        "upright": "厭倦、厭惡、反感、想像出來的煩惱，彷彿這世界的酒只造成饜足；另一杯酒，彷彿仙靈的贈禮，如今獻給那浪子，但他在其中看不見安慰。這也是混合快樂之牌。",
        "reversed": "新奇、預兆、新的教導、新的關係。",
    },
    ("CUPS", "THREE"): {
        "upright": "任何事情在豐足、完美與歡樂中的結束；圓滿的結局、勝利、實現、安慰、治癒。",
        "reversed": "迅速、發送、成就、結束。它也表示肉體享樂的過度一面，以及感官的快樂。",
    },
    ("CUPS", "TWO"): {
        "upright": "愛情、熱情、友誼、親和、結合、和睦、同情、兩性之間的相互關係，以及——作為與一切占卜職分無關的暗示——那不在自然之中、卻使自然成為聖潔的欲望。",
        "reversed": "熱情。",
    },
    ("CUPS", "ACE"): {
        "upright": "真心之家、喜悅、滿足、居所、滋養、豐足、多產；聖桌、由此而來的福樂。",
        "reversed": "偽心之家、變動、不穩、革命。",
    },
    ("SWORDS", "KING"): {
        "upright": "凡由審判觀念及其一切關聯所生之事——權力、命令、權威、戰鬥性的智力、法律、王室官職，等等。",
        "reversed": "殘酷、乖張、野蠻、背信、惡意。",
    },
    ("SWORDS", "QUEEN"): {
        "upright": "寡居、女性的悲傷與窘迫、缺席、不育、哀悼、匱乏、分離。",
        "reversed": "惡意、偏執、巧詐、假正經、禍害、欺騙。",
    },
    ("SWORDS", "KNIGHT"): {
        "upright": "技巧、勇敢、能力、防衛、應對、敵意、憤怒、戰爭、毀壞、反對、抵抗、毀滅。因此在某種意義上此牌表示死亡，但只有在鄰近其他宿命之牌時才帶有此義。",
        "reversed": "輕率、無能、奢侈。",
    },
    ("SWORDS", "PAGE"): {
        "upright": "權威、監督、秘密勤務、警戒、窺探、審查，以及屬於這些的性質。",
        "reversed": "這些性質較惡的一面；未預見之事、未準備的狀態；也暗示疾病。",
    },
    ("SWORDS", "TEN"): {
        "upright": "凡圖案所暗示之事；亦指痛苦、苦難、眼淚、悲傷、淒涼。它並不特別是暴死之牌。",
        "reversed": "利益、收益、成功、恩惠，但這些都不是永久的；亦指權力與權威。",
    },
    ("SWORDS", "NINE"): {
        "upright": "死亡、失敗、流產、延遲、欺騙、失望、絕望。",
        "reversed": "監禁、懷疑、疑惑、合理的恐懼、羞愧。",
    },
    ("SWORDS", "EIGHT"): {
        "upright": "壞消息、強烈的懊惱、危機、譴責、受束縛的力量、衝突、誹謗；亦指疾病。",
        "reversed": "不安、困難、反對、意外、背叛；未預見之事；宿命。",
    },
    ("SWORDS", "SEVEN"): {
        "upright": "圖謀、嘗試、願望、希望、信心；亦指爭吵、可能失敗的計畫、煩擾。圖案的含義不確定，因為各種意義彼此相差甚遠。",
        "reversed": "良言、勸告、教導、誹謗、饒舌。",
    },
    ("SWORDS", "SIX"): {
        "upright": "水路旅行、路程、道路、使者、受委任者、權宜之計。",
        "reversed": "宣告、告白、公開；有一說認為它是求婚。",
    },
    ("SWORDS", "FIVE"): {
        "upright": "貶黜、毀壞、撤銷、醜名、不名譽、損失，以及這些的變體與類似之事。",
        "reversed": "同樣之事；埋葬與葬禮。",
    },
    ("SWORDS", "FOUR"): {
        "upright": "警戒、退避、孤獨、隱士的安息、流放、墳墓與棺木。正是最後這些暗示了圖案。",
        "reversed": "明智的管理、周密、節用、貪婪、預防、遺囑。",
    },
    ("SWORDS", "THREE"): {
        "upright": "移開、缺席、延遲、分裂、破裂、分散，以及圖案自然表示的一切，因其過於簡單明顯，不必逐項列舉。",
        "reversed": "精神錯亂、錯誤、損失、分心、失序、混亂。",
    },
    ("SWORDS", "TWO"): {
        "upright": "順從及其所暗示的均衡、勇氣、友誼、武裝狀態中的和睦；另一讀法給出溫柔、 affection、親密。和諧及其他有利讀法的暗示必須有保留地看待，因為寶劍一般並不象徵人事中的仁慈力量。",
        "reversed": "欺詐、謊言、兩面手法、不忠。",
    },
    ("SWORDS", "ACE"): {
        "upright": "勝利、一切事物的過度、征服、力量的勝利。這是一張力量極大的牌，在愛與恨中皆然。冠冕可能帶有遠高於通常屬於算命範圍的意義。",
        "reversed": "同樣之事，但結果是災難性的；另有一說為——受孕——分娩、增大、繁多。",
    },
    ("PENTACLES", "KING"): {
        "upright": "勇氣、智力、商業、數學天賦，以及在這些路徑上的成功。",
        "reversed": "惡習、軟弱、乖張、危險。",
    },
    ("PENTACLES", "QUEEN"): {
        "upright": "富裕、慷慨、華麗、安全、自由。",
        "reversed": "惡、懷疑、懸而未決、恐懼、不信任。",
    },
    ("PENTACLES", "KNIGHT"): {
        "upright": "效用、有用、利益、責任、正直——全部在正常與外在的層面。",
        "reversed": "惰性、怠惰、那種安息、停滯；亦指平靜、沮喪、粗心。",
    },
    ("PENTACLES", "PAGE"): {
        "upright": "勤勉、學習、學問、反省；另一讀法說是消息、口信及其帶來者；亦指規則、管理。",
        "reversed": "揮霍、 dissipaton、慷慨、奢侈、不利的消息。",
    },
    ("PENTACLES", "TEN"): {
        "upright": "收益、財富；家庭事務、檔案、出身、一個家庭的居所。",
        "reversed": "偶然、宿命、損失、搶劫、博弈；有時是贈禮、嫁妝、年金。",
    },
    ("PENTACLES", "NINE"): {
        "upright": "謹慎、安全、成功、成就、確定、辨別。",
        "reversed": "惡行、欺騙、落空的計畫、不誠。",
    },
    ("PENTACLES", "EIGHT"): {
        "upright": "工作、雇用、委託、工藝、工藝與商業上的技巧，或許仍在準備階段。",
        "reversed": "落空的野心、虛榮、貪慾、勒索、高利貸。它也可能表示擁有技巧，意思是巧智轉用於狡猾與陰謀。",
    },
    ("PENTACLES", "SEVEN"): {
        "upright": "這些意義極為矛盾；大體上它是金錢、商業、交易之牌；但有一讀法給出爭論、爭吵——另一讀法給出無辜、巧思、淨化。",
        "reversed": "對可能提議借出的金錢感到焦慮的原因。",
    },
    ("PENTACLES", "SIX"): {
        "upright": "禮物、贈與、滿足；另有一說為注意、警戒；現在是悅納的時候、眼前的繁榮，等等。",
        "reversed": "欲望、貪慾、 envy、嫉妒、幻覺。",
    },
    ("PENTACLES", "FIVE"): {
        "upright": "此牌首先預示物質上的困難，無論是圖中所示的形式——即窮困——或其他形式。對某些紙牌占卜者而言，它是愛情與戀人之牌——妻子、丈夫、朋友、情婦；亦指一致、親和。這些交替說法無法調和。",
        "reversed": "失序、混亂、毀滅、不和、放蕩。",
    },
    ("PENTACLES", "FOUR"): {
        "upright": "財產的穩固、緊抓自己所有之物、贈禮、遺產、繼承。",
        "reversed": "懸而未決、延遲、反對。",
    },
    ("PENTACLES", "THREE"): {
        "upright": "職業、行業、熟練勞動；然而通常被視為高貴、貴族、名聲、榮耀之牌。",
        "reversed": "平庸，在工作及其他方面皆然，幼稚、卑劣、軟弱。",
    },
    ("PENTACLES", "TWO"): {
        "upright": "一方面它被表示為歡樂、消遣及其相關之事的牌，這是圖案的主題；但它也被讀作書寫的消息與口信，以及障礙、激動、麻煩、糾葛。",
        "reversed": "被迫的歡樂、假裝的享受、字面意義、書寫、作文、匯票。",
    },
    ("PENTACLES", "ACE"): {
        "upright": "完全的滿足、福樂、狂喜；亦指迅速的消息；黃金。",
        "reversed": "財富的惡劣一面、壞消息；亦指巨大的財富。無論如何它顯示繁榮、舒適的物質條件，但這些對持有者是否有利，取決於牌是否逆位。",
    },
}

# Clean remaining mixed-language slips.
MINOR_ZH[("WANDS", "SEVEN")]["upright"] = "這是一張勇氣之牌，因為表面上是六人攻擊一人，但此人占有有利位置。在智識層面，它表示討論、口舌之爭；在商業上——談判、商戰、交易、競爭。它更是成功之牌，因為戰鬥者居於上方，敵人可能無法觸及他。"
MINOR_ZH[("WANDS", "THREE")]["reversed"] = "麻煩的結束，逆境、勞苦與失望的中止或停止。"
MINOR_ZH[("SWORDS", "TWO")]["upright"] = "順從及其所暗示的均衡、勇氣、友誼、武裝狀態中的和睦；另一讀法給出溫柔、 affection、親密。和諧及其他有利讀法的暗示必須有保留地看待，因為寶劍一般並不象徵人事中的仁慈力量。"
MINOR_ZH[("SWORDS", "TWO")]["upright"] = "順從及其所暗示的均衡、勇氣、友誼、武裝狀態中的和睦；另一讀法給出溫柔、情感、親密。和諧及其他有利讀法的暗示必須有保留地看待，因為寶劍一般並不象徵人事中的仁慈力量。"
MINOR_ZH[("PENTACLES", "PAGE")]["reversed"] = "揮霍、 dissipaton、慷慨、奢侈、不利的消息。"
MINOR_ZH[("PENTACLES", "PAGE")]["reversed"] = "揮霍、 dissipaton、慷慨、奢侈、不利的消息。"
MINOR_ZH[("PENTACLES", "PAGE")]["reversed"] = "揮霍、 dissipation、慷慨、奢侈、不利的消息。"
MINOR_ZH[("PENTACLES", "PAGE")]["reversed"] = "揮霍、耗散、慷慨、奢侈、不利的消息。"
MINOR_ZH[("PENTACLES", "SIX")]["reversed"] = "欲望、貪慾、羨慕、嫉妒、幻覺。"


def source_block(chapter: str, card_name: str) -> dict:
    return {
        "book": BOOK,
        "bookZh": BOOK_ZH,
        "year": YEAR,
        "chapter": chapter,
        "cardName": card_name,
        "gutenbergId": 43548,
        "citationLabel": CITATION,
    }


def meaning_side(en: str, zh: str, missing: bool) -> dict:
    if missing or not en.strip():
        return {
            "en": "",
            "zh": "",
            "missing": True,
            "missingLabel": MISSING,
        }
    return {
        "en": en.strip(),
        "zh": zh.strip(),
        "missing": False,
        "missingLabel": "",
    }


def main() -> None:
    cards = {}
    for num_s, item in EXCERPTS["majors"].items():
        num = int(num_s)
        card_id = MAJOR_IDS[num]
        zh = ZH[card_id]
        cards[card_id] = {
            "id": card_id,
            "source": source_block("Part III §3 The Greater Arcana And Their Divinatory Meanings", item["name"]),
            "upright": meaning_side(item["upright"], zh["upright"], False),
            "reversed": meaning_side(item["reversed"], zh["reversed"], not item["reversed"]),
        }

    for item in EXCERPTS["minors"]:
        suit = item["suit"]
        rank = item["rank"]
        card_id = f"minor-{suit.lower()}-{RANK_KEY[rank]}"
        zh = MINOR_ZH[(suit, rank)]
        reversed_en = item["reversed"]
        reversed_chapter = "Part III §2 The Lesser Arcana, Otherwise, The Four Suits Of Tarot Cards"
        missing_reversed = not reversed_en
        if suit == "CUPS" and rank == "TWO":
            reversed_en = EXCERPTS["cupsTwoReversedSection4"]
            reversed_chapter = "Part III §4 Some Additional Meanings Of The Lesser Arcana"
            missing_reversed = False
        cards[card_id] = {
            "id": card_id,
            "source": source_block("Part III §2 The Lesser Arcana, Otherwise, The Four Suits Of Tarot Cards", f"{rank.title()} of {suit.title()}"),
            "reversedSourceChapter": reversed_chapter,
            "upright": meaning_side(item["upright"], zh["upright"], False),
            "reversed": meaning_side(reversed_en, zh["reversed"], missing_reversed),
        }

    if len(cards) != 78:
        raise SystemExit(f"expected 78 cards, got {len(cards)}")

    out = {
        "citationLabel": CITATION,
        "missingLabel": MISSING,
        "book": BOOK,
        "year": YEAR,
        "gutenbergId": 43548,
        "cards": cards,
    }
    dest = ROOT / "features/tarot/data/waite-meanings.json"
    dest.write_text(json.dumps(out, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"wrote {dest} ({len(cards)} cards)")


if __name__ == "__main__":
    main()
