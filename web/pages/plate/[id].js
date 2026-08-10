import { useEffect, useRef, useState } from "react";
import Head from "next/head";
import Link from "next/link";
import Script from "next/script";
import data from "../../public/data/plates.json";

export async function getStaticPaths() {
  return {
    paths: data.plates.map((p) => ({ params: { id: p.id } })),
    fallback: false,
  };
}

export async function getStaticProps({ params }) {
  const plate = data.plates.find((p) => p.id === params.id);
  return { props: { plate } };
}

const STATUS_LABEL = {
  machine: "機器識別（未校正）",
  ai_corrected: "AI 對照原圖校正",
  human_verified: "人工複核",
};

const STATUS_EXPLANATION = {
  machine:
    "此段文字為 BSB 光學識別（OCR）原始輸出，尚未經人工或 AI 校正，可能包含識別誤差；人名、艦船名等專有名詞尤其容易出錯，引用前請對照原圖確認。",
  ai_corrected:
    "此段文字已由 AI 對照原始圖像逐句校正並加標點，但尚未經人工複核；個別把握不足之處另有標註。",
  human_verified: "此段文字已經人工核對原圖，可作為引用依據。",
};

export default function PlateDetail({ plate }) {
  const viewerRef = useRef(null);
  const [osdReady, setOsdReady] = useState(false);
  const [textTier, setTextTier] = useState(
    plate.text_status === "ai_corrected" ? "corrected" : "raw"
  );

  useEffect(() => {
    if (!osdReady || !viewerRef.current || !window.OpenSeadragon) return;
    const viewer = window.OpenSeadragon({
      element: viewerRef.current,
      tileSources: `${plate.iiif_image}/info.json`,
      prefixUrl: "https://cdnjs.cloudflare.com/ajax/libs/openseadragon/4.1.0/images/",
      showNavigator: true,
      minZoomImageRatio: 0.5,
    });
    return () => viewer.destroy();
  }, [osdReady, plate.iiif_image]);

  const displayedText =
    textTier === "corrected" && plate.text_corrected ? plate.text_corrected : plate.text_raw;

  return (
    <div className="page">
      <Head>
        <title>{plate.title} · 點石齋畫報</title>
      </Head>
      <Script
        src="https://cdnjs.cloudflare.com/ajax/libs/openseadragon/4.1.0/openseadragon.min.js"
        onLoad={() => setOsdReady(true)}
      />

      <Link href="/">← 回搜索</Link>

      <div className="eyebrow" style={{ marginTop: 20 }}>
        {plate.bsb_object} · 第 {plate.bsb_page} 頁 · 集「{plate.ji}」期「{plate.qi}」
      </div>
      <h1 className="display" style={{ fontSize: 30, margin: "0 0 4px" }}>
        {plate.title}
      </h1>
      {plate.title_ocr && plate.title_ocr !== plate.title && (
        <p style={{ color: "var(--ink-faint)", fontSize: 13 }}>hOCR 原值：{plate.title_ocr}</p>
      )}

      <div className="meta-grid">
        <div><span>畫師</span>{plate.artist || "未識別"}{plate.artist_confidence ? `（${plate.artist_confidence}）` : ""}</div>
        <div><span>集／期</span>{plate.ji || "?"} / {plate.qi || "?"}</div>
        <div><span>頁碼</span>{plate.leaf_no || "?"}</div>
      </div>

      <div className="date-box">
        <span className="date-box-label">估算刊出日</span>
        <span className="date-box-value">{plate.date_estimated || "?"}</span>
        {plate.date_estimation_note && <p className="date-box-note">{plate.date_estimation_note}</p>}
      </div>

      <div ref={viewerRef} className="viewer" style={{ marginTop: 20 }} />
      <p style={{ fontSize: 12.5, color: "var(--ink-faint)", marginTop: 6 }}>
        圖像由 BSB IIIF 即時調取（<a href={`${plate.iiif_image}/info.json`} target="_blank" rel="noreferrer">info.json</a>），本站不托管原圖。
      </p>

      <h2 style={{ fontSize: 20, marginTop: 36 }}>畫面描述（語義檢索依據）</h2>
      <p>{plate.description_modern}</p>
      <div className="tag-row">
        {(plate.tags_object || []).map((t) => (
          <span className="tag" key={t}>{t}</span>
        ))}
        {(plate.tags_theme || []).map((t) => (
          <span className="tag" key={t}>{t}</span>
        ))}
      </div>

      <h2 style={{ fontSize: 20, marginTop: 36 }}>釋文</h2>
      <span className={`badge ${plate.text_status}`}>{STATUS_LABEL[plate.text_status] || plate.text_status}</span>
      <p style={{ fontSize: 13, color: "var(--ink-faint)", marginTop: 8 }}>
        {STATUS_EXPLANATION[plate.text_status]}
        {plate.text_correction_note && <> {plate.text_correction_note}</>}
      </p>
      <div className="text-toggle" style={{ marginTop: 12 }}>
        <button
          className={textTier === "raw" ? "active" : ""}
          onClick={() => setTextTier("raw")}
        >
          機器識別原文
        </button>
        {plate.text_corrected && (
          <button
            className={textTier === "corrected" ? "active" : ""}
            onClick={() => setTextTier("corrected")}
          >
            AI 校正文本
          </button>
        )}
      </div>
      <div className="text-block">{displayedText}</div>

      {(plate.shenbao_links || []).length > 0 && (
        <>
          <h2 style={{ fontSize: 20, marginTop: 36 }}>申報對讀</h2>
          <p style={{ fontSize: 12, color: "var(--ink-faint)", background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 4, padding: "10px 14px", marginTop: 10 }}>
            <strong>來源說明：</strong>申報掃描頁取自 Internet Archive 公開合集
            「<a href="https://archive.org/details/shenbao-archive" target="_blank" rel="noreferrer">shenbao-archive</a>」，
            收錄《申報》1872–1949年歷史影像，屬公版內容之數位化重製。該合集上傳者身份與具體底本來源，
            平台頁面未見聲明，本站不對其完整性或底本出處作背書，僅將其作為可公開驗證的原始影像來源。
            本站不使用該合集自帶的OCR文字層（經測試對豎排繁體識別品質極差），
            所有引用文字均由本項目對照掃描影像自行轉錄。
          </p>
          {plate.shenbao_links.map((sb, i) => (
            <div key={i} className="text-block" style={{ marginTop: 12 }}>
              <div className="meta-grid" style={{ marginTop: 0, marginBottom: 14 }}>
                <div><span>申報日期</span>{sb.date}</div>
                <div><span>相隔天數</span>{sb.lag_days} 天</div>
                <div><span>來源</span><a href={sb.ia_url} target="_blank" rel="noreferrer">Internet Archive</a></div>
              </div>
              <p style={{ fontFamily: "var(--font-body, inherit)", fontSize: 15 }}>「{sb.text_transcribed}」</p>
              <p style={{ fontSize: 12.5, color: "var(--ink-faint)", marginTop: 10 }}>{sb.relation_note}</p>
              <p style={{ fontSize: 12.5, color: "var(--ink-faint)", marginTop: 6 }}>
                日期依據：{sb.date_basis}
              </p>
              <p style={{ fontSize: 12.5, marginTop: 10 }}>
                <a href={sb.leaf_url} target="_blank" rel="noreferrer">→ 查看申報原件掃描頁</a>
              </p>
            </div>
          ))}
        </>
      )}

      <footer className="site">
        永久 ID（臨時方案，未定案）：<code>{plate.id}</code>
      </footer>
    </div>
  );
}
