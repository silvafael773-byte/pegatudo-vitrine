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
        const stop = new Set(["para", "com", "sem", "ano", "anos", "digital", "kit", "preto", "branco", "azul", "original", "novo", "nova", "de", "da", "do", "das", "dos", "em", "por", "e", "ou", "a", "o", "as", "os", "um", "uma"]);
        const norm = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9\s]/g, " ");

        for (const a of document.querySelectorAll("a[href]")) {
          const h = a.href.split("#")[0].split("?")[0];
          const m = h.match(/MLB-?(\d{7,14})/i);
          if (!m || seen.has(m[1])) continue;

          // Sobe apenas até o card individual do produto, bloqueando containers com múltiplos MLB distintos
          let box = a.closest("li, article, .ui-search-result, .poly-card, .andes-card") || a.parentElement;
          for (let k = 0; k < 3 && box && box.parentElement; k++) {
            const idsNoBox = new Set(
              Array.from(box.querySelectorAll("a[href]"))
                .map(el => (el.href.match(/MLB-?(\d{7,14})/i) || [])[1])
                .filter(Boolean)
            );
            if (idsNoBox.size > 1) {
              box = null;
              break;
            }
            if (box.querySelector("img") && /R\$/i.test(box.innerText || "")) break;
            const parentIds = new Set(
              Array.from(box.parentElement.querySelectorAll("a[href]"))
                .map(el => (el.href.match(/MLB-?(\d{7,14})/i) || [])[1])
                .filter(Boolean)
            );
            if (parentIds.size > 1) break;
            box = box.parentElement;
          }
          if (!box) continue;

          const img = box.querySelector("img");
          const src = img ? (img.getAttribute("data-src") || img.currentSrc || img.src || "") : "";
          const tit = (
            a.getAttribute("title") ||
            box.querySelector("h2, h3, .poly-component__title")?.textContent ||
            img?.getAttribute("alt") ||
            a.textContent ||
            ""
          ).replace(/\s+/g, " ").trim();

          const rawTxt = (box.innerText || "").replace(/\s+/g, " ");
          const pm = rawTxt.match(/R\$\s*([\d.]+)(?::\s*(\d{2})|,(\d{2}))?/i);
          const reais = pm ? pm[1].replace(/\./g, "") : "0";
          const cent = pm ? (pm[2] || pm[3] || "00") : "00";
          const preco = Number(`${reais}.${cent}`);

          // Trava de segurança: garante que o título corresponde ao slug da URL do anúncio
          const slugMatch = h.toLowerCase().match(/mercadolivre\.com\.br\/([^/]+)/);
          let tituloBate = true;
          if (slugMatch) {
            const slug = norm(slugMatch[1].replace(/-/g, " "));
            const palavras = norm(tit).split(/\s+/).filter(w => w.length >= 3 && !stop.has(w) && !/^\d+$/.test(w));
            if (palavras.length > 0) {
              tituloBate = palavras.some(w => slug.includes(w));
            }
          }

          if (tituloBate && src.startsWith("http") && !src.includes("data:image") && !/\.svg(\?|$)/i.test(src) && tit.length > 8 && preco >= 15) {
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

      console.log(" -> Itens validados:", itens.length);
      todos.push(...itens);
    } catch (e) {
      console.log(" -> Aviso:", e.message);
    }
  }

  await ctx.close();
  console.log("Total coletado (100% pareado):", todos.length);
  if (todos.length > 0) {
    const arq = path.join(process.cwd(), "ofertas.json");
    const raw = JSON.parse(fs.readFileSync(arq, "utf8"));
    const arr = Array.isArray(raw) ? raw : (raw.ofertas || []);
    const map = new Map(arr.map(x => [x.id, x]));
    for (const x of todos) map.set(x.id, x);
    fs.writeFileSync(arq, JSON.stringify(Array.from(map.values()).slice(0, 120), null, 2));
  }
})();
