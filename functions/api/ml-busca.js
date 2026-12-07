export async function onRequestGet(context) {
  const url = new URL(context.request.url);
  const q = url.searchParams.get("q") || "ofertas";

  const headers = {
    "User-Agent": "Mozilla/5.0 (compatible; WhatsApp/2.23.20.0; +http://www.whatsapp.com/faq/pt/android/28000012)",
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
    "Accept-Language": "pt-BR,pt;q=0.9"
  };

  try {
    // 1. Descobre URLs reais de produtos ML indexados via Bing / DuckDuckGo
    const searchUrls = [
      `https://www.bing.com/search?q=${encodeURIComponent("site:produto.mercadolivre.com.br " + q)}`,
      `https://html.duckduckgo.com/html/?q=${encodeURIComponent("site:produto.mercadolivre.com.br " + q)}`
    ];

    let mlbIds = [];
    for (const sUrl of searchUrls) {
      if (mlbIds.length >= 5) break;
      try {
        const res = await fetch(sUrl, { headers });
        const html = await res.text();
        const found = [...html.matchAll(/MLB-?(\d{7,14})/gi)].map(m => m[1]);
        mlbIds = [...new Set([...mlbIds, ...found])];
      } catch (e) {}
    }

    // 2. Abre o produto como preview do WhatsApp (leitura de OpenGraph liberada pelo ML)
    const shuffled = mlbIds.slice(0, 15).sort(() => Math.random() - 0.5);
    for (const digits of shuffled.slice(0, 6)) {
      const prodUrl = `https://produto.mercadolivre.com.br/MLB-${digits}`;
      const pRes = await fetch(prodUrl, { headers });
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
          source: "opengraph",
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
