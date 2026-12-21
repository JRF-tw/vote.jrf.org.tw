import { $, esc, STAMP, toast } from "./ui.js";
import { dateOf } from "./event-dates.js";
import { createResultCard } from "./result-card.js";

export function createResults(config, yearData, { byCode, eventNumbers, personaOf, tagsText }, selection, onInlineRender) {
  const YEAR = config.year;
  const published = yearData.status === "closed" && !!yearData.final;
  const { getCardUrl, downloadCard } = createResultCard(config, byCode, selection);
  function scrollToResult() {
    const heading = $("#exhibit-result .page-title");
    heading?.focus({ preventScroll: true });
    heading?.scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
  }

  function resultsAnnouncement(allowReview = false) {
    return `<div class="announce"><div class="big" aria-hidden="true">⏳</div>
      <h3>年度票選結果將在 ${config.announce} 公布</h3>
      <p>屆時會並列「大家心中的年度大事」與「司改會評選」，看看我們關心的地方有哪些相同、哪些不同。</p>
      ${allowReview ? '<a class="btn btn-primary" href="#exhibition" data-exhibit-jump>先去回顧今年大事</a>' : ""}</div>`;
  }

  function annualResultsMarkup() {
    if (published) {
      return `<div class="wrap page-head"><h1 class="page-title">${YEAR} 年度十大司法事件</h1>
        <p class="page-sub">共 ${yearData.final.voters.toLocaleString()} 人留下了自己的年度清單。</p></div>
        <section class="result-content"><div class="wrap">${resultsBlock(yearData, yearData.final.votes, yearData.jrfTop, selection.picks)}</div></section>`;
    }
    return `<div class="wrap page-head"><h1 class="page-title">${YEAR} 年度票選結果</h1>
      <p class="page-sub">大家心中的年度大事，會在 ${config.announce} 和司改會評選一起公布。</p></div>
      <section class="result-content"><div class="wrap">${resultsAnnouncement(true)}</div></section>`;
  }

  function pageResult(inline = false) {
    const result = inline ? $("#exhibit-result") : $("#main");
    const render = html => {
      result.innerHTML = html;
      if (inline) result.hidden = false;
    };
    if (published && !inline) {
      render(annualResultsMarkup());
      animateBars($("#main"));
      return;
    }
    const p = selection.sent ? personaOf(selection.picks) : null;
    const heading = inline ? "h2" : "h1";
    if (!p) { render(annualResultsMarkup()); return; }
    render(`<div class="wrap page-head"><${heading} class="page-title" tabindex="-1">我心中的 ${YEAR} 司法大事</${heading}>
      <p class="page-sub">謝謝你一起回顧這一年。這是你圈出的年度大事清單。</p></div>
      <section class="result-content"><div class="wrap">
      <div class="result-feature">
      <div class="persona">
        <div class="emoji" aria-hidden="true">${p.emoji}</div>
        <div>
          <p class="small">從你圈的事件來看，你的司法關注類型是</p>
          <h3>${p.name}</h3>
          <p>${esc(p.text)}</p>
          <div class="persona-topics">${p.topics.map(t => `<span>${esc(t.topic)}</span>`).join("")}</div>
          <p class="persona-note">依圈選事件的主題歸納，僅供趣味參考。</p>
          <div class="acts">
            <button class="btn btn-primary btn-small" id="cardBtn">下載圖片</button>
            <button class="btn btn-ghost btn-small" id="shareBtn">分享文字</button>
          </div>
          <div id="cardStatus" role="status"></div>
        </div>
      </div>
      <div class="result-card" id="resultCard" aria-busy="true">
        <p role="status">製作圖卡中…</p>
        <img alt="我的年度大事圖卡預覽" width="1080" height="1920" hidden>
      </div>
      </div>
      <ul class="mylist">${[...selection.picks].sort((a, b) => eventNumbers.get(a) - eventNumbers.get(b)).map(c => `<li><span class="event-number" aria-label="第 ${eventNumbers.get(c)} 號事件">${String(eventNumbers.get(c)).padStart(2, "0")}</span><span><button class="more" style="text-decoration:none" data-open="${c}">${esc(byCode[c].title)}</button><small>${esc(tagsText(byCode[c]))}｜${dateOf(byCode[c])}</small></span></li>`).join("")}</ul>
      ${resultsAnnouncement()}</div></section>`);
    $("#cardBtn").onclick = event => downloadCard(p, event.currentTarget, $("#cardStatus"));
    $("#shareBtn").onclick = shareText;
    if (inline) onInlineRender();
    showResultCard(p, $("#resultCard"));
  }

  async function showResultCard(persona, wrapper) {
    const href = await getCardUrl(persona);
    if (!wrapper.isConnected) return;
    wrapper.setAttribute("aria-busy", "false");
    const status = wrapper.querySelector("p");
    if (!href) {
      status.hidden = false;
      status.textContent = "圖卡暫時無法預覽，可用「下載圖片」再試一次。";
      return;
    }
    const image = wrapper.querySelector("img");
    image.src = href;
    image.hidden = false;
    status.hidden = true;
  }

  function rankingHTML(sorted, votes, mine, year) {
    const max = Math.max(1, votes[sorted[0].code]);
    return `<ol class="rank">${sorted.map((e, i) => {
      const m = mine.includes(e.code);
      return `<li class="${m ? "mine" : ""}"><span class="pos">${i + 1}</span><div>
        <div class="r-title"><span><button class="more" style="text-decoration:none" data-open="${e.code}" ${year ? `data-year="${year}"` : ""}>${esc(e.title)}</button>${m ? `<span class="mine-badge">${STAMP()}你圈的</span>` : ""}</span><span class="r-count">${votes[e.code].toLocaleString()} 人</span></div>
        <div class="bar"><i data-w="${(votes[e.code] / max * 100).toFixed(1)}"></i></div></div></li>`;
    }).join("")}</ol>`;
  }
  function compareHTML(sorted, jrfTop, n) {
    const pub = sorted.slice(0, n).map(e => e.code);
    const jrf = jrfTop.slice(0, n);
    const both = pub.filter(c => jrf.includes(c));
    const col = (cls, h, who, codes) => `<div class="cmp-col ${cls}"><h3>${h}</h3><p class="who">${who}</p><ol>
      ${codes.map((c, i) => `<li class="${both.includes(c) ? "both" : ""}"><span class="p">${i + 1}</span><span>${esc(byCode[c].title)}</span></li>`).join("")}</ol></div>`;
    return `<div class="compare">${col("public", "大家心中的年度大事", "依網站參與者的圈選統計", pub)}${col("jrf", "司改會評選", "由民間司改會同仁與顧問評選", jrf)}</div>
      <p class="cmp-legend"><i></i>兩邊都選進前 ${n} 名的事件，共 ${both.length} 件</p>`;
  }
  function resultsBlock(D, votes, jrfTop, mine, year) {
    const sorted = [...D.events].sort((a, b) => votes[b.code] - votes[a.code]);
    return `${jrfTop ? compareHTML(sorted, jrfTop, 10) : ""}
      <h3 class="sub">大家心中的年度大事：完整排名</h3>${rankingHTML(sorted, votes, mine, year)}`;
  }
  function animateBars(root) {
    requestAnimationFrame(() => requestAnimationFrame(() => root.querySelectorAll(".bar i").forEach(b => b.style.width = b.dataset.w + "%")));
  }

  async function shareText() {
    const text = `我心中的 ${YEAR} 司法大事：\n${selection.picks.map(c => "・" + byCode[c].title).join("\n")}\n一起來回顧今年的司法大事吧！`;
    const url = config.siteUrl || location.href.split("#")[0];
    try {
      if (navigator.share) { await navigator.share({ title: `${YEAR} 年度司法大事紀`, text, url }); return; }
      await navigator.clipboard.writeText(text + "\n" + url); toast("已複製分享文字，貼到社群就能分享");
    } catch (e) {
      // 使用者自己取消分享不用提示；其他失敗（例如剪貼簿權限被拒）要讓人知道
      if (e?.name !== "AbortError") toast("無法自動分享，請手動複製網址：" + url);
    }
  }
  return { render: pageResult, scrollToResult };
}
