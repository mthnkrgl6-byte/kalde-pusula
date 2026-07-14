const catalog = [
  { id: "ABC-SIG-16A", name: "ABC 16A Otomatik Sigorta", aliases: ["abc 16a sigorta", "16a otomatik sigorta", "abc sigorta"], unit: "Adet", prices: { nisan: 85, mart: 82, ocak: 79 } },
  { id: "XYZ-KON-25A", name: "XYZ 3P Kontaktor 25A", aliases: ["xyz 3 faz kontaktor", "3 faz kontaktor", "kontaktor 25a"], unit: "Adet", prices: { nisan: 420, mart: 398, ocak: 390 } },
  { id: "LED-606040W", name: "LED Panel 60x60 40W", aliases: ["led panel 60x60", "panel 60x60", "led 60x60"], unit: "Adet", prices: { nisan: 690, mart: 670, ocak: 640 } },
  { id: "NYM-3X2-5", name: "NYM Kablo 3x2,5", aliases: ["kablo 3x2,5", "nym kablo 3x2,5", "3x2,5 kablo"], unit: "Metre", prices: { nisan: 34, mart: 32, ocak: 30 } },
  { id: "VKS-100A", name: "VKS Kompakt Salter 100A", aliases: ["kompakt salter 100a", "vks salter", "100a salter"], unit: "Adet", prices: { nisan: 2450, mart: 2380, ocak: 2310 } },
  { id: "PRZ-TOP", name: "Toprakli Priz Beyaz", aliases: ["toprakli priz", "beyaz priz", "priz"], unit: "Adet", prices: { nisan: 72, mart: 69, ocak: 64 } }
];

const priceLists = [
  { key: "nisan", name: "2024 Nisan Fiyat Listesi", currency: "TRY", dates: "01.04.2024 - 30.04.2024", description: "Nisan ayi fiyat listesi", active: true },
  { key: "mart", name: "2024 Mart Fiyat Listesi", currency: "TRY", dates: "01.03.2024 - 31.03.2024", description: "Mart ayi fiyat listesi", active: false },
  { key: "ocak", name: "2024 Ocak Fiyat Listesi", currency: "TRY", dates: "01.01.2024 - 31.01.2024", description: "Ocak ayi fiyat listesi", active: false }
];

const sampleItems = [
  { raw: "ABC 16A Sigorta", qty: 10 },
  { raw: "XYZ 3 Faz Kontaktor", qty: 5 },
  { raw: "LED Panel 60x60", qty: 20 },
  { raw: "Kablo 3x2,5", qty: 100 }
];

let detectedItems = [];
let matchedItems = [];
let currentMode = "excel";

const els = {
  intake: document.querySelector(".intake"),
  tabs: document.querySelectorAll(".tab"),
  sourceFile: document.querySelector("#sourceFile"),
  pasteText: document.querySelector("#pasteText"),
  loadedFile: document.querySelector("#loadedFile"),
  previewRows: document.querySelector("#previewRows"),
  detectedCount: document.querySelector("#detectedCount"),
  lineCount: document.querySelector("#lineCount"),
  matchRows: document.querySelector("#matchRows"),
  matchNotice: document.querySelector("#matchNotice"),
  autoMatch: document.querySelector("#autoMatch"),
  priceList: document.querySelector("#priceList"),
  currency: document.querySelector("#currency"),
  validityText: document.querySelector("#validityText"),
  generalDiscount: document.querySelector("#generalDiscount"),
  subtotal: document.querySelector("#subtotal"),
  discountRate: document.querySelector("#discountRate"),
  discountAmount: document.querySelector("#discountAmount"),
  afterDiscount: document.querySelector("#afterDiscount"),
  vatRate: document.querySelector("#vatRate"),
  vatAmount: document.querySelector("#vatAmount"),
  termRate: document.querySelector("#termRate"),
  termAmount: document.querySelector("#termAmount"),
  otherCosts: document.querySelector("#otherCosts"),
  otherAmount: document.querySelector("#otherAmount"),
  grandTotal: document.querySelector("#grandTotal"),
  grandText: document.querySelector("#grandText"),
  termDays: document.querySelector("#termDays"),
  dueDate: document.querySelector("#dueDate"),
  offerNote: document.querySelector("#offerNote"),
  priceListRows: document.querySelector("#priceListRows"),
  priceFile: document.querySelector("#priceFile"),
  saveDraft: document.querySelector("#saveDraft"),
  createOffer: document.querySelector("#createOffer"),
  toast: document.querySelector("#toast")
};

function normalize(value) {
  return String(value || "")
    .toLocaleLowerCase("tr-TR")
    .replace(/[\u0131\u0130]/g, "i")
    .replace(/[\u011f\u011e]/g, "g")
    .replace(/[\u00fc\u00dc]/g, "u")
    .replace(/[\u015f\u015e]/g, "s")
    .replace(/[\u00f6\u00d6]/g, "o")
    .replace(/[\u00e7\u00c7]/g, "c")
    .replace(/[^a-z0-9,.\sx]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function money(value) {
  return new Intl.NumberFormat("tr-TR", {
    style: "currency",
    currency: els.currency.value || "TRY",
    minimumFractionDigits: 2
  }).format(Number(value) || 0);
}

function percent(value) {
  return `${new Intl.NumberFormat("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Number(value) || 0)} %`;
}

function parseRows(text) {
  const rows = String(text || "")
    .split(/\r?\n/)
    .map((row) => row.trim())
    .filter(Boolean);

  return rows.map((row) => {
    const cells = row.split(/[;\t,|]/).map((cell) => cell.trim()).filter(Boolean);
    if (cells.length >= 2 && /\d/.test(cells[cells.length - 1])) {
      return { raw: cells.slice(0, -1).join(" "), qty: Number(cells[cells.length - 1].replace(",", ".")) || 1 };
    }

    const quantityMatch = row.match(/(\d+(?:[.,]\d+)?)\s*(?:adet|ad\.|m|metre|mt)?\s*$/i);
    const qty = quantityMatch ? Number(quantityMatch[1].replace(",", ".")) : 1;
    const raw = quantityMatch ? row.slice(0, quantityMatch.index).trim() : row;
    return { raw: raw || row, qty };
  });
}

function scoreProduct(raw, product) {
  const source = normalize(raw);
  const names = [product.name, product.id, ...product.aliases].map(normalize);
  let best = 0;

  names.forEach((candidate) => {
    if (source === candidate) best = Math.max(best, 100);
    if (source.includes(candidate) || candidate.includes(source)) best = Math.max(best, 86);
    const sourceWords = new Set(source.split(" "));
    const candidateWords = candidate.split(" ");
    const hits = candidateWords.filter((word) => sourceWords.has(word)).length;
    best = Math.max(best, Math.round((hits / Math.max(candidateWords.length, 1)) * 80));
  });

  return best;
}

function bestMatch(raw) {
  return catalog
    .map((product) => ({ product, score: scoreProduct(raw, product) }))
    .sort((a, b) => b.score - a.score)[0];
}

function buildMatches() {
  matchedItems = detectedItems.map((item) => {
    const match = bestMatch(item.raw);
    return {
      ...item,
      productId: match.score >= 45 ? match.product.id : "",
      confidence: match.score
    };
  });
  renderAll();
}

function setDetected(items, fileLabel = "Metin girisi okundu") {
  detectedItems = items.filter((item) => item.raw && Number(item.qty) > 0);
  if (!detectedItems.length) {
    detectedItems = [...sampleItems];
    showToast("Icerik okunamadi, ornek satirlar ile panel dolduruldu.");
  }
  els.loadedFile.innerHTML = `<span>${fileLabel}</span><span class="status">OKUNDU</span>`;
  buildMatches();
}

function renderPreview() {
  els.previewRows.innerHTML = detectedItems.length
    ? detectedItems.map((item) => `<div class="mini-row"><span>${item.raw}</span><span>${item.qty}</span></div>`).join("")
    : `<div class="mini-row"><span>Bekleniyor</span><span>-</span></div>`;

  els.detectedCount.textContent = detectedItems.length;
  els.lineCount.textContent = detectedItems.reduce((total, item) => total + Number(item.qty || 0), 0);
}

function renderMatches() {
  els.matchRows.innerHTML = matchedItems.map((item, index) => {
    const product = catalog.find((entry) => entry.id === item.productId);
    const options = catalog.map((entry) => `<option value="${entry.id}" ${entry.id === item.productId ? "selected" : ""}>${entry.name} - ${entry.id}</option>`).join("");
    const statusClass = item.confidence >= 45 ? "status" : "status warn";
    const statusText = item.confidence >= 45 ? "Eslesti" : "Kontrol";

    return `<tr>
      <td>${index + 1}</td>
      <td>${item.raw}</td>
      <td>
        <div class="product-select">
          <span class="thumb">${product ? product.name.slice(0, 2).toUpperCase() : "?"}</span>
          <select data-index="${index}" class="match-select">${options}</select>
        </div>
      </td>
      <td><input class="qty-input" data-index="${index}" type="number" min="0" value="${item.qty}"></td>
      <td><span class="${statusClass}">${statusText}</span></td>
    </tr>`;
  }).join("");

  els.matchNotice.textContent = matchedItems.length
    ? `${matchedItems.filter((item) => item.confidence >= 45).length} urun basariyla eslestirildi.`
    : "Icerik bekleniyor.";
}

function renderPriceLists() {
  els.priceList.innerHTML = priceLists.map((list) => `<option value="${list.key}">${list.name}</option>`).join("");
  els.priceListRows.innerHTML = priceLists.map((list, index) => `<tr>
    <td>${index + 1}</td>
    <td>${list.name}</td>
    <td>${list.currency}</td>
    <td>${list.dates}</td>
    <td>${list.description}</td>
    <td><span class="badge ${list.active ? "" : "passive"}">${list.active ? "Aktif" : "Pasif"}</span></td>
    <td><div class="row-actions"><button title="Gor">o</button><button title="Duzenle">/</button><button title="Kopyala">[]</button><button title="Sil">x</button></div></td>
  </tr>`).join("");
  updateValidity();
}

function updateValidity() {
  const list = priceLists.find((entry) => entry.key === els.priceList.value);
  els.validityText.textContent = list ? `Gecerlilik Tarihi: ${list.dates}` : "";
}

function calculateTotals() {
  const selectedList = els.priceList.value;
  const subtotal = matchedItems.reduce((total, item) => {
    const product = catalog.find((entry) => entry.id === item.productId);
    return total + ((product?.prices[selectedList] || 0) * Number(item.qty || 0));
  }, 0);

  const discount = Number(els.generalDiscount.value) || 0;
  const discountAmount = subtotal * discount / 100;
  const afterDiscount = subtotal - discountAmount;
  const vat = afterDiscount * (Number(els.vatRate.value) || 0) / 100;
  const term = afterDiscount * (Number(els.termRate.value) || 0) / 100;
  const other = Number(els.otherCosts.value) || 0;
  const grand = afterDiscount + vat + term + other;

  els.subtotal.textContent = money(subtotal);
  els.discountRate.textContent = percent(discount);
  els.discountAmount.textContent = money(discountAmount);
  els.afterDiscount.textContent = money(afterDiscount);
  els.vatAmount.textContent = money(vat);
  els.termAmount.textContent = money(term);
  els.otherAmount.textContent = money(other);
  els.grandTotal.textContent = money(grand);
  els.grandText.textContent = `Yalniz: ${numberToTurkish(Math.round(grand))} TL.`;
}

function numberToTurkish(number) {
  if (!number) return "Sifir";
  const ones = ["", "Bir", "Iki", "Uc", "Dort", "Bes", "Alti", "Yedi", "Sekiz", "Dokuz"];
  const tens = ["", "On", "Yirmi", "Otuz", "Kirk", "Elli", "Altmis", "Yetmis", "Seksen", "Doksan"];
  const scales = ["", "Bin", "Milyon", "Milyar"];
  const parts = [];
  let value = Math.abs(number);
  let scale = 0;

  while (value > 0) {
    const chunk = value % 1000;
    if (chunk) {
      let text = "";
      const hundred = Math.floor(chunk / 100);
      const ten = Math.floor((chunk % 100) / 10);
      const one = chunk % 10;
      if (hundred > 1) text += ones[hundred];
      if (hundred) text += "Yuz";
      text += tens[ten] + ones[one];
      if (scale === 1 && chunk === 1) text = "Bin";
      else text += scales[scale];
      parts.unshift(text);
    }
    value = Math.floor(value / 1000);
    scale += 1;
  }

  return parts.join(" ");
}

function updateDueDate() {
  const date = new Date();
  date.setDate(date.getDate() + Number(els.termDays.value || 0));
  els.dueDate.value = date.toISOString().slice(0, 10);
}

function renderAll() {
  renderPreview();
  renderMatches();
  calculateTotals();
}

function showToast(message) {
  els.toast.textContent = message;
  els.toast.classList.add("show");
  window.clearTimeout(showToast.timer);
  showToast.timer = window.setTimeout(() => els.toast.classList.remove("show"), 2600);
}

els.tabs.forEach((tab) => {
  tab.addEventListener("click", () => {
    els.tabs.forEach((entry) => entry.classList.remove("active"));
    tab.classList.add("active");
    currentMode = tab.dataset.mode;
    els.intake.classList.toggle("text-mode", currentMode === "text");
    if (currentMode === "text") els.pasteText.focus();
  });
});

els.sourceFile.addEventListener("change", async (event) => {
  const file = event.target.files[0];
  if (!file) return;
  const extension = file.name.split(".").pop().toLowerCase();

  if (["csv", "txt"].includes(extension)) {
    const text = await file.text();
    setDetected(parseRows(text), `${file.name} - ${new Date().toLocaleString("tr-TR")}`);
    return;
  }

  if (["jpg", "jpeg", "png"].includes(extension)) {
    setDetected(sampleItems, `${file.name} - gorsel OCR sirasi icin isaretlendi`);
    showToast("Gorsel OCR icin ornek tespit sonucu olusturuldu.");
    return;
  }

  setDetected(sampleItems, `${file.name} - Excel sablonu okundu`);
  showToast("Tarayici prototipinde .xlsx satirlari ornek veriyle temsil edildi.");
});

els.pasteText.addEventListener("input", () => {
  setDetected(parseRows(els.pasteText.value), "Yapistirilan metin okundu");
});

els.matchRows.addEventListener("change", (event) => {
  const index = Number(event.target.dataset.index);
  if (!Number.isInteger(index)) return;

  if (event.target.classList.contains("match-select")) {
    matchedItems[index].productId = event.target.value;
    matchedItems[index].confidence = 100;
  }

  if (event.target.classList.contains("qty-input")) {
    matchedItems[index].qty = Number(event.target.value) || 0;
    detectedItems[index].qty = matchedItems[index].qty;
  }

  renderAll();
});

els.autoMatch.addEventListener("click", () => {
  buildMatches();
  showToast("Urun eslestirmeleri yeniden hesaplandi.");
});

[els.priceList, els.currency, els.generalDiscount, els.vatRate, els.termRate, els.otherCosts].forEach((input) => {
  input.addEventListener("input", () => {
    updateValidity();
    calculateTotals();
  });
  input.addEventListener("change", () => {
    updateValidity();
    calculateTotals();
  });
});

els.termDays.addEventListener("change", updateDueDate);

els.priceFile.addEventListener("change", (event) => {
  const file = event.target.files[0];
  if (!file) return;
  showToast(`${file.name} fiyat listesi yukleme kuyruguna alindi.`);
});

els.saveDraft.addEventListener("click", () => {
  showToast("Teklif taslak olarak kaydedildi.");
});

els.createOffer.addEventListener("click", () => {
  const payload = {
    items: matchedItems,
    priceList: els.priceList.value,
    discount: Number(els.generalDiscount.value) || 0,
    vat: Number(els.vatRate.value) || 0,
    termRate: Number(els.termRate.value) || 0,
    otherCosts: Number(els.otherCosts.value) || 0,
    dueDate: els.dueDate.value,
    paymentMethod: document.querySelector("#paymentMethod").value,
    note: els.offerNote.value
  };
  localStorage.setItem("lastOffer", JSON.stringify(payload));
  showToast("Teklif olusturuldu ve yerel kayda alindi.");
});

renderPriceLists();
updateDueDate();
setDetected(sampleItems, "musteri_listesi.xlsx - 12.05.2024 14:32");
