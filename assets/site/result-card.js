import { firstKey, ymd } from "./event-dates.js";

export function createResultCard({ year: YEAR, siteUrl }, byCode, state) {
  function wrapCardTitle(ctx, title, width) {
    const phrases = title.split(/　+/);
    if (phrases.length <= 3 && phrases.every(phrase => ctx.measureText(phrase).width <= width)) return phrases;

    const lines = [];
    let line = "";
    for (const word of title.replace(/　+/g, " ").match(/[\x21-\x7e]+|./gu) || []) {
      if (line && ctx.measureText(line + word).width > width) {
        lines.push(line.trimEnd());
        line = word.trimStart();
      } else {
        line += word;
      }
    }
    if (line) lines.push(line.trimEnd());
    return lines;
  }

  function drawCard(persona, art, palette, font) {
    // 使用參考圖的座標配置，放大輸出為 1080 × 1920。
    const canvas = document.createElement("canvas");
    canvas.width = 1080;
    canvas.height = 1920;
    const ctx = canvas.getContext("2d");
    ctx.scale(canvas.width / 786, canvas.height / 1398);

    const stampArt = document.createElement("canvas");
    stampArt.width = stampArt.height = 73;
    const stampContext = stampArt.getContext("2d");
    stampContext.drawImage(art, 306, 0, 73, 73, 0, 0, 73, 73);
    stampContext.globalCompositeOperation = "source-in";
    stampContext.fillStyle = palette.stamp;
    stampContext.fillRect(0, 0, 73, 73);
    const gradient = ctx.createLinearGradient(0, 0, 0, 1298);
    gradient.addColorStop(0, "#7b9bef");
    gradient.addColorStop(0.47, "#8caaf6");
    gradient.addColorStop(1, "#c8d5f7");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 786, 1298);

    ctx.fillStyle = ctx.strokeStyle = "#fff";
    ctx.lineJoin = "round";
    ctx.font = `900 51px ${font}`;
    ctx.fillText("我心中的", 45, 97);
    ctx.fillText("司改大事", 198, 162);
    ctx.font = `900 55px ${font}`;
    ctx.fillText(String(YEAR), 45, 163, 137);
    ctx.drawImage(art, 0, 0, 263, 80, 244, 122, 263, 80);

    ctx.textAlign = "right";
    ctx.font = `700 17px ${font}`;
    ctx.fillText("民間司改會", 746, 59);
    ctx.fillText(`${YEAR} 年度司改大事紀`, 746, 88);
    ctx.textAlign = "left";

    ctx.font = `900 26px ${font}`;
    ctx.fillText("我的司法關注類型", 74, 426);
    ctx.font = `900 87px ${font}`;
    ctx.fillText(persona.name, 64, 532, 658);
    ctx.drawImage(art, 0, 82, 299, 52, 339, 518, 299, 52);

    ctx.fillStyle = "#fdfdfd";
    ctx.beginPath();
    ctx.roundRect(46, 599, 690, 640, 56);
    ctx.fill();

    const listTop = 607;
    const rowHeight = 624 / state.picks.length;
    ctx.textBaseline = "middle";
    state.picks.forEach((code, i) => {
      const event = byCode[code];
      const middle = listTop + (i + 0.5) * rowHeight;
      const date = ymd(firstKey(event));
      ctx.fillStyle = palette.foreground;
      if (date.y !== YEAR) {
        ctx.font = `700 16px ${font}`;
        ctx.fillText(`${date.y} 年`, 112, middle - 28);
      }
      ctx.font = `700 39px ${font}`;
      const month = String(date.m);
      ctx.fillText(month, 112, middle);
      const monthWidth = ctx.measureText(month).width;
      ctx.font = `900 29px ${font}`;
      ctx.fillText("月", 112 + monthWidth + 8, middle);

      ctx.fillStyle = "#363636";
      ctx.font = `500 23px ${font}`;
      const lines = wrapCardTitle(ctx, event.title, 340);
      const lineHeight = Math.min(36, (rowHeight - 16) / lines.length);
      lines.forEach((line, index) => {
        ctx.fillText(line, 247, middle + (index - (lines.length - 1) / 2) * lineHeight, 340);
      });

      ctx.save();
      ctx.translate(645, middle);
      ctx.rotate([0, -0.26, -0.06, -0.1, 0.08][i % 5]);
      ctx.drawImage(stampArt, -36.5, -36.5);
      ctx.restore();
      if (i < state.picks.length - 1) {
        ctx.drawImage(art, 0, 155, 590, 13, 98, listTop + (i + 1) * rowHeight - 6.5, 590, 13);
      }
    });

    ctx.fillStyle = "#282828";
    ctx.fillRect(0, 1298, 786, 100);
    ctx.fillStyle = ctx.strokeStyle = "#fff";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(480, 1339, 18, 0, Math.PI * 2);
    ctx.moveTo(470, 1339);
    ctx.lineTo(487, 1339);
    ctx.moveTo(482, 1334);
    ctx.lineTo(487, 1339);
    ctx.lineTo(482, 1344);
    ctx.stroke();

    ctx.textBaseline = "alphabetic";
    ctx.textAlign = "right";
    ctx.font = `900 20px ${font}`;
    ctx.fillText("一起回顧今年的司法大事", 743, 1348);
    ctx.font = `700 13px ${font}`;
    ctx.fillText((siteUrl || "").replace(/^https?:\/\//, "") || "民間司改會官網", 743, 1369);
    return canvas;
  }

  let cardUrl;
  function getCardUrl(persona) {
    if (!cardUrl) {
      const art = new Image();
      art.src = "images/result-card-art.png";
      const styles = getComputedStyle(document.documentElement);
      const font = `"Noto Sans JP", ${styles.getPropertyValue("--font-body").trim()}`;
      const palette = {
        stamp: styles.getPropertyValue("--vote-stamp-red").trim(),
        foreground: styles.getPropertyValue("--accent-pink-foreground").trim()
      };
      const title = "我心中的司改大事我的司法關注類型民間司改會年度司改大事紀一起回顧今年的司法大事" + persona.name;
      const events = state.picks.map(code => byCode[code].title).join("");
      const fonts = document.fonts ? Promise.all([
        document.fonts.load(`900 26px ${font}`, title + YEAR + "月"),
        document.fonts.load(`700 17px ${font}`, title + "0123456789"),
        document.fonts.load(`500 23px ${font}`, events)
      ]).catch(() => {}) : Promise.resolve();
      cardUrl = Promise.all([art.decode(), fonts])
        .then(() => new Promise(resolve => drawCard(persona, art, palette, font).toBlob(resolve, "image/png")))
        .then(blob => {
          if (!blob) throw new Error("無法製作圖卡");
          return URL.createObjectURL(blob);
        })
        .catch(() => {
          cardUrl = null;
          return null;
        });
    }
    return cardUrl;
  }

  async function downloadCard(persona, button, status) {
    button.disabled = true;
    status.textContent = "";
    const href = await getCardUrl(persona);
    button.disabled = false;
    if (!button.isConnected) return;
    if (!href) {
      status.textContent = "無法製作圖卡，請再試一次。";
      return;
    }
    const link = document.createElement("a");
    link.href = href;
    link.download = `jrf-${YEAR}-my-list.png`;
    link.hidden = true;
    document.body.append(link);
    link.click();
    link.remove();
  }
  return { getCardUrl, downloadCard };
}
