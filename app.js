(() => {
  const statusText = document.getElementById("statusText");
  const resultBox = document.getElementById("resultBox");
  const imageInput = document.getElementById("imageInput");
  const btnAutoCrop = document.getElementById("btnAutoCrop");
  const btnRunOcr = document.getElementById("btnRunOcr");
  const btnSendToCalc = document.getElementById("btnSendToCalc");
  const btnCopySummary = document.getElementById("btnCopySummary");

  const inDistance = document.getElementById("inDistance");
  const inHeight = document.getElementById("inHeight");
  const inWindSpeed = document.getElementById("inWindSpeed");
  const inWindAngle = document.getElementById("inWindAngle");
  const inSlope = document.getElementById("inSlope");
  const inClub = document.getElementById("inClub");

  const clubTable = document.getElementById("clubTable");
  const btnSaveClubs = document.getElementById("btnSaveClubs");
  const btnResetClubs = document.getElementById("btnResetClubs");

  const inWebUrl = document.getElementById("inWebUrl");
  const btnSaveUrl = document.getElementById("btnSaveUrl");
  const btnOpenExternal = document.getElementById("btnOpenExternal");
  const btnLoadIframe = document.getElementById("btnLoadIframe");
  const webBridgeFrame = document.getElementById("webBridgeFrame");

  // --- Tabs ---
  document.querySelectorAll(".nav-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".nav-btn").forEach((b) => b.classList.remove("active"));
      document.querySelectorAll(".tab-panel").forEach((p) => p.classList.remove("active"));
      btn.classList.add("active");
      document.getElementById(btn.dataset.tab).classList.add("active");
    });
  });

  // --- Clubs UI ---
  function renderClubs() {
    const clubs = AppStorage.getClubs();
    clubTable.innerHTML = "";
    inClub.innerHTML = "";

    Object.entries(clubs).forEach(([clubName, dist]) => {
      // Dropdown
      const opt = document.createElement("option");
      opt.value = clubName;
      opt.textContent = `${clubName} (${dist}y)`;
      inClub.appendChild(opt);

      // Settings input
      const div = document.createElement("div");
      div.className = "club-item";
      div.innerHTML = `
        <span>${clubName}</span>
        <input type="number" step="0.5" data-club="${clubName}" value="${dist}" />
      `;
      clubTable.appendChild(div);
    });
  }

  btnSaveClubs.addEventListener("click", () => {
    const clubs = {};
    clubTable.querySelectorAll("input[data-club]").forEach((inp) => {
      clubs[inp.dataset.club] = parseFloat(inp.value) || 0;
    });
    AppStorage.saveClubs(clubs);
    renderClubs();
    alert("บันทึกระยะไม้เรียบร้อยแล้ว");
  });

  btnResetClubs.addEventListener("click", () => {
    AppStorage.resetClubs();
    renderClubs();
  });

  // --- Web Bridge URL ---
  inWebUrl.value = AppStorage.getWebUrl();
  btnSaveUrl.addEventListener("click", () => {
    AppStorage.saveWebUrl(inWebUrl.value);
    alert("บันทึก URL เรียบร้อยแล้ว");
  });

  btnOpenExternal.addEventListener("click", () => {
    const url = AppStorage.getWebUrl();
    window.open(url, "_blank", "noopener");
  });

  btnLoadIframe.addEventListener("click", () => {
    webBridgeFrame.src = AppStorage.getWebUrl();
  });

  // --- Image Upload & Nudge ---
  imageInput.addEventListener("change", async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      await ImageScanner.loadImage(file);
      btnAutoCrop.disabled = false;
      btnRunOcr.disabled = false;
      statusText.textContent = "โหลดรูปสำเร็จ! ปรับตำแหน่งกรอบ 3 โซนได้ด้วยปุ่มลูกศร (±1px)";
    } catch {
      statusText.textContent = "ไม่สามารถโหลดรูปภาพนี้ได้ กรุณาลองไฟล์อื่น";
    }
  });

  btnAutoCrop.addEventListener("click", () => {
    ImageScanner.resetZones();
    statusText.textContent = "รีเซ็ตกรอบสแกนเป็นค่าเริ่มต้นแล้ว";
  });

  document.querySelectorAll(".nudge-controls button").forEach((btn) => {
    btn.addEventListener("click", () => {
      const zone = btn.dataset.zone;
      const dx = parseInt(btn.dataset.dx || "0", 10);
      const dy = parseInt(btn.dataset.dy || "0", 10);
      const zoom = parseInt(btn.dataset.zoom || "0", 10);
      ImageScanner.nudgeZone(zone, dx, dy, zoom);
    });
  });

  // --- OCR ---
  btnRunOcr.addEventListener("click", async () => {
    if (!ImageScanner.hasImage()) return;
    btnRunOcr.disabled = true;
    statusText.textContent = "กำลังอ่านตัวเลข... (ครั้งแรกอาจใช้เวลาสักครู่)";
    try {
      const r = await PangyaOcr.read(
        ImageScanner.getZoneCanvas("dist"),
        ImageScanner.getZoneCanvas("wind", 1)
      );
      // ค่าที่อ่านไม่ได้จะเว้นว่าง กันเอาค่าเก่าไปคำนวณ
      inDistance.value = r.distance ?? "";
      inHeight.value = r.height ?? "";
      inWindSpeed.value = r.speed ?? "";
      inWindAngle.value = r.angle ?? "";
      const missing = [["ระยะ", r.distance], ["ความสูง", r.height], ["แรงลม", r.speed], ["มุมลม", r.angle]]
        .filter(([, v]) => v === null)
        .map(([k]) => k);
      statusText.textContent = missing.length
        ? `อ่านไม่ได้: ${missing.join(", ")} (ปรับกรอบหรือกรอกเอง)`
        : "อ่านได้ครบ กรุณาตรวจตัวเลขกับรูปก่อนใช้";
    } catch (err) {
      statusText.textContent = `OCR ไม่สำเร็จ: ${err.message || err}`;
    } finally {
      btnRunOcr.disabled = false;
    }
  });

  // ข้อความตอบกลับจากแอป Android
  window.onNativeResult = (msg) => {
    statusText.textContent = msg;
  };

  // --- Build Payload & Calculate / Bridge ---
  function getPayload() {
    const clubs = AppStorage.getClubs();
    const selectedClub = inClub.value || "1W";
    return {
      distance: parseFloat(inDistance.value) || 0,
      height: parseFloat(inHeight.value) || 0,
      windSpeed: parseFloat(inWindSpeed.value) || 0,
      windAngle: parseFloat(inWindAngle.value) || 0,
      slope: parseFloat(inSlope.value) || 0,
      club: selectedClub,
      clubDistance: clubs[selectedClub] || 300,
      targetUrl: AppStorage.getWebUrl()
    };
  }

  btnSendToCalc.addEventListener("click", () => {
    const p = getPayload();

    // 1. ส่งค่าไปยัง Android WebView Bridge (ถ้าเปิดในแอป Android)
    if (window.AndroidBridge && typeof window.AndroidBridge.onShotData === "function") {
      window.AndroidBridge.onShotData(JSON.stringify(p));
    }

    // 2. คำนวณระยะคร่าว ๆ ให้เห็นภาพบนหน้าแอปทันที (เบื้องต้น)
    const windRad = (p.windAngle * Math.PI) / 180;
    const headWind = -p.windSpeed * Math.cos(windRad); // บวก=ลมต้าน, ลบ=ลมตาม
    const crossWind = p.windSpeed * Math.sin(windRad);
    const estDistance = p.distance + p.height * 0.9 + headWind * 0.95;
    const powerPct = p.clubDistance > 0 ? (estDistance / p.clubDistance) * 100 : 0;

    resultBox.textContent =
`ข้อมูลที่เตรียมส่งไป: ${p.targetUrl}
• ไม้: ${p.club} (ระยะตั้งค่า ${p.clubDistance}y)
• ระยะหลุม: ${p.distance}y | สูง: ${p.height}m
• ลม: ${p.windSpeed}m @ ${p.windAngle}° | ลูกเอียง: ${p.slope}

ค่าประมาณการเบื้องต้นในแอป:
→ ระยะตีโดยประมาณ: ${estDistance.toFixed(2)}y (${powerPct.toFixed(1)}%)
→ แรงลมด้านข้าง: ${crossWind.toFixed(2)}m (${crossWind >= 0 ? "ขวา" : "ซ้าย"})`;
  });

  btnCopySummary.addEventListener("click", async () => {
    const p = getPayload();
    const text = `Dist:${p.distance} H:${p.height} Wind:${p.windSpeed}m@${p.windAngle}deg Slope:${p.slope} Club:${p.club}(${p.clubDistance}y)`;
    try {
      await navigator.clipboard.writeText(text);
      statusText.textContent = "คัดลอกค่าทั้งหมดลงคลิปบอร์ดแล้ว";
    } catch {
      statusText.textContent = text;
    }
  });

  // Init
  renderClubs();
})();
