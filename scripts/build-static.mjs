/* =========================================================
   產生給搜尋引擎與 AI 爬蟲讀的靜態頁面
   互動網站的內容全部由 JavaScript 在 #hash 路由下產生，不執行 JavaScript 的爬蟲只看得到首頁標題。
   這支腳本用同一份資料（data/*.js）與既有的頁面函式，產出有真實網址的靜態 HTML，
   文字與互動版一致，並連回互動版。
   用法：node scripts/build-static.mjs        產生檔案
        node scripts/build-static.mjs --check  只比對，不一致時結束碼為 1（測試與 CI 使用）
   ========================================================= */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const { config } = await import("../assets/config.js");
const { data, media, tags } = await import("../data/events.js");
const { surveys, pollsMarkup, aboutMarkup } = await import("../assets/site/reading.js");
const { surveyData: ccuData } = await import("../data/ccu-survey.js");
const { createEventMarkup } = await import("../assets/site/event-markup.js");
const { createEventCatalog } = await import("../assets/site/event-catalog.js");
const { dateOf, keyNews } = await import("../assets/site/event-dates.js");

const SITE = config.siteUrl.replace(/\/$/, "");
const ORG = {
  "@type": "NGO",
  name: "財團法人民間司法改革基金會",
  alternateName: "民間司改會",
  url: "https://www.jrf.org.tw/",
  logo: `${SITE}/images/JRF-Logo.png`
};
const esc = text => String(text ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const paras = text => String(text || "").split("\n").filter(Boolean).map(p => `<p>${esc(p)}</p>`).join("\n");
const metaDescription = text => {
  const paragraph = String(text || "").split(/\n+/).map(part => part.trim()).find(Boolean) || "";
  if (paragraph.length <= 160) return paragraph;
  const excerpt = paragraph.slice(0, 160);
  const boundary = Math.max(...["。", "！", "？", ".", "!", "?"].map(mark => excerpt.lastIndexOf(mark)));
  return boundary >= 80 ? excerpt.slice(0, boundary + 1) : `${excerpt.slice(0, 159).trimEnd()}…`;
};
const pad = code => String(code).padStart(2, "0");
const archive = Object.keys(data).filter(year => /^\d{4}$/.test(year) && data[year].events?.length)
  .sort((a, b) => b - a).map(year => ({
    year, path: `/events/${year}/`,
    events: [...data[year].events].sort((a, b) => Number(a.code) - Number(b.code))
  }));
const eventPath = (year, code) => `/events/${year}/${pad(code)}/`;
const jsonLd = obj => `<script type="application/ld+json">${JSON.stringify(obj).replace(/</g, "\\u003c")}</script>`;

/* 民調頁的 render() 會產生 href="#route" data-go="route" 的站內連結，靜態頁改成真實網址 */
const staticRoutes = { polls: "/polls/", about: "/about/", ...Object.fromEntries(Object.keys(surveys).map(route => [route, `/polls/${route.replace(/-survey$/, "")}/`])) };
const relink = html => html.replace(/href="#([\w-]+)"(\s+data-go="[\w-]+")?/g, (m, route) =>
  `href="${staticRoutes[route] || `/#${route}`}"`);

function page({
  path, title, description, body, ld = [], breadcrumb = [], survey = "",
  ogType = "website",
  socialImage = `${SITE}/images/og-image.jpg`,
  socialImageAlt = config.siteName,
  socialImageWidth = 1600,
  socialImageHeight = 900
}) {
  const url = SITE + path;
  const imageType = socialImage.toLowerCase().endsWith(".png") ? "image/png" : "image/jpeg";
  const crumbs = [[config.siteName, "/"], ...breadcrumb];
  const breadcrumbLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: crumbs.map(([name, p], i) => ({ "@type": "ListItem", position: i + 1, name, item: SITE + p }))
  };
  const webPageLd = {
    "@context": "https://schema.org",
    "@type": "WebPage",
    "@id": `${url}#webpage`,
    url,
    name: title,
    description,
    inLanguage: "zh-Hant-TW",
    isPartOf: { "@id": `${SITE}/#website` }
  };
  return `<!DOCTYPE html>
<html lang="zh-Hant-TW">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${url}">
<meta name="robots" content="max-image-preview:large">
<meta property="og:type" content="${ogType}">
<meta property="og:site_name" content="${esc(config.siteName)}">
<meta property="og:locale" content="zh_TW">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${esc(socialImage)}">
<meta property="og:image:type" content="${imageType}">
${socialImageWidth ? `<meta property="og:image:width" content="${socialImageWidth}">` : ""}
${socialImageHeight ? `<meta property="og:image:height" content="${socialImageHeight}">` : ""}
<meta property="og:image:alt" content="${esc(socialImageAlt)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(description)}">
<meta name="twitter:image" content="${esc(socialImage)}">
<meta name="twitter:image:alt" content="${esc(socialImageAlt)}">
<meta name="theme-color" content="#fcfcfa">
<meta name="referrer" content="strict-origin-when-cross-origin">
<link rel="icon" href="/images/vote.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/images/vote.png" sizes="192x192">
<script src="/assets/theme.js"></script>
<link rel="stylesheet" href="/assets/style.css">
<link rel="stylesheet" href="/assets/static-page.css">
${[webPageLd, breadcrumbLd, ...ld].map(jsonLd).join("\n")}
</head>
<body class="static-page"${survey ? ` data-survey="${survey}"` : ""}>
<a class="site-skip" href="#main">跳到主要內容</a>
<header class="topbar"><div class="wrap">
  <a class="brand" href="/">
    <img class="brand-logo" src="/images/JRF-Logo.png" alt="民間司法改革基金會" width="160" height="40">
    <span class="brand-wordmark"><span class="brand-title">${esc(config.siteName)}</span><small>民間司法改革基金會</small></span>
  </a>
  <nav class="nav" aria-label="主要選單"><a href="/events/">歷年司法大事</a><a href="/polls/">司法民調觀測站</a><a href="/about/">關於</a></nav>
</div></header>
<nav class="static-crumbs wrap" aria-label="麵包屑">${crumbs.map(([name, p], i) => i === crumbs.length - 1 ? `<span aria-current="page">${esc(name)}</span>` : `<a href="${p}">${esc(name)}</a>`).join(" ／ ")}</nav>
<main id="main" tabindex="-1">
${body}
</main>
<footer><div class="wrap">
  <div>© 財團法人民間司法改革基金會<br>台北市大同區民生西路290號4樓｜(02)2523-1178</div>
  <div><a href="https://www.jrf.org.tw/" target="_blank" rel="noopener">司改會官網</a>　<a href="/about/">投票說明</a></div>
</div></footer>
${survey ? `<script type="module" src="/assets/static-survey.js"></script>\n` : ""}</body>
</html>
`;
}

const ctaInteractive = `<p class="static-cta"><a class="btn btn-primary" href="/#vote">票選年度司法大事</a></p>`;
const presumption = `<p class="static-note">尚未判決確定的案件，被告依法推定無罪；列入大事紀不代表民間司改會認定任何人有罪。事件內容依公開的新聞報導、判決與官方資料整理，反映整理當時的資訊。</p>`;

function eventBody(e, { tagsHTML, timelineHTML, fullHTML }) {
  const credit = Array.isArray(e.imageSource) && e.imageSource[0]
    ? `<figcaption>圖片來源：${e.imageSource[1] ? `<a href="${esc(e.imageSource[1])}" target="_blank" rel="noopener">${esc(e.imageSource[0])}</a>` : esc(e.imageSource[0])}</figcaption>` : "";
  const image = e.image ? `<figure class="static-figure"><img src="/${esc(e.image)}" alt="${esc(e.title)}" loading="lazy" decoding="async"${e.imageWidth ? ` width="${e.imageWidth}" height="${e.imageHeight}"` : ""}>${credit}</figure>` : "";
  return `<article class="wrap static-article static-event-detail">
<div class="d-meta"><span class="static-event-no">${pad(e.code)}</span>${tagsHTML(e)}<span>${dateOf(e)}</span></div>
<h1 class="page-title">${esc(e.title)}</h1>
<section><h2 class="d-sec">摘要</h2>${paras(e.summary)}</section>
${image}
${e.full ? `<section><h2 class="d-sec">事件回顧</h2>${fullHTML(e, "h3")}</section>` : ""}
<section><h2 class="d-sec">相關新聞時間軸</h2>${timelineHTML(e)}</section>
${ctaInteractive}
</article>`;
}

function eventsIndexBody(year, events, { tagsHTML }) {
  return `<div class="wrap static-article">
<h1 class="page-title">${year} 年度司法大事</h1>
<p>民間司法改革基金會整理 ${year} 年台灣 ${events.length} 件重要的司法事件。以下依最早的主要新聞日期排序，點進各事件可閱讀完整回顧與新聞出處。</p>
${ctaInteractive}
<ol class="static-event-list">
${events.map(e => `<li><img src="/${esc(e.image)}" alt="" loading="lazy" decoding="async"><div class="static-event-content"><a href="${eventPath(year, e.code)}"><span class="static-event-no">${pad(e.code)}</span><strong>${esc(e.title)}</strong></a><span class="static-event-meta"><span>${dateOf(e)}</span>${tagsHTML(e)}</span><div class="static-event-summary">${paras(e.summary)}</div></div></li>`).join("\n")}
</ol>
${presumption}
</div>`;
}

/* 民調的原調查機構；司改會只是整理者 */
const surveyMeta = {
  "judicial-yuan-survey": { creator: { "@type": "GovernmentOrganization", name: "司法院", url: "https://www.judicial.gov.tw/" }, temporal: "2016/2025" },
  "tadels-survey": { creator: { "@type": "Organization", name: "臺灣法實證研究資料庫", url: "https://tadels.law.ncku.edu.tw/" }, temporal: "2009/2024" },
  "ccu-survey": { creator: { "@type": "CollegeOrUniversity", name: "國立中正大學犯罪研究中心", url: ccuData.seriesUrl }, temporal: "2018/2025" }
};

const archiveCrumb = ["歷年司法大事", "/events/"];

function addYearPages(out, { year, path: eventsPath, events }) {
  const eventMarkup = createEventMarkup(false, media, createEventCatalog(events, tags));
  out.set(`${eventsPath.slice(1)}index.html`, page({
    path: eventsPath,
    title: `${year} 年度司法大事｜${events.length} 件台灣重要司法事件回顧｜民間司改會`,
    description: `民間司法改革基金會整理 ${year} 年台灣 ${events.length} 件重要司法事件，附事件回顧與新聞出處。`,
    breadcrumb: [archiveCrumb, [`${year} 年度司法大事`, eventsPath]],
    body: eventsIndexBody(year, events, eventMarkup),
    ld: [{
      "@context": "https://schema.org",
      "@type": "ItemList",
      name: `${year} 年度司法大事`,
      numberOfItems: events.length,
      itemListElement: events.map((e, i) => ({ "@type": "ListItem", position: i + 1, url: SITE + eventPath(year, e.code), name: e.title }))
    }]
  }));

  for (const e of events) {
    const dates = keyNews(e).map(n => n.date.replace(/\//g, "-")).sort();
    out.set(`${eventPath(year, e.code).slice(1)}index.html`, page({
      path: eventPath(year, e.code),
      title: `${e.title}｜${year}年度司法大事紀｜民間司改會`,
      description: metaDescription(e.summary),
      breadcrumb: [archiveCrumb, [`${year} 年度司法大事`, eventsPath], [`第 ${pad(e.code)} 號`, eventPath(year, e.code)]],
      body: eventBody(e, eventMarkup),
      ogType: "article",
      socialImage: e.image ? `${SITE}/${e.image}` : `${SITE}/images/og-image.jpg`,
      socialImageAlt: e.title,
      socialImageWidth: e.imageWidth || null,
      socialImageHeight: e.imageHeight || null,
      ld: [{
        "@context": "https://schema.org",
        "@type": "Article",
        headline: e.title,
        description: e.summary.replace(/\n/g, ""),
        inLanguage: "zh-Hant-TW",
        about: e.tags,
        datePublished: dates[0],
        url: SITE + eventPath(year, e.code),
        author: ORG,
        publisher: ORG,
        mainEntityOfPage: { "@id": `${SITE}${eventPath(year, e.code)}#webpage` },
        image: e.image ? `${SITE}/${e.image}` : undefined,
        isPartOf: { "@id": `${SITE}/#website` },
        citation: e.news.filter(n => n.url).map(n => ({ "@type": "CreativeWork", name: n.title, url: n.url, publisher: n.media }))
      }]
    }));
  }
}

function buildPages() {
  const out = new Map();
  out.set("events/index.html", page({
    path: "/events/",
    title: "歷年司法大事總覽｜民間司改會",
    description: "按年份瀏覽民間司法改革基金會整理的台灣司法大事，閱讀事件摘要、完整回顧與相關新聞時間軸。",
    breadcrumb: [archiveCrumb],
    body: `<div class="wrap static-archive">
<h1 class="page-title">歷年司法大事總覽</h1>
<p>選擇年份，回顧台灣重要司法事件，查閱事件摘要、新聞時間軸與報導原文。</p>
${archive.map(({ year, path, events }) => `<section class="archive-year">
  <div class="archive-heading">
    <h2><a href="${path}">${year} 年度司法大事</a></h2>
    <a href="${path}">查看全部 ${events.length} 件事件 <span aria-hidden="true">→</span></a>
  </div>
  <ul>${events.slice(0, 3).map(e => `<li><a href="${eventPath(year, e.code)}">
    <img src="/${esc(e.image)}" alt="" decoding="async">
    <strong>${esc(e.title)}</strong>
  </a></li>`).join("")}</ul>
</section>`).join("")}
</div>`
  }));

  for (const entry of archive) addYearPages(out, entry);

  out.set("polls/index.html", page({
    path: "/polls/",
    title: "司法民調觀測站｜台灣歷年司法信任度民調整理｜民間司改會",
    description: "整理司法院、中正大學犯罪研究中心、臺灣法律與社會變遷調查的歷年司法民調，呈現民眾對法官、法院與司法制度的評價變化，附原始出處。",
    breadcrumb: [["司法民調觀測站", "/polls/"]],
    body: relink(pollsMarkup())
  }));

  for (const [route, { page: survey, description }] of Object.entries(surveys)) {
    const meta = surveyMeta[route];
    const path = staticRoutes[route];
    out.set(`${path.slice(1)}index.html`, page({
      path,
      title: `${survey.title}｜司法民調觀測站｜民間司改會`,
      description: `${survey.subtitle.replace("｜", "，")}。${description}民間司改會整理歷年數據與原始出處。`,
      breadcrumb: [["司法民調觀測站", "/polls/"], [survey.title, path]],
      body: relink(survey.render()),
      survey: route,
      ld: [{
        "@context": "https://schema.org",
        "@type": "Dataset",
        name: survey.title,
        description: `${survey.subtitle}。${description}`,
        inLanguage: "zh-Hant-TW",
        url: SITE + path,
        creator: meta.creator,
        publisher: ORG,
        temporalCoverage: meta.temporal,
        spatialCoverage: { "@type": "Place", name: "臺灣" },
        isAccessibleForFree: true
      }]
    }));
  }

  /* 截止日寫死在設定裡，靜態頁不隨讀取時間變動 */
  out.set("about/index.html", page({
    path: "/about/",
    title: `關於${config.siteName}｜民間司改會`,
    description: `${config.siteName}的緣起、參與方式、隱私說明與注意事項。`,
    breadcrumb: [["關於", "/about/"]],
    body: relink(aboutMarkup(config, new Date(config.deadline)))
  }));
  return out;
}

function sitemap(pages) {
  const urls = ["/", ...[...pages.keys()].map(f => "/" + f.replace(/index\.html$/, ""))];
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map(u => `  <url><loc>${SITE}${u}</loc></url>`).join("\n")}
</urlset>
`;
}

function llmsTxt() {
  return `# ${config.siteName}｜民間司法改革基金會

> 民間司法改革基金會（司改會）每年整理台灣重要的司法事件，邀請民眾回顧並圈選年度司法大事；另整理司法院、中正大學與臺灣法律與社會變遷調查的歷年司法民調。

- 首頁（互動版，需要 JavaScript）：${SITE}/
- 票選規則：圈選 ${config.minPicks}～${config.maxPicks} 件，截止於 ${config.deadline.slice(0, 10)}，結果於 ${config.announce} 公布。票選結果是參與者自願圈選的統計，不是抽樣民調。
- 尚未判決確定的案件，被告依法推定無罪；列入大事紀不代表司改會認定任何人有罪。

## [歷年司法大事總覽](${SITE}/events/)

${archive.map(({ year, path, events }) => `- [${year} 年度司法大事總覽](${SITE}${path})
${events.map(e => `- [${pad(e.code)} ${e.title}](${SITE}${eventPath(year, e.code)})`).join("\n")}`).join("\n\n")}

## 司法民調

- [司法民調觀測站](${SITE}/polls/)
${Object.entries(surveys).map(([route, { page: s }]) => `- [${s.title}（${s.subtitle}）](${SITE}${staticRoutes[route]})`).join("\n")}

## 其他

- [關於、投票說明](${SITE}/about/)
- [民間司法改革基金會官網](https://www.jrf.org.tw/)
`;
}

const pages = buildPages();
const files = new Map([...pages, ["sitemap.xml", sitemap(pages)], ["llms.txt", llmsTxt()]]);

if (process.argv.includes("--check")) {
  const stale = [];
  for (const [file, content] of files) {
    const current = await readFile(join(root, file), "utf8").catch(() => null);
    if (current !== content) stale.push(file);
  }
  if (stale.length) {
    console.error("靜態頁與資料不同步，請執行 node scripts/build-static.mjs：\n" + stale.join("\n"));
    process.exit(1);
  }
  console.log(`靜態頁已同步（${files.size} 個檔案）`);
} else {
  for (const [file, content] of files) {
    await mkdir(dirname(join(root, file)), { recursive: true });
    await writeFile(join(root, file), content);
  }
  console.log(`已產生 ${files.size} 個檔案`);
}
