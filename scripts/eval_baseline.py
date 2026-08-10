#!/usr/bin/env python3
"""
基線評測：在已抓取的 hOCR 樣本上計算三項指標（第四項不一致率另外人工/模型比對，見 reports/）。

1. 版心集名字符提取成功率——頁面左下邊緣孤立單字塊，匹配 44 字集名表。
2. 畫師署名白名單匹配命中率——孤立短字塊（<=4字）模糊匹配已知畫師名單。
3. 含明確日期字樣的頁面佔比（啟發式候選，非最終判定）——同頁「月」「日」鄰近共現。

輸出：data/samples/baseline_metrics.json + 終端摘要。
"""
import json
import random
import re
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
RAW_DIR = ROOT / "data" / "raw"
OUT_PATH = ROOT / "data" / "samples" / "baseline_metrics.json"

JI_CHARS = set("甲乙丙丁戊己庚辛壬癸子丑寅卯辰巳午未申酉戌亥元亨利貞金石絲竹匏土革木禮樂射御書數文行忠信")

# 代表名 -> 該畫師的其他署款形式（名、字、號、異體寫法）。
# 同一人以代表名歸一，避免名錄重複計算（見 docs/點石齋畫報畫師表.md 第三節）。
# 何元俊／何明甫、王釗／王劍 兩組著錄尚有爭議，此處從多數名錄視為同一人。
ARTIST_ALIASES = {
    # 吳友如另有別署單字「猷」，但單字比對在 hOCR 噪聲下誤命中率過高，不列入。
    "吳友如": ["吴友如", "友如", "嘉猷"],
    "金蟾香": ["金桂", "蟾香", "塘香", "金塘香"],
    "張志瀛": ["志瀛", "張志溔", "張志流"],
    "周慕橋": ["周權", "慕橋", "暮橋", "夢蕉"],
    "田子琳": ["子琳"],
    "何元俊": ["何明甫", "明甫", "元俊", "何元後"],
    "符節": ["符艮心", "艮心"],
    "顧月洲": ["月洲"],
    "馬子明": ["子明"],
    "賈醒卿": ["醒卿"],
    "李煥堯": ["李煥垚", "李焕尧", "煥堯"],
    "吳子美": ["子美"],
    "沈梅坡": ["沈梅波", "梅坡"],
    "王釗": ["王劍"],
    "管劬安": ["劬安"],
    "金耐青": ["耐青"],
    "戴子謙": ["子謙"],
    "葛龍芝": ["龍芝"],
    "金庸伯": ["庸伯"],
    "朱儒賢": ["儒賢"],
}

# 展平為匹配用清單；命中任一形式後由 ARTIST_CANONICAL 歸一到代表名。
ARTIST_WHITELIST = [name for canon, aliases in ARTIST_ALIASES.items() for name in [canon] + aliases]
ARTIST_CANONICAL = {name: canon for canon, aliases in ARTIST_ALIASES.items() for name in [canon] + aliases}

WORD_RE = re.compile(r'<span class="ocrx_word" title="bbox (\d+) (\d+) (\d+) (\d+)">([^<]+)</span>')
LINE_RE = re.compile(r'<span class="ocr_line"[^>]*>(.*?)</span>\s*(?=<span class="ocr_line"|</p>)', re.S)
PAGE_BBOX_RE = re.compile(r'class="ocr_page" title="[^"]*bbox (\d+) (\d+) (\d+) (\d+)"')


def edit_distance_le1(a: str, b: str) -> bool:
    """粗略判斷兩字串是否僅相差 0 或 1 個字符（含替換/增刪），用於容忍 OCR 噪聲。"""
    if a == b:
        return True
    if abs(len(a) - len(b)) > 1:
        return False
    # 簡化版 Levenshtein，字串很短（<=4字），暴力可接受
    la, lb = len(a), len(b)
    dp = [[0] * (lb + 1) for _ in range(la + 1)]
    for i in range(la + 1):
        dp[i][0] = i
    for j in range(lb + 1):
        dp[0][j] = j
    for i in range(1, la + 1):
        for j in range(1, lb + 1):
            cost = 0 if a[i - 1] == b[j - 1] else 1
            dp[i][j] = min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost)
    return dp[la][lb] <= 1


def load_pages(sample_size: int, seed: int = 42):
    all_files = sorted(RAW_DIR.glob("*/*.hocr"))
    all_files = [f for f in all_files if not f.name.startswith("_")]
    random.Random(seed).shuffle(all_files)
    return all_files[:sample_size]


def metric_ji_extraction(files):
    results = []
    for f in files:
        text = f.read_text(encoding="utf-8")
        m = PAGE_BBOX_RE.search(text)
        if not m:
            results.append({"file": str(f), "status": "no_page_bbox"})
            continue
        pw, ph = int(m.group(3)), int(m.group(4))
        candidates = []
        for x0, y0, x1, y1, ch in WORD_RE.findall(text):
            x0, y0, x1, y1 = int(x0), int(y0), int(x1), int(y1)
            # 頁寬有兩種規格（單頁 ~939px / 跨頁掃描 ~1500px），改用相對頁面尺寸的門檻，
            # 而非絕對像素——絕對閾值在窄頁上會漏掉集名字符（實測）。
            if len(ch) == 1 and ch in JI_CHARS and x0 < 0.06 * pw and 0.82 < (y0 / ph) < 0.95:
                candidates.append({"char": ch, "bbox": [x0, y0, x1, y1], "y_ratio": round(y0 / ph, 3)})
        status = "ok" if len(candidates) == 1 else ("multiple" if candidates else "none")
        results.append({"file": str(f), "status": status, "candidates": candidates})
    n = len(results)
    ok = sum(1 for r in results if r["status"] == "ok")
    multiple = sum(1 for r in results if r["status"] == "multiple")
    none_ = sum(1 for r in results if r["status"] == "none")
    return {
        "n_pages": n,
        "ok": ok,
        "multiple": multiple,
        "none": none_,
        "success_rate": round(ok / n, 4) if n else None,
        "detail": results,
    }


def metric_artist_match(files):
    results = []
    for f in files:
        text = f.read_text(encoding="utf-8")
        # 以 <p class="ocr_par"> 為單位，取其中所有 ocrx_word 文字串接，視為一個候選短塊
        pars = re.findall(r'<p class="ocr_par"[^>]*>(.*?)</p>', text, re.S)
        hits = []
        for par in pars:
            words = re.findall(r'<span class="ocrx_word"[^>]*>([^<]+)</span>', par)
            joined = "".join(words)
            if not (1 <= len(joined) <= 4):
                continue
            for name in ARTIST_WHITELIST:
                if name in joined or (len(joined) == len(name) and edit_distance_le1(joined, name)):
                    # matched 為實際命中的署款形式，artist 為歸一後的代表名
                    hits.append({
                        "block_text": joined,
                        "matched": name,
                        "artist": ARTIST_CANONICAL[name],
                    })
                    break
        results.append({"file": str(f), "hits": hits})
    n = len(results)
    matched = sum(1 for r in results if r["hits"])
    return {
        "n_pages": n,
        "matched_pages": matched,
        "match_rate": round(matched / n, 4) if n else None,
        "detail": [r for r in results if r["hits"]],
    }


def metric_stated_date_candidate(files):
    """啟發式候選：同頁文字中「月」與「日」在 <=6 字距離內共現，視為可能含明確日期。
    這是候選指標，不是最終判定——月/日也可能出現在無關語境（如「連日」「日來」等）。"""
    results = []
    date_pattern = re.compile(r'[正一二三四五六七八九十冬臘廿卅]{1,3}月[^ ,。、；]{0,4}?[初廿卅]?[一二三四五六七八九十]{0,2}日')
    for f in files:
        text = f.read_text(encoding="utf-8")
        words = re.findall(r'<span class="ocrx_word"[^>]*>([^<]+)</span>', text)
        joined = "".join(words)
        m = date_pattern.search(joined)
        results.append({
            "file": str(f),
            "candidate": bool(m),
            "matched_span": m.group(0) if m else None,
        })
    n = len(results)
    candidate_n = sum(1 for r in results if r["candidate"])
    return {
        "n_pages": n,
        "candidate_pages": candidate_n,
        "candidate_rate": round(candidate_n / n, 4) if n else None,
        "detail": [r for r in results if r["candidate"]],
    }


def main():
    files = load_pages(sample_size=9999)  # 用目前已抓到的全部頁面
    print(f"樣本頁數：{len(files)}")

    m1 = metric_ji_extraction(files)
    m2 = metric_artist_match(files)
    m3 = metric_stated_date_candidate(files)

    out = {
        "sample_size": len(files),
        "metric_1_ji_extraction": m1,
        "metric_2_artist_match": m2,
        "metric_3_stated_date_candidate": m3,
    }
    OUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    OUT_PATH.write_text(json.dumps(out, ensure_ascii=False, indent=2), encoding="utf-8")

    print(f"\n[指標1] 集名提取成功率: {m1['ok']}/{m1['n_pages']} = {m1['success_rate']}"
          f"（none={m1['none']}, multiple={m1['multiple']}）")
    print(f"[指標2] 畫師白名單匹配率: {m2['matched_pages']}/{m2['n_pages']} = {m2['match_rate']}")
    print(f"[指標3] 明確日期候選佔比: {m3['candidate_pages']}/{m3['n_pages']} = {m3['candidate_rate']}"
          f"（啟發式候選，非最終判定）")
    print(f"\n完整結果已寫入 {OUT_PATH}")


if __name__ == "__main__":
    main()
