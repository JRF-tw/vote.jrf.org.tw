# Fingerprints

Every site you build with **scroll-craft** gets one row here, appended after it
ships. The registry exists so your next build can prove it is a different page
rather than a re-skin of one you already made.

This file is **yours**. It starts empty on purpose: the gate is about not
repeating *yourself*, so it has nothing to say until you have built something.

The rules and the gate live in the skill's
`references/uniqueness.md`. Short version:

**A new build must differ from EVERY row below on at least 4 of the 6
dimensions.** Four against each row individually, not four on average across the
table. If a planned build fails, change the plan. Never edit a row to make room
for it.

The six dimensions are: **grammar**, **nav treatment**, **hero device**,
**act-sequence shape**, **close pattern**, **signature move**.

Dimension 6 is free, because a signature move is unique by definition. So the
gate really asks for three more out of the remaining five, and a build that
changes only grammar and world will fail it.

---

## The registry

| Build | Grammar | Nav treatment | Hero device | Act-sequence shape | Close pattern | Signature move | World | Port |
|---|---|---|---|---|---|---|---|---|

| 2026 司法大事記 | 互動展覽 | 頁首索引、展內主題與月份 | 裁切字排與真實照片分層進場 | 入場、組球探索、閱讀、收藏、個人結果 | 司法關注類型、圖卡與延伸閱讀 | 新聞縮圖從展區飛入個人資料夾 | Swiss Modern 與夜間展廳 | 8764 |

| 2026 司法大事記・連續展場 | 單舞台互動介面 | 浮置入口與展內閱讀 | 同一組照片從封面跨入球面 | 沿途揭示參與方式，組球後接手互動 | 同一底色的個人結果與展內導覽 | 照片逐張隨捲動落入球面，反向捲動可還原 | Swiss Modern 與夜間展廳 | 8764 |

---

## What is taken

Add a bullet here whenever a build claims something a later build should avoid
reusing: a grammar, a nav treatment, a close pattern, a signature move, an
act-count-and-length band. The shared columns are what the next build inherits
as a constraint, so writing them down is the whole point.

- 2026 司法大事記使用球面探索、主題淡出及照片入夾作為連續操作。這是登錄的第一個網站。
- 連續展場版以同一批相片跨越開場與球面，進場與球體操作共享同一個座標空間。

---

## Appending a row

After shipping, add one line to the table and one bullet to **What is taken** if
the build claimed something new. Fill every column. Say what the build shares
with existing rows.

Rows are append-only. A build that has been superseded stays in the table,
because the space it occupies is still occupied.

---

## Worked example

The skill's author kept a registry of twelve builds across eight page grammars.
If you want to see what a filled-in table looks like, and which shapes tend to
collide, read `EXAMPLES.md` in the scroll-craft repository. Treat it as
illustration only: those rows are somebody else's builds and they do **not**
constrain yours.
