import { esc } from "./ui.js";

export function renderChrome(config, navItems) {
  document.body.insertAdjacentHTML("afterbegin", `
    <svg width="0" height="0" style="position:absolute" aria-hidden="true">
      <symbol id="bu" viewBox="0 0 100 100"><circle cx="50" cy="50" r="42" fill="none" stroke="currentColor" stroke-width="7"/><path d="M50 8 V92 M50 42 L88.9 65.7" fill="none" stroke="currentColor" stroke-width="8"/></symbol>
    </svg>
    <a class="site-skip" href="#main">跳到主要內容</a>
    <header class="topbar"><div class="wrap">
      <a class="brand" href="#" data-go="home" aria-label="回首頁">
        <img class="brand-logo" src="${esc(config.logo || "images/JRF-Logo.png")}" alt="民間司法改革基金會">
        <span class="brand-wordmark"><span class="brand-title">${esc(config.siteName)}</span><small>民間司法改革基金會</small></span>
      </a>
      <nav class="nav" aria-label="主要選單">${navItems.filter(([k]) => k !== "review").map(([k, t]) => `<a href="#${k}" data-go="${k}">${t}</a>`).join("")}</nav>
      <button type="button" class="theme-toggle" data-theme-toggle aria-label="切換至深色模式" aria-pressed="false" title="切換至深色模式">
        <svg class="theme-icon-dark" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M20.5 14A9 9 0 0 1 10 3.5 9 9 0 1 0 20.5 14Z"/></svg>
        <svg class="theme-icon-light" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/></svg>
        <span class="theme-toggle-label">深色模式</span>
      </button>
    </div></header>
    <main id="main" tabindex="-1"></main>`);
  document.body.insertAdjacentHTML("beforeend", `
    <div class="tray hide" id="tray" inert role="region" aria-label="我的年度大事">
      <div class="wrap">
        <div class="tray-slots" id="traySlots"></div>
        <div class="tray-text" id="trayText"></div>
        <button class="btn btn-primary" id="submitBtn" disabled>完成我的清單</button>
      </div>
    </div>
    <footer><div class="wrap">
      <div>© 財團法人民間司法改革基金會<br>台北市大同區民生西路290號4樓｜(02)2523-1178</div>
      <div><a href="https://www.jrf.org.tw/" target="_blank" rel="noopener">司改會官網</a>　<a href="/events/${config.year}/">文字版事件列表</a>　<a href="/events/">歷年司法大事總覽</a>　<a href="#" data-go="about" data-exhibit-reading="about">投票說明</a></div>
    </div></footer>
    <dialog id="dlg" aria-labelledby="dlgTitle"><button class="dlg-close" id="dlgClose" aria-label="關閉">×</button><div class="dlg-inner" id="dlgInner"></div></dialog>
    <div class="toast" id="toast" role="status" aria-live="polite"></div>`);
}
