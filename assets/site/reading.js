import { page as tadelsPage } from "../tadels-survey.js";
import { page as judicialPage } from "../judicial-yuan-survey.js";
import { page as ccuPage } from "../ccu-survey.js";
import { fmtDate } from "./event-dates.js";

export const surveys = {
  "judicial-yuan-survey": {
    page: judicialPage,
    description: "司法信任、法官審判觀感、法院使用經驗及法律觀念。",
    count: 12
  },
  "tadels-survey": {
    page: tadelsPage,
    description: "法院與法律專業評價、法律公平性及大法官表現。",
    count: 9
  },
  "ccu-survey": {
    page: ccuPage,
    description: "刑事審判公正性、治安與警政、犯罪防制及死刑議題。",
    count: 6
  }
};

export function pollsMarkup(embedded = false) {
  const titleTag = embedded ? "h2" : "h1";
  return `<div class="wrap page-head"><${titleTag} class="page-title">司法民調觀測站</${titleTag}>
      <div class="polls-intro">
        <p>司法是否受到人民信任，長期以來一直是臺灣社會關注的議題。媒體報導與公共討論經常引用各種民意調查，呈現民眾對法官、法院及司法制度的不同評價。然而，不同調查的提問方式、調查對象與時間範圍各有差異，單看某一年度的數字，未必能充分理解民意的長期變化。</p>
        <p>為了更完整地呈現臺灣民眾對司法的觀感，民間司法改革基金會整理不同機構公布的歷年調查結果，將相關數據與變化趨勢集中呈現，並保留原始資料來源，希望提供社會大眾一個更容易查詢、理解及檢視司法民意的參考平台。</p>
      </div></div>
    <section class="polls-reading"><div class="wrap"><h2 class="sec-title">如何閱讀這些民調？</h2>
      <div class="polls-copy"><p>民意調查反映的是特定時間內，受訪民眾對司法及相關制度的認知與評價，不能直接等同司法運作或改革成效的客觀表現。民意的變化可能受到重大社會事件、媒體報導、調查方法等因素影響，因此不能僅憑數字升降，判斷司法改革是否成功。</p>
      <p>儘管如此，長期累積的民調資料，仍有助於觀察社會對司法的態度及其變化，具有重要的公共討論與政策參考價值。閱讀時應留意各調查的題目、對象與方法差異，不宜直接比較不同機構的百分比。</p></div></div></section>
    <section class="polls-directory"><div class="wrap"><h2 class="sec-title">歷年調查一覽</h2>
      <div class="poll-directory-grid">
        ${Object.entries(surveys).map(([route, { description, count, page }]) => `<a class="poll-directory-card" href="#${route}" data-go="${route}">
          <h3>${page.title}</h3><span class="poll-directory-meta">${page.subtitle}</span>
          <p>${description}</p>${page.preview()}<span class="poll-directory-bottom"><span class="poll-directory-count">節錄 ${count} 組指標</span><span class="poll-directory-link">查看調查結果</span></span>
        </a>`).join("\n        ")}
      </div>
    </div></section>`;
}

export function aboutMarkup(config, deadline, embedded = false) {
  const titleTag = embedded ? "h2" : "h1";
  return `<div class="wrap page-head"><${titleTag} class="page-title">關於年度司法大事紀</${titleTag}></div>
    <section style="padding-top:24px"><div class="wrap">
        <div class="card"><h2>為什麼要回顧一年的司法大事？</h2>
          <p>司法離每個人的生活都很近，但新聞一則接一則，很容易看過就忘。每到年底，我們把這一年重要的司法事件整理成大事紀，邀請大家一起回頭看看：哪些事情影響了我們的權利，哪些改革還在路上。</p>
          <p>事件由民間司改會依當年度新聞整理。回顧之後，你也可以圈出心中最重要的幾件。大家的選擇會在 ${config.announce} 與司改會評選一起公布，看看彼此關心的地方。</p></div>
        <div class="card" style="margin-top:18px"><h2>參與方式與隱私</h2>
          <ol class="rules">
            <li>每人可圈選多件， ${config.minPicks} 件即可送出，最多可圈選 ${config.maxPicks} 件，送出後無法修改。</li>
            <li>不需登入，每人限投一次。圈選項目透過 Google 表單送出。網站使用瀏覽器儲存空間與 Cookie 記住本輪投票狀態。</li>${config.submit?.endpoint ? `
            <li>為防止程式大量灌票，送出時會經過 Cloudflare 人機驗證，Cloudflare 會處理 IP 位址等連線資訊。司改會不保存 IP 位址，只用於驗證與限制同一來源短時間內重複送出。</li>` : ""}
            <li>圈選到 ${fmtDate(deadline)}截止，結果在 ${config.announce} 公布。</li>
          </ol></div>
        <div class="card" style="margin-top:18px"><h2>注意事項</h2>
          <ol class="rules">
            <li>事件內容依公開的新聞報導、判決與官方資料整理，反映整理當時的資訊，不是法律意見。</li>
            <li>尚未判決確定的案件，被告依法推定無罪；列入大事紀不代表認定任何人有罪。</li>
            <li>事件圖片引用自各媒體報導，版權屬原媒體。</li>
            <li>內容如有錯誤，歡迎透過司改會官網與我們聯絡。</li>
          </ol></div>
    </div></section>`;
}

export function donateMarkup(embedded = false) {
  const titleTag = embedded ? "h2" : "h1";
  return `<div class="wrap page-head donate-head"><${titleTag} class="page-title">邀請您與我們一起建立更值得人民信賴的司法</${titleTag}></div>
    <section class="donate-content"><div class="wrap">
      <div class="card">
        <p><strong>穩定的定期定額捐款對我們是莫大的支持！</strong></p>
        <p>民間司改會沒有接受任何政府補助，一直以來無懼權勢、勇敢監督，並同時傾聽多元的聲音。</p>
        <p>我們深信改革的力量必須來自民間，請支持我們以堅定的精神及實際的行動，持續監督、推動司法改革。</p>
        <div class="donate-action"><a class="btn btn-primary" href="https://www.jrf.org.tw/donate" target="_blank" rel="noopener">支持司改會</a></div>
      </div>
      <div class="card">
        <p>民間司法改革基金會成立於 1995 年，是臺灣歷史最悠久的民間司法改革組織。從創立之初「反貪汙、反干涉、反草率」的三大主張出發，我們始終致力於結合民間力量，推動司法制度改革、監督司法運作、救援冤錯案件，建立公平、正義、值得人民信賴的司法。</p>
        <p>走過三十一年，隨著社會演進，司法改革的內涵也不斷拓展。我們在既有的改革基礎上，深化人權保障、推動性別平權、扎根法治教育、拓展在地連結，透過跨領域合作與多元對話，讓司法改革更貼近人民的生活與需求。</p>
        <p>我們始終相信，改革必須「由下而上」、「實質改變」、「擴大影響力」。從世代傳承到開創新的改革藍圖，我們期待凝聚更多民間力量，讓司法改革不只是法律人的事，而是每一個人都能參與的社會實踐。</p>
        <div class="donate-action"><a class="btn btn-primary" href="https://www.jrf.org.tw/keywords/92" target="_blank" rel="noopener">閱讀工作報告</a></div>
      </div>
    </div></section>`;
}
