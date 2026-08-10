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
  const overlap = hits / Math.max(qChars.length, 1);
  // 整串命中給予加權，但總分與餘弦相似度同樣鎖在 0–1 區間，避免兩種計分路徑的數值不可比。
  const score = hay.includes(q) ? 0.6 + 0.4 * overlap : 0.6 * overlap;
  return Math.min(1, score);
}

const MODE_INFO = {
  semantic: {
    label: "語義檢索",
    hint: "本功能以現代漢語概念檢索畫幅，系統比對之對象為模型生成的畫面描述，無須知悉原文所用歷史詞彙。可直接輸入查詢詞，或選用下方示範查詢。",
  },
  keyword: {
    label: "關鍵詞檢索",
    hint: "本功能比對篇名、畫面描述與標籤中的文字，僅當輸入字詞確實存在於上述欄位時方能命中。",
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
        <h1 className="project-name">
          点石尋踪
          <span className="project-name-en">Tracing Dianshizhai</span>
        </h1>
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
          <p className="facet-note">
            主題分類採陳平原《點石齋畫報選》十五類體系，現有語料覆蓋其中八類；
            畫師依已知畫師名錄比對，僅列出現有語料中出現者。
          </p>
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
        文本校正狀態與估算日期依據見各畫幅詳情頁標記。
        本站現收錄之語料為階段性成果，後續將依既定進度擴充規模。
      </footer>
    </div>
  );
}
