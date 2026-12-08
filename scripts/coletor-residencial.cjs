const { chromium } = require("playwright");
const fs = require("fs");
const path = require("path");

const URLS = [
  "https://www.mercadolivre.com.br/mais-vendidos#menu=categories",
  "https://lista.mercadolivre.com.br/controle-dualsense-ps5#D[A:controle%20dualsense%20ps5]&orders=sold_quantity_desc",
  "https://lista.mercadolivre.com.br/headset-gamer#D[A:headset%20gamer]&orders=sold_quantity_desc",
  "https://lista.mercadolivre.com.br/mouse-sem-fio#D[A:mouse%20sem%20fio]&orders=sold_quantity_desc",
  "https://lista.mercadolivre.com.br/ssd-nvme#D[A:ssd%20nvme]&orders=sold_quantity_desc",
  "https://lista.mercadolivre.com.br/carregador-usb-c-turbo#D[A:carregador%20usb%20c%20turbo]&orders=sold_quantity_desc",
  "https://lista.mercadolivre.com.br/power-bank#D[A:power%20bank]&orders=sold_quantity_desc",
  "https://lista.mercadolivre.com.br/iphone#D[A:iphone]&orders=sold_quantity_desc",
  "https://lista.mercadolivre.com.br/fralda-descartavel#D[A:fralda%20descartavel]&orders=sold_quantity_desc",
  "https://lista.mercadolivre.com.br/air-fryer#D[A:air%20fryer]&orders=sold_quantity_desc",
  "https://lista.mercadolivre.com.br/parafusadeira#D[A:parafusadeira]&orders=sold_quantity_desc"
];

(async () => {
  const userDataDir = "C:\\Temp\\pw-pegatudo";
  fs.mkdirSync(userDataDir, { recursive: true });
  const ctx = await chromium.launchPersistentContext(userDataDir, {
    headless: false,
    args: ["--disable-blink-features=AutomationControlled"]
  });
  const p = ctx.pages()[0] || await ctx.newPage();
  const todos = [];
  const escolhidas = [
    URLS[0],
    URLS[1 + Math.floor(Math.random() * (URLS.length - 1))],
    URLS[1 + Math.floor(Math.random() * (URLS.length - 1))]
  ];

  for (const alvo of [...new Set(escolhidas)]) {
    console.log("Lendo:", alvo);
    try {
      await p.goto(alvo, { waitUntil: "domcontentloaded", timeout: 45000 });
      await p.waitForTimeout(3500);
      for (let i = 0; i < 4; i++) {
        await p.evaluate(() => window.scrollBy(0, 900));
        await p.waitForTimeout(800);
      }
      const itens = await p.evaluate(() => {
        const out = [];
        const seen = new Set();
        for (const a of document.querySelectorAll("a[href]")) {
          const h = a.href.split("#")[0].split("?")[0];
          const m = h.match(/MLB-?(\d{7,14})/i);
          if (!m || seen.has(m[1])) continue;
          let box = a.closest("li, article, .ui-search-result, .poly-card") || a.parentElement;
          for (let k = 0; k < 4 && box; k++) {
            if (box.querySelector("img") && /R\$/i.test(box.innerText || "")) break;
            box = box.parentElement;
          }
          const img = box ? box.querySelector("img") : null;
          const src = img ? (img.getAttribute("data-src") || img.currentSrc || img.src || "") : "";
          const tit = (a.getAttribute("title") || img?.getAttribute("alt") || box?.querySelector("h2,h3,p")?.textContent || a.textContent || "").replace(/\s+/g, " ").trim();
          const rawTxt = (box?.innerText || "").replace(/\s+/g, " ");
          const pm = rawTxt.match(/R\$\s*([\d.]+)(?:\s*(\d{2})|,(\d{2}))?/i);
          const reais = pm ? pm[1].replace(/\./g, "") : "0";
          const cent = pm ? (pm[2] || pm[3] || "00") : "00";
          const preco = Number(`${reais}.${cent}`);
          if (src.startsWith("http") && !src.includes("data:image") && !/\.svg(\?|$)/i.test(src) && tit.length > 8 && preco >= 15) {
            seen.add(m[1]);
            out.push({
              id: "ML-" + m[1],
              loja: "mercadolivre",
              titulo: tit.slice(0, 120),
              preco,
              precoAntigo: 0,
              imagem: src,
              linkAfiliado: h + "?matt_tool=45230315&matt_word=vitrine_site",
              criadoEm: new Date().toISOString()
            });
          }
          if (out.length >= 10) break;
        }
        return out;
      });
      console.log(" -> Itens:", itens.length);
      todos.push(...itens);
    } catch (e) {
      console.log(" -> Aviso:", e.message);
    }
  }

  await ctx.close();
  console.log("Total coletado:", todos.length);
  if (todos.length > 0) {
    const arq = path.join(process.cwd(), "ofertas.json");
    const raw = JSON.parse(fs.readFileSync(arq, "utf8"));
    const arr = Array.isArray(raw) ? raw : (raw.ofertas || []);
    const map = new Map(arr.map(x => [x.id, x]));
    for (const x of todos) map.set(x.id, x);
    fs.writeFileSync(arq, JSON.stringify(Array.from(map.values()).slice(0, 120), null, 2));
  }
})();
