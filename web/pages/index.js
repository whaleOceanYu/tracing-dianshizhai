import { useMemo, useState } from "react";
import Link from "next/link";
import Head from "next/head";
import * as OpenCC from "opencc-js";
import data from "../public/data/plates.json";

const s2tConverter = OpenCC.Converter({ from: "cn", to: "tw" });
const t2sConverter = OpenCC.Converter({ from: "tw", to: "cn" });

function cosine(a, b) {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += a[i] * b[i];
  return s;
}

function thumb(plate) {
  return `${plate.iiif_image}/full/500,/0/default.jpg`;
}

function uniqueSorted(values) {
  return Array.from(new Set(values.filter(Boolean))).sort((a, b) => a.localeCompare(b, "zh-Hant"));
}

// 開放式語義查詢：不依賴瀏覽器端神經網路模型（避免引入高風險依賴），
// 改用字元重疊比對用戶輸入與畫面描述、標籤，仍是比對現代漢語描述而非原文措辭。
function freeTextScore(query, plate) {
  const q = query.trim();
  if (!q) return 0;
  const hay = [plate.description_modern, ...(plate.tags_object || []), ...(plate.tags_theme || [])].join(" ");
  const qChars = Array.from(new Set(Array.from(q)));
  let hits = 0;
  for (const ch of qChars) {
    if (ch === " ") continue;
    if (hay.includes(ch)) hits += 1;
  }
  let bonus = 0;
  if (hay.includes(q)) bonus = 2;
  return hits / Math.max(qChars.length, 1) + bonus;
}

const MODE_INFO = {
  semantic: {
    label: "語義檢索",
    hint: "用現代漢語概念找圖，比對的是模型讀圖後寫下的畫面描述，不要求你知道原文措辭。可以直接輸入文字，也可以點下方的示範查詢。",
  },
  keyword: {
    label: "關鍵詞檢索",
    hint: "比對篇名與畫面描述、標籤裡的文字，輸入的字詞必須真的出現在這些欄位裡才會命中。",
  },
};

export default function Home() {
  const [mode, setMode] = useState("semantic");
  const [activeQuery, setActiveQuery] = useState(null);
  const [semanticText, setSemanticText] = useState("");
  const [submittedSemanticText, setSubmittedSemanticText] = useState("");
  const [keyword, setKeyword] = useState("");
  const [submittedKeyword, setSubmittedKeyword] = useState("");
  const [useVariant, setUseVariant] = useState(true);
  const [categoryFilter, setCategoryFilter] = useState(null);
  const [artistFilter, setArtistFilter] = useState(null);

  const categories = useMemo(() => uniqueSorted(data.plates.map((p) => p.category)), []);
  const artists = useMemo(
    () => uniqueSorted(data.plates.map((p) => p.artist)).filter((a) => a !== "未識別"),
    []
  );

  const passesFilters = (plate) => {
    if (categoryFilter && plate.category !== categoryFilter) return false;
    if (artistFilter && plate.artist !== artistFilter) return false;
    return true;
  };

  const semanticResults = useMemo(() => {
    const pool = data.plates.filter(passesFilters);
    if (activeQuery) {
      return pool
        .map((p) => ({ plate: p, score: cosine(p.embedding_text, activeQuery.embedding) }))
        .sort((a, b) => b.score - a.score);
    }
    if (submittedSemanticText) {
      return pool
        .map((p) => ({ plate: p, score: freeTextScore(submittedSemanticText, p) }))
        .filter((r) => r.score > 0)
        .sort((a, b) => b.score - a.score);
    }
    return pool.map((p) => ({ plate: p, score: null }));
  }, [activeQuery, submittedSemanticText, categoryFilter, artistFilter]);

  const keywordVariants = (q) => {
    if (!useVariant) return [q];
    const set = new Set([q]);
    try {
      set.add(s2tConverter(q));
      set.add(t2sConverter(q));
    } catch (e) {
      /* ignore */
    }
    return Array.from(set);
  };

  const keywordResults = useMemo(() => {
    const q = submittedKeyword.trim();
    let pool = data.plates.filter(passesFilters);
    if (!q) return pool.map((p) => ({ plate: p, score: null }));
    const variants = keywordVariants(q);
    return pool
      .filter((p) => {
        const hay = [p.title, p.title_ocr, p.description_modern, ...(p.tags_object || []), ...(p.tags_theme || [])].join(" ");
        return variants.some((v) => hay.includes(v));
      })
      .map((p) => ({ plate: p, score: null }));
  }, [submittedKeyword, useVariant, categoryFilter, artistFilter]);

  const activeResults = mode === "semantic" ? semanticResults : keywordResults;

  const runSemanticSearch = () => {
    setActiveQuery(null);
    setSubmittedSemanticText(semanticText);
  };
  const runKeywordSearch = () => setSubmittedKeyword(keyword);

  return (
    <div className="page">
      <Head>
        <title>点石尋踪 · 《點石齋畫報》數位人文研究平台</title>
      </Head>

      <div className="masthead">
        <div className="project-name">点石尋踪 Tracing Dianshizhai</div>
        <img src="/images/title-wordmark.png" alt="點石齋畫報" className="wordmark-img" />
        <div className="masthead-sub">BSB 藏本 IIIF 全文影像</div>
        <div className="corpus-stat">
          現收錄 <strong>{data.plates.length}</strong> 幅
        </div>

        <div className="search-shell">
          <div className="search-row">
            <select
              className="search-mode"
              value={mode}
              onChange={(e) => setMode(e.target.value)}
            >
              <option value="semantic">語義檢索</option>
              <option value="keyword">關鍵詞檢索</option>
            </select>
            {mode === "keyword" ? (
              <input
                className="search-input"
                placeholder="輸入篇名或畫面描述、標籤中的字詞，例如「氣球」「醫院」「軍艦」"
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && runKeywordSearch()}
              />
            ) : (
              <input
                className="search-input"
                placeholder="輸入一個概念，例如「熱氣球」「西醫手術」，或點下方示範查詢"
                value={semanticText}
                onChange={(e) => {
                  setSemanticText(e.target.value);
                  if (activeQuery) setActiveQuery(null);
                }}
                onKeyDown={(e) => e.key === "Enter" && runSemanticSearch()}
              />
            )}
            <button
              className="search-go"
              onClick={mode === "keyword" ? runKeywordSearch : runSemanticSearch}
            >
              檢索
            </button>
          </div>

          <p className="mode-hint">{MODE_INFO[mode].hint}</p>

          {mode === "semantic" && (
            <div className="preset-row">
              {data.preset_queries.map((q) => (
                <span
                  key={q.label}
                  className={`preset-btn ${activeQuery && activeQuery.label === q.label ? "active" : ""}`}
                  onClick={() => {
                    setSemanticText("");
                    setSubmittedSemanticText("");
                    setActiveQuery(activeQuery && activeQuery.label === q.label ? null : q);
                  }}
                >
                  {q.label}
                </span>
              ))}
            </div>
          )}

          {mode === "keyword" && (
            <div className="opencc-toggle">
              <input
                type="checkbox"
                id="variant"
                checked={useVariant}
                onChange={(e) => setUseVariant(e.target.checked)}
              />
              <label htmlFor="variant">異體字／簡繁自動擴展檢索（OpenCC）</label>
            </div>
          )}

          <div className="facet-bar">
            <div className="facet-group">
              <span className="facet-label">主題</span>
              <span className={`facet-chip ${!categoryFilter ? "active" : ""}`} onClick={() => setCategoryFilter(null)}>全部</span>
              {categories.map((c) => (
                <span key={c} className={`facet-chip ${categoryFilter === c ? "active" : ""}`} onClick={() => setCategoryFilter(categoryFilter === c ? null : c)}>
                  {c}
                </span>
              ))}
            </div>
            <div className="facet-group">
              <span className="facet-label">畫師</span>
              <span className={`facet-chip ${!artistFilter ? "active" : ""}`} onClick={() => setArtistFilter(null)}>全部</span>
              {artists.map((a) => (
                <span key={a} className={`facet-chip ${artistFilter === a ? "active" : ""}`} onClick={() => setArtistFilter(artistFilter === a ? null : a)}>
                  {a}
                </span>
              ))}
            </div>
          </div>
          <p className="facet-note">主題分類依陳平原《點石齋畫報選》分類方式。</p>
        </div>
      </div>

      <p className="result-count">
        {mode === "semantic"
          ? activeQuery
            ? `語義檢索「${activeQuery.label}」，按相似度排序`
            : submittedSemanticText
            ? `語義檢索「${submittedSemanticText}」，共 ${activeResults.length} 條`
            : `全部 ${activeResults.length} 幅`
          : submittedKeyword
          ? `關鍵詞「${submittedKeyword}」，共 ${activeResults.length} 條`
          : `全部 ${activeResults.length} 幅`}
      </p>

      <div className="result-grid">
        {activeResults.map(({ plate, score }) => (
          <Link href={`/plate/${plate.id}`} key={plate.id} className="result-card" style={{ color: "inherit" }}>
            <img src={thumb(plate)} alt={plate.title} loading="lazy" />
            <div className="result-body">
              <p className="result-title">{plate.title}</p>
              <p className="result-reason">{plate.description_modern}</p>
              {score !== null && <div className="score-pill">相似度 {score.toFixed(2)}</div>}
            </div>
          </Link>
        ))}
        {activeResults.length === 0 && (
          <p style={{ color: "var(--ink-faint)", textAlign: "center", gridColumn: "1 / -1" }}>
            沒有命中，這批語料只有 {data.plates.length} 幅，範圍還很小。
          </p>
        )}
      </div>

      <footer className="site">
        圖像由巴伐利亞州立圖書館（BSB）IIIF 即時調取，不托管、不轉存。
        文本校正狀態與估算日期依據見各畫幅詳情頁標記。項目仍在打磨中，語料規模將持續擴大。
      </footer>
    </div>
  );
}
