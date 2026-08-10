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
        <div><span>葉碼</span>{plate.leaf_no || "?"}</div>
        <div><span>日期精度</span>{plate.date_precision === "stated" ? "實載" : "推算（estimated）"}</div>
      </div>

      <div ref={viewerRef} className="viewer" />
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
      {plate.text_correction_note && (
        <p style={{ fontSize: 13, color: "var(--ink-faint)", marginTop: 8 }}>{plate.text_correction_note}</p>
      )}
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
      <p style={{ fontSize: 12.5, color: "var(--ink-faint)", marginTop: 8 }}>
        逐字座標見 <a href={plate.ocr_url} target="_blank" rel="noreferrer">hOCR 原始輸出</a>（本站未內建逐字高亮，暫以外鏈提供對照）。
      </p>

      <footer className="site">
        永久 ID（臨時方案，未定案）：<code>{plate.id}</code>
      </footer>
    </div>
  );
}
