import Head from "next/head";
import Link from "next/link";
import data from "../public/data/plates.json";

// 取出所有已建立《申報》對讀的畫幅，攤平為 {plate, link} 供列表呈現。
// 只保留呈現所需欄位，避免整份含向量的 plates.json 進入本頁 bundle。
export function getStaticProps() {
  const pairs = data.plates.flatMap((plate) =>
    (plate.shenbao_links || []).map((link) => ({
      plate: {
        id: plate.id,
        title: plate.title,
        iiif_image: plate.iiif_image,
      },
      link,
    }))
  );
  return { props: { pairs } };
}

export default function Shenbao({ pairs }) {
  return (
    <div className="page">
      <Head>
        <title>《申報》對讀 · 点石尋踪</title>
      </Head>
      <div className="eyebrow">《申報》對讀</div>
      <h1 className="display" style={{ fontSize: 28, margin: "0 0 12px" }}>
        圖像與文字報導的互證
      </h1>
      <p style={{ color: "var(--ink-soft)", maxWidth: "62ch" }}>
        《點石齋畫報》隨《申報》發行，兩者常就同一事件先後報導。本欄將畫幅與同期《申報》報導並置，
        使畫面所繪情節得以與文字記載相互印證。現階段已完成 {pairs.length} 組對讀，
        用以確立方法與體例，尚未及於全部語料。
      </p>

      <h2 style={{ fontSize: 19, marginTop: 32 }}>對讀體例</h2>
      <p style={{ color: "var(--ink-soft)", maxWidth: "62ch" }}>
        本欄之建立受兩項限制，均為維護考證可靠性所必需：
      </p>
      <ol style={{ color: "var(--ink-soft)", maxWidth: "62ch", paddingLeft: "1.4em" }}>
        <li style={{ marginBottom: 8 }}>
          <strong>日期依據</strong>：畫幅之刊出日多由集序線性推算而得，標記為
          <code style={{ margin: "0 4px" }}>estimated</code>，精度不足以支撐考證。
          故對讀所用之日期，一律取畫面正文自載之事件日期，並經外部史籍核實換算，
          不使用本項目自行推算之刊出日。
        </li>
        <li style={{ marginBottom: 8 }}>
          <strong>文字範圍</strong>：《申報》1884–1898 年之報導文字屬公有領域，惟本站僅轉錄與該畫幅
          直接相關之段落，標註出處，並外鏈至 Internet Archive 對應條目；不轉錄全文，
          亦不托管、不轉存任何掃描圖像。原件其餘內容未經逐字核校。
        </li>
      </ol>

      <h2 style={{ fontSize: 19, marginTop: 32 }}>已建立之對讀</h2>

      {pairs.length === 0 && (
        <p style={{ color: "var(--ink-faint)" }}>尚無已建立之對讀。</p>
      )}

      {pairs.map(({ plate, link }, i) => (
        <div
          key={`${plate.id}-${i}`}
          style={{
            border: "1px solid var(--border)",
            background: "var(--surface)",
            borderRadius: 4,
            padding: "20px 22px",
            marginTop: 18,
          }}
        >
          <div style={{ display: "flex", gap: 18, flexWrap: "wrap" }}>
            <img
              src={`${plate.iiif_image}/full/240,/0/default.jpg`}
              alt={plate.title}
              loading="lazy"
              style={{ width: 160, height: "auto", border: "1px solid var(--border)" }}
            />
            <div style={{ flex: "1 1 300px", minWidth: 0 }}>
              <h3 style={{ fontSize: 18, margin: "0 0 4px" }}>
                <Link href={`/plate/${plate.id}`}>{plate.title}</Link>
              </h3>
              <p style={{ fontSize: 13, color: "var(--ink-faint)", margin: "0 0 12px" }}>
                《申報》{link.date}　見報相隔 {link.lag_days} 日
              </p>

              <div style={{ fontSize: 13, color: "var(--ink-faint)", marginBottom: 4 }}>
                《申報》轉錄文字
              </div>
              <blockquote
                style={{
                  margin: "0 0 14px",
                  padding: "10px 14px",
                  borderLeft: "3px solid var(--accent)",
                  background: "var(--bg)",
                  fontFamily: '"Noto Serif SC", "Songti SC", serif',
                }}
              >
                {link.text_transcribed}
              </blockquote>

              <div style={{ fontSize: 13, color: "var(--ink-faint)", marginBottom: 4 }}>
                對讀說明
              </div>
              <p style={{ fontSize: 14, color: "var(--ink-soft)", margin: "0 0 12px" }}>
                {link.relation_note}
              </p>

              <div style={{ fontSize: 13, color: "var(--ink-faint)", marginBottom: 4 }}>
                日期依據
              </div>
              <p style={{ fontSize: 14, color: "var(--ink-soft)", margin: "0 0 12px" }}>
                {link.date_basis}
              </p>

              <p style={{ fontSize: 13, margin: 0 }}>
                出處：{link.issue}
                {"　"}
                <a href={link.ia_url} target="_blank" rel="noopener noreferrer">
                  Internet Archive 原件 ↗
                </a>
              </p>
            </div>
          </div>
        </div>
      ))}

      <footer className="site" style={{ marginTop: 40 }}>
        《申報》文字由本項目自行轉錄，標註出處並外鏈原件；不托管、不轉存掃描圖像。
      </footer>
    </div>
  );
}
