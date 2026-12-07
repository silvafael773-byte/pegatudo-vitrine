export async function onRequestGet(context) {
  const url = new URL(context.request.url);
  const q = url.searchParams.get("q") || "ofertas";

  const ogHeaders = {
    "User-Agent": "Mozilla/5.0 (compatible; WhatsApp/2.23.20.0; +http://www.whatsapp.com/faq/pt/android/28000012)",
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
    "Accept-Language": "pt-BR,pt;q=0.9"
  };

  try {
    let mlbIds = [];

    // 1. Descobre IDs via Google News RSS (aberto, XML limpo, nunca bloqueia Cloudflare)
    try {
      const rssUrl = `https://news.google.com/rss/search?q=${encodeURIComponent("site:mercadolivre.com.br " + q)}&hl=pt-BR&gl=BR&ceid=BR:pt-419`;
      const rssRes = await fetch(rssUrl, { headers: { "User-Agent": "Mozilla/5.0" } });
      const rssXml = await rssRes.text();
      const foundRss = [...rssXml.matchAll(/MLB-?(\d{7,14})/gi)].map(m => m[1]);
      mlbIds.push(...foundRss);
    } catch (e) {}

    // 2. Descobre IDs via API aberta de Highlights / Mais Vendidos por categoria do ML (sem OAuth)
    const categoriasML = ["MLB1051", "MLB1648", "MLB5726", "MLB1000", "MLB1276", "MLB1430", "MLB1574", "MLB1144"];
    const catAleatoria = categoriasML[Math.floor(Math.random() * categoriasML.length)];
    try {
      const hiRes = await fetch(`https://api.mercadolibre.com/highlights/MLB/category/${catAleatoria}`, {
        headers: { "User-Agent": "Mozilla/5.0", "Accept": "application/json" }
      });
      if (hiRes.ok) {
        const hiData = await hiRes.json();
        const content = Array.isArray(hiData?.content) ? hiData.content : [];
        for (const entry of content) {
          if (entry?.id && /^MLB\d+$/i.test(entry.id)) {
            mlbIds.push(entry.id.replace(/\D/g, ""));
          }
        }
      }
    } catch (e) {}

    // 3. Descobre IDs via Sitemap publico de produtos do Mercado Livre Brasil
    if (mlbIds.length < 5) {
      try {
        const smRes = await fetch("https://www.mercadolivre.com.br/sitemap.xml", { headers: ogHeaders });
        const smXml = await smRes.text();
        const subSitemaps = [...smXml.matchAll(/<loc>([^<]+products[^<]+\.xml[^<]*)<\/loc>/gi)].map(m => m[1]);
        if (subSitemaps.length > 0) {
          const pickSm = subSitemaps[Math.floor(Math.random() * Math.min(subSitemaps.length, 10))];
          const subRes = await fetch(pickSm, { headers: ogHeaders });
          const subXml = await subRes.text();
          const foundSm = [...subXml.matchAll(/MLB-?(\d{7,14})/gi)].map(m => m[1]);
          mlbIds.push(...foundSm);
        }
      } catch (e) {}
    }

    mlbIds = [...new Set(mlbIds)];

    // 4. Abre a pagina do produto como preview do WhatsApp e extrai OpenGraph
    const shuffled = mlbIds.slice(0, 25).sort(() => Math.random() - 0.5);
    for (const digits of shuffled.slice(0, 8)) {
      const prodUrl = `https://produto.mercadolivre.com.br/MLB-${digits}`;
      const pRes = await fetch(prodUrl, { headers: ogHeaders });
      if (!pRes.ok) continue;
      const pHtml = await pRes.text();
      if (/pausada|pausado|sem estoque|verify\/traffic/i.test(pHtml)) continue;

      const ogTitle = pHtml.match(/property=["']og:title["']\s+content=["']([^"']+)["']/i)?.[1]
        || pHtml.match(/content=["']([^"']+)["']\s+property=["']og:title["']/i)?.[1]
        || pHtml.match(/<h1[^>]*>([^<]+)<\/h1>/i)?.[1] || "";

      const ogImg = pHtml.match(/property=["']og:image["']\s+content=["']([^"']+)["']/i)?.[1]
        || pHtml.match(/content=["']([^"']+)["']\s+property=["']og:image["']/i)?.[1]
        || pHtml.match(/https:\/\/http2\.mlstatic\.com\/D_NQ_NP_[^"'\s]+\.(?:jpg|webp)/i)?.[0] || "";

      const priceRaw = pHtml.match(/property=["']product:price:amount["']\s+content=["']([^"']+)["']/i)?.[1]
        || pHtml.match(/content=["']([^"']+)["']\s+property=["']product:price:amount["']/i)?.[1]
        || pHtml.match(/"price":\s*(\d+(?:\.\d+)?)/i)?.[1] || "0";

      const preco = Number(String(priceRaw).replace(",", "."));
      const titulo = ogTitle.replace(/\s*\|\s*MercadoLivre.*$/i, "").replace(/&amp;/g, "&").trim();

      if (titulo && preco > 0 && ogImg) {
        return Response.json({
          ok: true,
          source: "sitemap_og",
          item: {
            id: `ML-${digits}`,
            titulo,
            preco,
            precoAntigo: 0,
            imagem: ogImg.replace(/^http:/, "https:").replace(/-[A-Z]\.(jpg|webp)$/i, "-O.$1"),
            linkAfiliado: `${prodUrl}?matt_tool=45230315&matt_word=vitrine_site`
          }
        });
      }
    }

    return Response.json({ ok: false, idsCount: mlbIds.length });
  } catch (err) {
    return Response.json({ ok: false, error: String(err) }, { status: 500 });
  }
}
