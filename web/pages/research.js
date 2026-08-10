import Head from "next/head";

export default function Research() {
  return (
    <div className="page">
      <Head>
        <title>研究資料庫 · 點石齋畫報</title>
      </Head>
      <div className="eyebrow">研究資料庫</div>
      <h1 className="display" style={{ fontSize: 28, margin: "0 0 12px" }}>建置中</h1>
      <p style={{ color: "var(--ink-soft)", maxWidth: "60ch" }}>
        這個分頁將收錄與《點石齋畫報》相關的前人研究文獻，可依作者、年份、語言、主題篩選，
        並在有對應討論時連結到具體畫幅。文獻條目正在整理與核實中，尚未上線。
      </p>
    </div>
  );
}
