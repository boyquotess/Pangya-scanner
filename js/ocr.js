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

  // ขาวดำแบบกลับสี: ตัวอักษรสว่างในเกมจะกลายเป็นตัวดำบนพื้นขาว
  function preprocess(canvas) {
    const ctx = canvas.getContext("2d");
    const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      const lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
      d[i] = d[i + 1] = d[i + 2] = lum > 160 ? 0 : 255;
    }
    ctx.putImageData(img, 0, 0);
    return canvas;
  }

  async function read(canvas) {
    if (!window.Tesseract) throw new Error("โหลดตัวอ่าน OCR ไม่ได้ (ต้องต่อเน็ต)");
    const { data } = await Tesseract.recognize(preprocess(canvas), "eng");
    return { ...parse(data.text), raw: data.text.trim() };
  }

  return { parse, read };
})();
