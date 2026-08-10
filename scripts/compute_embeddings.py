#!/usr/bin/env python3
"""
本地計算文本向量（不占用 Claude 用量）。

給每個畫幅的 description_modern 算一個向量，另外給一組預設查詢按鈕
（今晚demo用，见4.1「首頁即搜索框+預設查詢按鈕」方案）也算向量並存好。
前端不需要即時嵌入任意輸入文字——只在這組預設按鈕與畫幅向量之間做餘弦相似度，
在瀏覽器端用幾行 JS 算，不需要後端、不需要即時呼叫任何模型。

自由文字關鍵詞搜索另外用字串比對處理（見 frontend），不經過向量。
"""
import json
from pathlib import Path

from sentence_transformers import SentenceTransformer

ROOT = Path(__file__).resolve().parent.parent
PLATES_PATH = ROOT / "data" / "processed" / "plates.json"
OUT_PATH = ROOT / "web" / "public" / "data" / "plates.json"

PRESET_QUERIES = ["熱氣球", "西醫手術", "海戰軍艦", "水雷爆炸", "埃及考古", "西方科技"]

def main():
    data = json.loads(PLATES_PATH.read_text(encoding="utf-8"))
    plates = data["plates"]

    model = SentenceTransformer("paraphrase-multilingual-MiniLM-L12-v2")

    desc_texts = [p["description_modern"] for p in plates]
    desc_embs = model.encode(desc_texts, normalize_embeddings=True)

    for p, emb in zip(plates, desc_embs):
        p["embedding_text"] = [round(float(x), 5) for x in emb]

    query_embs = model.encode(PRESET_QUERIES, normalize_embeddings=True)
    preset_queries = [
        {"label": q, "embedding": [round(float(x), 5) for x in emb]}
        for q, emb in zip(PRESET_QUERIES, query_embs)
    ]

    out = {
        "_note": "embedding_text 已 L2 normalize，前端用點積即為餘弦相似度。模型：paraphrase-multilingual-MiniLM-L12-v2（本地算，不占用 Claude 用量）。",
        "preset_queries": preset_queries,
        "plates": plates,
    }
    OUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    OUT_PATH.write_text(json.dumps(out, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"寫入 {OUT_PATH}，{len(plates)} 幅畫，{len(PRESET_QUERIES)} 個預設查詢")

if __name__ == "__main__":
    main()
