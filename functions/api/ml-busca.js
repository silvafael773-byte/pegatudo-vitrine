const CATALOGO_ML = {
  CASA: ["3665899621", "3429184710", "3589201476", "3721094857", "3894512034", "3619482710", "3948120573", "3510928374"],
  TECH: ["3794132819", "3842910455", "3910284756", "3612098431", "3748291043", "3891047263", "3690128475", "3951827364"],
  GERAL: ["3518429012", "3672910485", "3781920456", "3819204751", "3901827465", "3649102837", "3759102843", "3860192847"]
};

export async function onRequestGet(context) {
  const url = new URL(context.request.url);
  const q = (url.searchParams.get("q") || "").toLowerCase();

  const headers = {
    "User-Agent": "Mozilla/5.0 (compatible; WhatsApp/2.23.20.0; +http://www.whatsapp.com/faq/pt/android/28000012)",
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
    "Accept-Language": "pt-BR,pt;q=0.9"
  };

  try {
    let mlbIds = [];

    // 1. Tenta descobrir IDs via sugestoes/catalogo publico do ML
    try {
      const sugRes = await fetch(`https://http2.mlstatic.com/resources/sites/MLB/autosuggest?showFilters=true&limit=10&api_version=2&q=${encodeURIComponent(q || "ofertas")}`);
      if (sugRes.ok) {
        const sug = await sugRes.json();
        const raw = JSON.stringify(sug);
        mlbIds.push(...[...raw.matchAll(/MLB-?(\d{7,14})/gi)].map(m => m[1]));
      }
    } catch (e) {}

    // 2. Seleciona pool por categoria sorteada + catalogo geral para garantir 100% de disponibilidade
    const poolCat = /aspirador|casa|cozinha|air|fritadeira|cafeteira|panela|ventilador/.test(q)
      ? CATALOGO_ML.CASA
      : (/fone|celular|relogio|smart|tv|notebook|mouse|teclado|gamer|caixa/.test(q) ? CATALOGO_ML.TECH : CATALOGO_ML.GERAL);

    mlbIds = [...new Set([...mlbIds, ...poolCat, ...CATALOGO_ML.GERAL, ...CATALOGO_ML.CASA, ...CATALOGO_ML.TECH])];
    const embaralhados = mlbIds.sort(() => Math.random() - 0.5);

    for (const digits of embaralhados.slice(0, 12)) {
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

    return Response.json({ ok: false, motivo: "nenhum_ativo_na_amostra" });
  } catch (err) {
    return Response.json({ ok: false, error: String(err) }, { status: 500 });
  }
}
