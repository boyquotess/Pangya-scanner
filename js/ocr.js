// อ่านระยะหลุมและความสูงจากโซน 1 ด้วย Tesseract.js
window.PangyaOcr = (() => {
  // "239.41y  -7.55m" -> { distance: 239.41, height: -7.55 }
  function parse(text) {
    const t = text.replace(/[−–—]/g, "-").replace(/,/g, ".").replace(/-\s+/g, "-");
    const dist = t.match(/(\d{1,3}(?:\.\d+)?)\s*[yY]/);
    const height = t.match(/([+-]?\d{1,3}(?:\.\d+)?)\s*[mM]/);
    return {
      distance: dist ? parseFloat(dist[1]) : null,
      height: height ? parseFloat(height[1]) : null
    };
  }

  // เกมแสดงทศนิยม 2 ตำแหน่งเสมอ ถ้า OCR ทำจุดหาย ให้เติมกลับ
  const fixDecimal = (t) => t.replace(/(^|[^\d.])(\d{1,3})(\d{2})\s*y/, "$1$2.$3y");

  // เก็บเฉพาะพิกเซลสีของตัวอักษรที่ต้องการ (ดำ) ที่เหลือเป็นพื้นขาว
  const FILTERS = {
    distance: (r, g, b) => r > 150 && g < 110 && b < 130,           // ตัวเลขแดง
    height: (r, g, b) => r > 215 && g > 215 && b > 215,             // ตัวเลขขาว
    wind: (r, g, b) => b > 190 && r < 140 && g > 110                // ตัวเลขฟ้า
  };

  function filtered(src, test, x0 = 0, y0 = 0, x1 = 1, y1 = 1) {
    const sx = Math.round(src.width * x0), sy = Math.round(src.height * y0);
    const w = Math.round(src.width * (x1 - x0)), h = Math.round(src.height * (y1 - y0));
    const d = src.getContext("2d").getImageData(sx, sy, w, h).data;
    const out = document.createElement("canvas");
    out.width = w + 40;
    out.height = h + 40;
    const ctx = out.getContext("2d");
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, out.width, out.height);
    const img = ctx.getImageData(20, 20, w, h);
    for (let i = 0; i < d.length; i += 4) {
      const v = test(d[i], d[i + 1], d[i + 2]) ? 0 : 255;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
      img.data[i + 3] = 255;
    }
    ctx.putImageData(img, 20, 20);
    return out;
  }

  // ทิศลูกศร: 0° = ชี้ขึ้น (ไปทางพิน), นับตามเข็มนาฬิกา
  // หาแกนสมมาตรของลูกศร แล้วให้ฝั่งที่กว้างกว่า (หัวลูกศร) เป็นทิศที่ชี้
  function windAngle(canvas) {
    const { width: w, height: h } = canvas;
    const d = canvas.getContext("2d").getImageData(0, 0, w, h).data;
    const pts = [];
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const dx = x - w / 2, dy = y - h / 2;
        if ((dx / w) ** 2 + (dy / h) ** 2 > 0.11) continue; // ตัดขอบวงและตัวเลขแรงลมออก
        const i = (y * w + x) * 4;
        if (d[i + 2] > 130 && d[i + 2] - d[i] > 80) pts.push([x, y]);
      }
    }
    if (pts.length < w * h * 0.02) return null;
    const cx = pts.reduce((a, p) => a + p[0], 0) / pts.length;
    const cy = pts.reduce((a, p) => a + p[1], 0) / pts.length;
    const set = new Set(pts.map(([x, y]) => y * w + x));
    let best = 0, bestScore = -1;
    for (let deg = 0; deg < 180; deg++) {
      const r = (deg * Math.PI) / 180, ux = Math.sin(r), uy = -Math.cos(r);
      let hit = 0;
      for (const [x, y] of pts) {
        const side = (x - cx) * -uy + (y - cy) * ux;
        const mx = Math.round(x + 2 * side * uy), my = Math.round(y - 2 * side * ux);
        if (set.has(my * w + mx)) hit++;
      }
      if (hit > bestScore) { bestScore = hit; best = deg; }
    }
    const r = (best * Math.PI) / 180, ux = Math.sin(r), uy = -Math.cos(r);
    const rows = pts.map(([x, y]) => [(x - cx) * ux + (y - cy) * uy, Math.abs((x - cx) * -uy + (y - cy) * ux)]);
    let lo = 0, hi = 0;
    for (const [t] of rows) { lo = Math.min(lo, t); hi = Math.max(hi, t); }
    const mid = (lo + hi) / 2;
    let front = 0, back = 0;
    for (const [t, s] of rows) { if (t > mid) front = Math.max(front, s); else back = Math.max(back, s); }
    return front >= back ? best : best + 180;
  }

  async function read(distCanvas, windCanvas) {
    const angle = windAngle(windCanvas);
    if (!window.Tesseract) return { distance: null, height: null, speed: null, angle };
    const worker = await Tesseract.createWorker("eng", 1, window.OCR_OPTIONS || {});
    try {
      const text = async (c, chars, psm) => {
        await worker.setParameters({ tessedit_char_whitelist: chars, tessedit_pageseg_mode: psm });
        return (await worker.recognize(c)).data.text.trim();
      };
      const num = (t) => {
        const m = t.replace(/\s/g, "").match(/-?\d+(\.\d+)?/);
        return m ? parseFloat(m[0]) : null;
      };
      const distText = await text(filtered(distCanvas, FILTERS.distance), "0123456789.y", "11");
      const heightText = await text(filtered(distCanvas, FILTERS.height), "0123456789.-+m", "11");
      const windText = await text(filtered(windCanvas, FILTERS.wind, 0.6, 0.72, 1, 1), "0123456789m", "7");
      return {
        distance: parse(fixDecimal(distText)).distance,
        height: parse(heightText).height,
        speed: num(windText.split("m")[0]),
        angle,
        raw: [distText, heightText, windText].join(" | ")
      };
    } finally {
      await worker.terminate();
    }
  }

  return { parse, read, windAngle, filtered };
})();
