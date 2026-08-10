#!/usr/bin/env python3
"""
全庫輕量索引：對已抓到的全部 hOCR 頁面做「篇名初步擷取 + 集號位置擷取」，
不讀圖、不呼叫任何模型，純文字腳本。

用途：支撐首頁「全庫瀏覽」——大部分頁面只展示縮圖+初步篇名+外鏈原頁，
不提供描述/標籤/校正文本/語義檢索（那些只有精修的 180+ 幅才有）。

篇名擷取品質未經人工核實，僅供瀏覽與粗略關鍵詞比對，前端須明確標示此差異。
"""
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
RAW_DIR = ROOT / "data" / "raw"
OUT_PATH = ROOT / "web" / "public" / "data" / "corpus_index.json"

JI_CHARS = set("甲乙丙丁戊己庚辛壬癸子丑寅卯辰巳午未申酉戌亥金石絲竹匏土革木禮樂射御書數文行忠信元亨利貞")
CN_NUM = {"一":1,"二":2,"三":3,"四":4,"五":5,"六":6,"七":7,"八":8,"九":9,"十":10,
          "十一":11,"十二":12}


def extract_title_and_ji(text: str):
    pars = re.findall(r'<p class="ocr_par"[^>]*title="bbox (\d+) (\d+) (\d+) (\d+)">(.*?)</p>', text, re.S)
    page_bbox = re.search(r'class="ocr_page" title="[^"]*bbox (\d+) (\d+) (\d+) (\d+)"', text)
    pw, ph = (int(page_bbox.group(3)), int(page_bbox.group(4))) if page_bbox else (1500, 1500)

    items = []
    for x0, y0, x1, y1, content in pars:
        words = re.findall(r'>([^<]+)</span>', content)
        items.append((int(x0), int(y0), ''.join(words)))

    # 目錄頁判斷：出現「目錄」字樣
    body_all = ''.join(t for _, _, t in items)
    is_toc = "目錄" in body_all

    title_candidates = [t for _, _, t in items if 2 <= len(t) <= 6]
    title = min(title_candidates, key=len) if title_candidates else None

    # 集名單字：左下角孤立單字
    ji_char = None
    for x0, y0, ch in items:
        if len(ch) == 1 and ch in JI_CHARS and x0 < 0.06 * pw and 0.82 < (y0 / ph) < 0.95:
            ji_char = ch
            break

    return title, ji_char, is_toc, len(items)


def main():
    files = sorted(RAW_DIR.glob("*/*.hocr"))
    files = [f for f in files if not f.name.startswith("_")]
    print(f"處理 {len(files)} 頁...")

    entries = []
    for f in files:
        obj = f.parent.name
        page = int(f.stem)
        text = f.read_text(encoding="utf-8")
        title, ji_char, is_toc, n_items = extract_title_and_ji(text)
        entries.append({
            "id": f"{obj}_{page:04d}",
            "bsb_object": obj,
            "bsb_page": page,
            "iiif_image": f"https://api.digitale-sammlungen.de/iiif/image/v2/{obj}_{page:05d}",
            "title_guess": title,
            "ji_guess": ji_char,
            "is_toc_guess": is_toc,
        })

    OUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    OUT_PATH.write_text(json.dumps({
        "_note": "全庫輕量索引，篇名/集號為程式自動擷取、未經人工或AI核實，僅供瀏覽與粗略搜尋。"
                 "與『已精修畫幅』資料集（plates.json）是兩份獨立資料，不互相覆蓋。",
        "count": len(entries),
        "entries": entries,
    }, ensure_ascii=False, indent=0), encoding="utf-8")
    print(f"寫入 {OUT_PATH}，共 {len(entries)} 條")


if __name__ == "__main__":
    main()
