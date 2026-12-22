import { fmtD } from "./event-dates.js";
import { esc, safeUrl, STAMP } from "./ui.js";

export function createEventMarkup(devPreview, mediaColors, { tagsOf, tagClass }) {
  const tagsHTML = (e, interactive = false, activeTag) => tagsOf(e).map(t => {
    if (interactive === "detail") return `<button type="button" class="tag tag-filter ${tagClass(t)}" data-detail-tag="${esc(t)}" data-detail-code="${esc(e.code)}" aria-pressed="${activeTag === t}" aria-label="依主題「${esc(t)}」瀏覽新聞球">${esc(t)}</button>`;
    return interactive
      ? `<button type="button" class="tag tag-filter ${tagClass(t)}" data-f="${esc(t)}" aria-pressed="${activeTag === t}" aria-label="${activeTag === t ? "取消篩選" : "篩選"}：${esc(t)}">${esc(t)}</button>`
      : `<span class="tag ${tagClass(t)}">${esc(t)}</span>`;
  }).join("");

  /* 段落：依換行分段，每段首行縮排兩字 */
  const paras = t => String(t || "").split(/\n+/).filter(s => s.trim()).map(s => `<p>${esc(s.trim())}</p>`).join("");
  const fullHTML = (event, heading = "h4") => event.full.split(/\n+/).filter(s => s.trim()).map(line => {
    const text = line.trim();
    return event.fullHeadings?.includes(text)
      ? `<${heading} class="event-subheading">${esc(text)}</${heading}>`
      : `<p>${esc(text)}</p>`;
  }).join(heading === "h3" ? "\n" : "");
  /* 圖片比例：未設定時沿用 3:2；比例名稱採白名單，避免直接把資料當 CSS 注入。 */
  const IMAGE_RATIOS = { "original": "ratio-original", "3:2": "ratio-3-2", "2:3": "ratio-2-3", "4:5": "ratio-4-5", "5:4": "ratio-5-4", "9:16": "ratio-9-16" };
  const imageRatio = e => Object.prototype.hasOwnProperty.call(IMAGE_RATIOS, e.imageRatio) ? e.imageRatio : "3:2";
  const imageRatioClass = e => IMAGE_RATIOS[imageRatio(e)];
  /* 圖片：沒有圖時顯示預留框 */
  // 提供原圖尺寸，讓圖片載入前就能排好彈窗，避免圖源標籤閃現及版面跳動。
  const picHTML = (e, detail = false) => e.image ? `<img class="pic ${imageRatioClass(e)}" src="${esc(e.image)}" alt=""${detail && e.imageWidth > 0 && e.imageHeight > 0 ? ` width="${e.imageWidth}" height="${e.imageHeight}" style="width:${e.imageWidth}px;aspect-ratio:auto ${e.imageWidth}/${e.imageHeight}"` : ""} loading="${detail ? "eager" : "lazy"}">`
    : devPreview ? `<span class="pic-ph ${imageRatioClass(e)}"><span><b>🖼</b>圖片預留<br>建議 ${imageRatio(e)}</span></span>` : `<span class="pic-ph pic-empty ${imageRatioClass(e)}">${STAMP()}</span>`;
  /* 正式版沒有圖片時，不顯示圖片區塊 */
  const hasPic = e => !!e.image || devPreview;
  const imgBtn = (e, repeat = false) => hasPic(e) ? `<div class="ev-image"><button class="ev-img-btn" data-open="${e.code}" aria-label="看完整回顧：${esc(e.title)}">${picHTML(repeat ? { ...e, imageRatio: "3:2" } : e)}</button>${repeat ? "" : picCredit(e)}</div>` : "";
  const picCredit = e => {
    if (!e.image || !e.imageSource || !e.imageSource.some(Boolean)) return "";
    const [name, url] = e.imageSource;
    const label = esc(name || url);
    return `<p class="pic-source">${url ? `<a class="source-tag" href="${esc(safeUrl(url))}" target="_blank" rel="noopener">圖片來源：${label}</a>` : `<span class="source-tag">圖片來源：${label}</span>`}</p>`;
  };
  const mediaStyle = m => { const c = mediaColors[m] || ["#ECEEF2", "#4A5168"]; return `background:${c[0]};color:${c[1]}`; };
  const newsCard = n => `
          <li class="${n.key ? "key" : ""}"><${n.url ? `a href="${esc(safeUrl(n.url))}" target="_blank" rel="noopener"` : `div class="nolink"`}>
            <span class="h">${esc(n.title)}</span><span class="media" style="${mediaStyle(n.media)}">${esc(n.media)}</span>
          </${n.url ? "a" : "div"}></li>`;
  const timelineHTML = event => {
    const days = new Map();
    for (const news of event.news) {
      if (!days.has(news.date)) days.set(news.date, []);
      days.get(news.date).push(news);
    }
    return `<ol class="tl">${[...days.keys()].sort().map(date => {
      const items = days.get(date);
      return `
        <li class="tl-day${items.some(n => n.key) ? " key-day" : ""}">
          <time class="when" datetime="${esc(date.replaceAll("/", "-"))}">${fmtD(date)}</time>
          <ul class="tl-cards">${items.map(newsCard).join("")}</ul>
        </li>`;
    }).join("")}</ol>`;
  };
  return { tagsHTML, timelineHTML, fullHTML, paras, picHTML, hasPic, imgBtn, picCredit, mediaStyle };
}
