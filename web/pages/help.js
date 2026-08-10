import Head from "next/head";

export default function Help() {
  return (
    <div className="page">
      <Head>
        <title>使用說明 · 點石齋畫報</title>
      </Head>
      <div className="eyebrow">使用說明</div>
      <h1 className="display" style={{ fontSize: 28, margin: "0 0 20px" }}>網站功能與現況</h1>

      <h2 style={{ fontSize: 19 }}>語義檢索</h2>
      <p>
        用現代漢語詞彙尋找相關畫幅，比對的是模型讀圖後寫下的畫面描述，不要求你知道原文措辭。
        搜尋結果會顯示相似度分數與命中理由。
      </p>

      <h2 style={{ fontSize: 19, marginTop: 28 }}>關鍵詞檢索</h2>
      <p>
        比對篇名與畫面描述、標籤裡的文字，你輸入的字詞必須真的出現在這些欄位裡才會命中。
        可另外勾選異體字與簡繁自動擴展，讓「門」與「门」這類寫法都能搜到。
      </p>

      <h2 style={{ fontSize: 19, marginTop: 28 }}>主題與畫師篩選</h2>
      <p>
        主題分類依陳平原《點石齋畫報選》分類方式。畫師來自已知畫師名錄比對，部分為推測，
        信心程度標於各畫幅詳情頁。
      </p>

      <h2 style={{ fontSize: 19, marginTop: 28 }}>單幅詳情頁</h2>
      <p>
        圖像由巴伐利亞州立圖書館 IIIF 即時調取，可無級縮放，本站不下載也不儲存原圖。
        釋文分為機器識別、AI 校正兩層，並標明各層的可信程度；估算刊出日按集號推算而得，
        會與推算方式的說明並列顯示。部分畫幅另附《申報》對讀，目前僅有少量配對，
        用來示範這個功能可以怎麼做，並非全庫覆蓋。
      </p>

      <h2 style={{ fontSize: 19, marginTop: 28 }}>版權與資料來源</h2>
      <p>
        圖像來源、申報引用、識別文字狀態等說明分別列在相關區塊旁，不集中列於此頁。
      </p>

      <h2 style={{ fontSize: 19, marginTop: 28 }}>目前還沒有的功能</h2>
      <p>
        逐字高亮、圖像相似度檢索、引用格式一鍵生成、人物與時間篩選、研究資料庫的完整內容，
        這些都還在規劃或製作中，尚未上線。
      </p>
    </div>
  );
}
