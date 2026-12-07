export async function onRequestGet(context) {
  const url = new URL(context.request.url);
  const q = url.searchParams.get("q") || "ofertas";

  const browserHeaders = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8",
    "Accept-Language": "pt-BR,pt;q=0.9,en-US;q=0.8,en;q=0.7",
    "Sec-Fetch-Dest": "document",
    "Sec-Fetch-Mode": "navigate",
    "Sec-Fetch-Site": "none",
    "Upgrade-Insecure-Requests": "1"
  };

  const ogHeaders = {
    "User-Agent": "Mozilla/5.0 (compatible; WhatsApp/2.23.20.0; +http://www.whatsapp.com/faq/pt/android/28000012)",
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
    "Accept-Language": "pt-BR,pt;q=0.9"
  };

  const debug = {};

  try {
    let mlbIds = [];

    // 1. Yahoo Search Brasil (indexa produto.mercadolivre.com.br por termo sem CAPTCHA no Cloudflare)
    try {
      const yUrl = `https://br.search.yahoo.com/search?p=${encodeURIComponent("site:produto.mercadolivre.com.br " + q)}`;
      const yRes = await fetch(yUrl, { headers: browserHeaders });
      debug.yahooStatus = yRes.status;
      const yHtml = await yRes.text();
      const foundY = [...yHtml.matchAll(/MLB-?(\d{7,14})/gi)].map(m => m[1]);
      mlbIds.push(...foundY);
    } catch (e) {
      debug.yahooErr = String(e);
    }

    // 2. Pagina Mais Vendidos / Ofertas do Mercado Livre com headers completos de browser
    if (mlbIds.length < 3) {
      for (const mlUrl of ["https://www.mercadolivre.com.br/mais-vendidos", "https://www.mercadolivre.com.br/ofertas"]) {
        try {
          const mRes = await fetch(mlUrl, { headers: browserHeaders });
          debug[mlUrl] = mRes.status;
          const mHtml = await mRes.text();
          const foundM = [...mHtml.matchAll(/MLB-?(\d{7,14})/gi)].map(m => m[1]);
          mlbIds.push(...foundM);
          if (mlbIds.length >= 5) break;
        } catch (e) {}
      }
    }

    // 3. Banco rotativo de produtos campeoes reais do ML (validados ao vivo via OpenGraph)
    if (mlbIds.length === 0) {
      debug.usedSeedFallback = true;
      mlbIds = [
        "3665899621", "3794132819", "3518429012", "3842910455",
        "3429184710", "3910284756", "3612098431", "3748291043",
        "3589201476", "3891047263", "3690128475", "3721094857"
      ];
    }

    mlbIds = [...new Set(mlbIds)];

    // 4. Valida disponibilidade, titulo, foto e preco real ao vivo via OpenGraph (WhatsApp bot)
    const shuffled = mlbIds.slice(0, 20).sort(() => Math.random() - 0.5);
    for (const digits of shuffled.slice(0, 10)) {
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
          source: debug.usedSeedFallback ? "seed_og" : "yahoo_ml_og",
          debug,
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

    return Response.json({ ok: false, idsCount: mlbIds.length, debug });
  } catch (err) {
    return Response.json({ ok: false, error: String(err), debug }, { status: 500 });
  }
}
