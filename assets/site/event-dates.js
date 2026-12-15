/* 重點新聞：標了 key 的新聞；都沒標就用第一則 */
export const keyNews = e => { const k = e.news.filter(n => n.key); return k.length ? k : e.news.slice(0, 1); };
export const firstKey = e => keyNews(e).map(n => n.date).sort()[0];
export const ymd = d => { const [y, m, dd] = d.split("/").map(Number); return { y, m, d: dd }; };
export const fmtD = d => { const x = ymd(d); return `${x.y}年${x.m}月${x.d}日`; };
export const monthLabel = (d, year) => { const x = ymd(d); return x.y === year ? `${x.m}月` : `${x.y}年${x.m}月`; };
/* 事件的發生時間：重點新聞日期（多則時以「、」連接） */
export const dateOf = e => {
  const ds = keyNews(e).map(n => n.date).sort();
  return ds.map((d, i) => { const x = ymd(d), p = i ? ymd(ds[i - 1]) : null; return p && p.y === x.y ? `${x.m}月${x.d}日` : fmtD(d); }).join("、");
};
export const fmtDate = t => {
  const parts = new Intl.DateTimeFormat("zh-TW", {
    calendar: "gregory", timeZone: "Asia/Taipei", year: "numeric", month: "numeric", day: "numeric"
  }).formatToParts(t);
  const { year, month, day } = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return `${year} 年 ${month} 月 ${day} 日`;
};
