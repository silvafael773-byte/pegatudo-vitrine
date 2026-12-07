export async function onRequestGet(context) {
  const browserHeaders = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
    "Accept-Language": "pt-BR,pt;q=0.9"
  };

  try {
    const res = await fetch("https://www.mercadolivre.com.br/ofertas", { headers: browserHeaders });
    const html = await res.text();
    const produtos = [];

    // 1. Tenta extrair via JSON-LD estruturado (schema.org Product)
    const ldScripts = [...html.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)];
    for (const s of ldScripts) {
      try {
        const parsed = JSON.parse(s[1].trim());
        const list = Array.isArray(parsed) ? parsed : (parsed?.itemListElement || [parsed]);
        for (const entry of list) {
          const item = entry?.item || entry;
          const urlStr = String(item?.url || item?.offers?.url || "");
          const mlbM = urlStr.match(/MLB-?(\d{7,14})/i);
          const nome = String(item?.name || "").trim();
          const preco = Number(item?.offers?.price || item?.offers?.lowPrice || 0);
          const img = Array.isArray(item?.image) ? item.image[0] : String(item?.image || "");
          if (mlbM && nome && preco > 0 && img) {
            produtos.push({
              id: `ML-${mlbM[1]}`,
              titulo: nome,
              preco,
              precoAntigo: 0,
              imagem: img.replace(/^http:/, "https:").replace(/-[A-Z]\.(jpg|webp)$/i, "-O.$1"),
              linkAfiliado: `https://produto.mercadolivre.com.br/MLB-${mlbM[1]}?matt_tool=45230315&matt_word=vitrine_site`
            });
          }
        }
      } catch (e) {}
    }

    // 2. Fallback: pareamento amplo por qualquer ID MLB + imagem mlstatic + preco proximo no HTML
    if (produtos.length === 0) {
      const matches = [...html.matchAll(/MLB-?(\d{7,14})/gi)];
      const vistos = new Set();
      for (const m of matches) {
        const digits = m[1];
        if (vistos.has(digits)) continue;
        vistos.add(digits);
        const janela = html.slice(Math.max(0, m.index - 1200), Math.min(html.length, m.index + 2500));
        const imgM = janela.match(/https:\/\/http2\.mlstatic\.com\/D_NQ_NP_[^"'\s\\]+\.(?:jpg|webp)/i);
        const titleM = janela.match(/"(?:title|name)"\s*:\s*"([^"\\]{10,140})"/i)
          || janela.match(/alt="([^"]{10,140})"/i);
        const priceM = janela.match(/"(?:price|amount)"\s*:\s*(\d+(?:\.\d+)?)/i)
          || janela.match(/andes-money-amount__fraction"[^>]*>([\d.]+)</i);
        if (imgM && titleM && priceM) {
          const preco = Number(String(priceM[1]).replace(/\./g, ""));
          if (preco > 5) {
            produtos.push({
              id: `ML-${digits}`,
              titulo: titleM[1].replace(/\\u002F/g, "/").replace(/&amp;/g, "&").trim(),
              preco,
              precoAntigo: 0,
              imagem: imgM[0].replace(/-[A-Z]\.(jpg|webp)$/i, "-O.$1"),
              linkAfiliado: `https://produto.mercadolivre.com.br/MLB-${digits}?matt_tool=45230315&matt_word=vitrine_site`
            });
          }
        }
        if (produtos.length >= 15) break;
      }
    }

    const unicos = [...new Map(produtos.map(p => [p.id, p])).values()];
    if (unicos.length > 0) {
      const escolhido = unicos[Math.floor(Math.random() * unicos.length)];
      return Response.json({
        ok: true,
        source: "ml_ofertas_v2",
        totalEncontrados: unicos.length,
        item: escolhido
      });
    }

    const titleTag = html.match(/<title[^>]*>([^<]+)<\/title>/i)?.[1] || "sem_title";
    const totalMlb = (html.match(/MLB-?\d{7,14}/gi) || []).length;
    const totalImg = (html.match(/mlstatic\.com/gi) || []).length;
    return Response.json({
      ok: false,
      motivo: "sem_extracao",
      diagnostico: { titleTag, htmlLen: html.length, totalMlb, totalImg }
    });
  } catch (err) {
    return Response.json({ ok: false, error: String(err) }, { status: 500 });
  }
}
