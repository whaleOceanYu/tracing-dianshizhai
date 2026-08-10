import { useMemo, useState } from "react";
import Link from "next/link";
import Head from "next/head";
import data from "../public/data/plates.json";

function cosine(a, b) {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += a[i] * b[i];
  return s;
}

function thumb(plate) {
  return `${plate.iiif_image}/full/500,/0/default.jpg`;
}

export default function Home() {
  const [mode, setMode] = useState("semantic"); // "semantic" | "keyword"
  const [activeQuery, setActiveQuery] = useState(data.preset_queries[0]);
  const [keyword, setKeyword] = useState("");

  const semanticResults = useMemo(() => {
    return data.plates
      .map((p) => ({ plate: p, score: cosine(p.embedding_text, activeQuery.embedding) }))
      .sort((a, b) => b.score - a.score);
  }, [activeQuery]);

  const keywordResults = useMemo(() => {
    const q = keyword.trim();
    if (!q) return [];
    return data.plates.filter((p) => {
      const hay = [p.title, p.description_modern, ...(p.tags_object || []), ...(p.tags_theme || [])].join(" ");
      return hay.includes(q);
    });
  }, [keyword]);

  return (
    <div className="page">
      <Head>
        <title>點石齋畫報 · 新知/科技類 語義檢索 demo</title>
      </Head>

      <div className="eyebrow">點石齋畫報 · 在建作品 · 新知/科技類實作集（{data.plates.length} 幅）</div>
      <h1 className="display" style={{ fontSize: 32, margin: "0 0 8px" }}>
        搜一下，看晚清人怎麼畫「新知」
      </h1>
      <p style={{ color: "var(--ink-soft)", maxWidth: "62ch" }}>
        輸入現代漢語詞彙也能命中原文寫「氣球」「輪船」「鐵甲艦」的畫幅——不需要知道晚清人的措辭。
        這是旗艦功能語義檢索的最小示範，語料只有 {data.plates.length} 幅，供 IDHFUS 2026 展演討論用。
      </p>

      <div className="chip-row" style={{ marginTop: 24 }}>
        <span
          className={`chip ${mode === "semantic" ? "active" : ""}`}
          onClick={() => setMode("semantic")}
        >
          語義檢索（預設查詢）
        </span>
        <span
          className={`chip ${mode === "keyword" ? "active" : ""}`}
          onClick={() => setMode("keyword")}
        >
          關鍵詞檢索
        </span>
      </div>

      {mode === "semantic" && (
        <>
          <div className="chip-row">
            {data.preset_queries.map((q) => (
              <span
                key={q.label}
                className={`chip ${activeQuery.label === q.label ? "active" : ""}`}
                onClick={() => setActiveQuery(q)}
              >
                {q.label}
              </span>
            ))}
          </div>
          <div className="result-grid">
            {semanticResults.map(({ plate, score }) => (
              <Link href={`/plate/${plate.id}`} key={plate.id} className="result-card" style={{ color: "inherit" }}>
                <img src={thumb(plate)} alt={plate.title} loading="lazy" />
                <div className="result-body">
                  <p className="result-title">{plate.title}</p>
                  <p className="result-reason">{plate.description_modern}</p>
                  <div className="score-pill">相似度 {score.toFixed(2)}</div>
                </div>
              </Link>
            ))}
          </div>
        </>
      )}

      {mode === "keyword" && (
        <>
          <input
            className="searchbox"
            style={{ marginTop: 16 }}
            placeholder="輸入篇名、標籤或描述中的字詞，例如「氣球」「醫院」「軍艦」"
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
          />
          <div className="result-grid">
            {keywordResults.map((plate) => (
              <Link href={`/plate/${plate.id}`} key={plate.id} className="result-card" style={{ color: "inherit" }}>
                <img src={thumb(plate)} alt={plate.title} loading="lazy" />
                <div className="result-body">
                  <p className="result-title">{plate.title}</p>
                  <p className="result-reason">{plate.description_modern}</p>
                </div>
              </Link>
            ))}
            {keyword && keywordResults.length === 0 && (
              <p style={{ color: "var(--ink-faint)" }}>沒有命中——這批語料只有 {data.plates.length} 幅，範圍還很小。</p>
            )}
          </div>
        </>
      )}

      <footer className="site">
        圖像由巴伐利亞州立圖書館（BSB）IIIF 即時調取，不托管、不轉存。
        文本校正狀態見各畫幅詳情頁標記。項目仍在打磨中，語料規模將持續擴大。
      </footer>
    </div>
  );
}
