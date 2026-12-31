/**
 * จัดการการโหลดรูปภาพ การแบ่งกรอบ 3 โซน (ระยะ/ความสูง, ช่องลม, ลูกเอียง)
 * และปุ่มขยับทีละ 1px / ซูม เพื่อปรับให้ตรงกับความละเอียดมือถือแต่ละรุ่น
 */
window.ImageScanner = (() => {
  const sourceCanvas = document.getElementById("sourceCanvas");
  const sCtx = sourceCanvas.getContext("2d");

  const canvases = {
    dist: document.getElementById("canvasDist"),
    wind: document.getElementById("canvasWind"),
    slope: document.getElementById("canvasSlope")
  };

  let loadedImage = null;

  // สัดส่วนเริ่มต้นของแต่ละโซนเทียบกับภาพหน้าจอเกมแนวนอน (0.0 - 1.0)
  const defaultZones = {
    dist: { rx: 0.45, ry: 0.31, rw: 0.14, rh: 0.11 },
    wind: { rx: 0.8333, ry: 0.165, rw: 0.1335, rh: 0.297 },
    slope: { rx: 0.06, ry: 0.65, rw: 0.14, rh: 0.26 }
  };

  let zones = JSON.parse(JSON.stringify(defaultZones));

  function loadImage(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const img = new Image();
        img.onload = () => {
          loadedImage = img;
          sourceCanvas.width = img.naturalWidth;
          sourceCanvas.height = img.naturalHeight;
          sCtx.drawImage(img, 0, 0);
          renderAllZones();
          resolve(img);
        };
        img.onerror = reject;
        img.src = e.target.result;
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }

  function resetZones() {
    zones = JSON.parse(JSON.stringify(defaultZones));
    if (loadedImage) renderAllZones();
  }

  function nudgeZone(zoneKey, dxPx, dyPx, zoomDelta = 0) {
    if (!loadedImage || !zones[zoneKey]) return;
    const z = zones[zoneKey];
    const iw = loadedImage.naturalWidth;
    const ih = loadedImage.naturalHeight;

    z.rx = Math.min(Math.max(0, z.rx + dxPx / iw), 1 - z.rw);
    z.ry = Math.min(Math.max(0, z.ry + dyPx / ih), 1 - z.rh);

    if (zoomDelta !== 0) {
      const scale = zoomDelta > 0 ? 0.96 : 1.04;
      z.rw = Math.min(Math.max(0.05, z.rw * scale), 0.9);
      z.rh = Math.min(Math.max(0.05, z.rh * scale), 0.9);
    }
    renderZone(zoneKey);
  }

  function renderZone(zoneKey) {
    if (!loadedImage) return;
    const z = zones[zoneKey];
    const target = canvases[zoneKey];
    const tCtx = target.getContext("2d");

    const sx = Math.round(z.rx * loadedImage.naturalWidth);
    const sy = Math.round(z.ry * loadedImage.naturalHeight);
    const sw = Math.max(1, Math.round(z.rw * loadedImage.naturalWidth));
    const sh = Math.max(1, Math.round(z.rh * loadedImage.naturalHeight));

    tCtx.clearRect(0, 0, target.width, target.height);
    tCtx.drawImage(sourceCanvas, sx, sy, sw, sh, 0, 0, target.width, target.height);

    // วาดเส้นกึ่งกลางช่วยเล็งสำหรับช่องลมและลูกเอียง
    if (zoneKey === "wind" || zoneKey === "slope") {
      tCtx.strokeStyle = "rgba(16, 185, 129, 0.7)";
      tCtx.lineWidth = 1;
      tCtx.beginPath();
      tCtx.moveTo(target.width / 2, 0);
      tCtx.lineTo(target.width / 2, target.height);
      tCtx.moveTo(0, target.height / 2);
      tCtx.lineTo(target.width, target.height / 2);
      tCtx.stroke();
    }
  }

  function renderAllZones() {
    renderZone("dist");
    renderZone("wind");
    renderZone("slope");
  }

  // ตัดจากรูปต้นฉบับแบบไม่ยืดสัดส่วน และขยาย 3 เท่าให้ OCR อ่านง่าย
  function getZoneCanvas(zoneKey, scale = 3) {
    const z = zones[zoneKey];
    const sx = Math.round(z.rx * loadedImage.naturalWidth);
    const sy = Math.round(z.ry * loadedImage.naturalHeight);
    const sw = Math.max(1, Math.round(z.rw * loadedImage.naturalWidth));
    const sh = Math.max(1, Math.round(z.rh * loadedImage.naturalHeight));
    const c = document.createElement("canvas");
    c.width = sw * scale;
    c.height = sh * scale;
    c.getContext("2d").drawImage(sourceCanvas, sx, sy, sw, sh, 0, 0, c.width, c.height);
    return c;
  }

  function getZoneDataUrl(zoneKey) {
    return canvases[zoneKey] ? canvases[zoneKey].toDataURL("image/png") : null;
  }

  return {
    loadImage,
    resetZones,
    nudgeZone,
    renderAllZones,
    getZoneDataUrl,
    getZoneCanvas,
    hasImage: () => Boolean(loadedImage)
  };
})();
