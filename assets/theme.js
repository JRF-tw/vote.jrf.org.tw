/* 主題偏好獨立於票選資料；在樣式載入前還原，首次開啟固定使用淺色。 */
(function () {
  'use strict';
  const key = 'jrf-color-theme';
  let theme = 'light';
  try {
    if (localStorage.getItem(key) === 'dark') theme = 'dark';
  } catch (_) { /* 禁用儲存時仍可在本次瀏覽切換。 */ }

  function apply() {
    document.documentElement.dataset.theme = theme;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', theme === 'dark' ? '#111827' : '#EEF2F0');
    const button = document.querySelector('[data-theme-toggle]');
    if (!button) return;
    const label = theme === 'dark' ? '切換至淺色模式' : '切換至深色模式';
    button.setAttribute('aria-label', label);
    button.setAttribute('title', label);
    button.setAttribute('aria-pressed', String(theme === 'dark'));
    const text = button.querySelector('.theme-toggle-label');
    if (text) text.textContent = theme === 'dark' ? '淺色模式' : '深色模式';
  }

  apply();
  document.addEventListener('DOMContentLoaded', apply);
  document.addEventListener('click', event => {
    if (!event.target.closest('[data-theme-toggle]')) return;
    theme = theme === 'dark' ? 'light' : 'dark';
    apply();
    try { localStorage.setItem(key, theme); } catch (_) {}
  });
  window.addEventListener('storage', event => {
    if (event.key !== key && event.key !== null) return;
    theme = event.newValue === 'dark' ? 'dark' : 'light';
    apply();
  });
})();
