/* 靜態民調頁（scripts/build-static.mjs 產生）：接上與互動版相同的圖表互動 */
import { surveys } from "./site/reading.js";

const route = document.body.dataset.survey;
const main = document.querySelector("#main");
if (route && main && Object.hasOwn(surveys, route)) surveys[route].page.bind(main);
