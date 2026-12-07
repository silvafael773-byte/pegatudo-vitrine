export async function onRequestGet(context) {
  const url = new URL(context.request.url);
  const q = (url.searchParams.get("q") || "ofertas").trim();

  const headers = {
    "User-Agent": "Mozilla/5.0 (compatible; WhatsApp/2.23.20.0; +http://www.whatsapp.com/faq/pt/android/28000012)",
    "Accept": "text/html,application/json;q=0.9,*/*;q=0.8",
    "Accept-Language": "pt-BR,pt;q=0.9"
  };

  try {
    let mlbIds = [];

    // 1. Descobre IDs via Google News RSS (aberto e indexado por termo)
    try {
      const rssUrl = `https://news.google.com/rss/search?q=${encodeURIComponent("site:produto.mercadolivre.com.br " + q)}&hl=pt-BR&gl=BR&ceid=BR:pt-419`;
      const rssRes = await fetch(rssUrl, { headers: { "User-Agent": "Mozilla/5.0" } });
      const rssXml = await rssRes.text();
      mlbIds.push(...[...rssXml.matchAll(/MLB-?(\d{7,14})/gi)].map(m => m[1]));
    } catch (e) {}

    // 2. Descobre IDs via API de Highlights (Mais Vendidos) por categoria
    const cats = ["MLB1051", "MLB1648", "MLB5726", "MLB1000", "MLB1276", "MLB1574", "MLB1144"];
    const cat = cats[Math.floor(Math.random() * cats.length)];
    try {
      const hiRes = await fetch(`https://api.mercadolibre.com/highlights/MLB/category/${cat}`, { headers: { "Accept": "application/json" } });
      if (hiRes.ok) {
        const hi = await hiRes.json();
        for (const c of (hi?.content || [])) {
          if (c?.id && /^MLB\d+$/i.test(c.id)) mlbIds.push(c.id.replace(/\D/g, ""));
        }
      }
    } catch (e) {}

    mlbIds = [...new Set(mlbIds)].sort(() => Math.random() - 0.5);

    for (const digits of mlbIds.slice(0, 8)) {
      const prodUrl = `https://produto.mercadolivre.com.br/MLB-${digits}`;
      const pRes = await fetch(prodUrl, { headers });
      if (!pRes.ok) continue;
      const pHtml = await pRes.text();
      if (/pausada|pausado|sem estoque|verify\/traffic/i.test(pHtml)) continue;

      const ogTitle = pHtml.match(/property=["']og:title["']\s+content=["']([^"']+)["']/i)?.[1]
        || pHtml.match(/content=["']([^"']+)["']\s+property=["']og:title["']/i)?.[1] || "";
      const ogImg = pHtml.match(/property=["']og:image["']\s+content=["']([^"']+)["']/i)?.[1]
        || pHtml.match(/content=["']([^"']+)["']\s+property=["']og:image["']/i)?.[1] || "";
      const priceRaw = pHtml.match(/property=["']product:price:amount["']\s+content=["']([^"']+)["']/i)?.[1]
        || pHtml.match(/content=["']([^"']+)["']\s+property=["']product:price:amount["']/i)?.[1]
        || pHtml.match(/"price":\s*(\d+(?:\.\d+)?)/i)?.[1] || "0";

      const titulo = ogTitle.replace(/\s*\|\s*MercadoLivre.*$/i, "").replace(/&amp;/g, "&").trim();
      const preco = Number(String(priceRaw).replace(",", "."));
      if (titulo && preco > 0 && ogImg) {
        const idVitrine = `ML-${digits}`;
        return Response.json({
          ok: true,
          item: {
            id: idVitrine,
            titulo,
            preco,
            precoAntigo: 0,
            imagem: ogImg.replace(/^http:/, "https:").replace(/-[A-Z]\.(jpg|webp)$/i, "-O.$1"),
            linkAfiliado: `${prodUrl}?matt_tool=45230315&matt_word=vitrine_site`,
            linkVitrine: `https://pegatudo-vitrine.pages.dev/go?id=${idVitrine}`
          }
        });
      }
    }

    return Response.json({ ok: false, motivo: "sem_item_valido", idsTestados: mlbIds.length });
  } catch (err) {
    return Response.json({ ok: false, error: String(err) }, { status: 500 });
  }
}
