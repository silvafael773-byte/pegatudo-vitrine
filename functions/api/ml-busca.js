export async function onRequestGet(context) {
  const url = new URL(context.request.url);
  const lojaFiltro = (url.searchParams.get("loja") || "").toLowerCase();

  const parseSafe = async (res, fallback) => {
    try {
      if (!res || !res.ok) return fallback;
      const txt = (await res.text()).replace(/^\uFEFF/, "").replace(/,\s*([\]}])/g, "$1");
      return JSON.parse(txt);
    } catch (e) {
      return fallback;
    }
  };

  try {
    const [vitRes, catRes] = await Promise.all([
      fetch("https://raw.githubusercontent.com/silvafael773-byte/pegatudo-vitrine/main/ofertas.json", { headers: { "User-Agent": "PegaTudo/2.2" } }),
      fetch("https://raw.githubusercontent.com/silvafael773-byte/pegatudo-vitrine/main/data/catalogo-lojas.json", { headers: { "User-Agent": "PegaTudo/2.2" } })
    ]);

    const vitRaw = await parseSafe(vitRes, []);
    const listaVitrine = Array.isArray(vitRaw)
      ? vitRaw
      : (vitRaw?.ofertas || vitRaw?.items || vitRaw?.produtos || Object.values(vitRaw || {}).find(Array.isArray) || []);

    const catLojas = await parseSafe(catRes, {});
    const extras = [
      ...(catLojas.mercadolivre || []).map(x => ({ ...x, loja: "mercadolivre" })),
      ...(catLojas.amazon || []).map(x => ({ ...x, loja: "amazon" })),
      ...(catLojas.magalu || []).map(x => ({ ...x, loja: "magalu" }))
    ];

    const normalizadas = [...listaVitrine, ...extras].map((o, idx) => {
      if (!o || typeof o !== "object") return null;
      const titulo = String(o.titulo || o.title || o.nome || o.name || "").trim();
      const preco = Number(o.preco ?? o.price ?? o.valor ?? 0);
      const precoAntigo = Number(o.precoAntigo ?? o.oldPrice ?? o.original_price ?? 0);
      const imagem = String(o.imagem || o.image || o.foto || o.thumbnail || "").trim();
      const linkAfiliado = String(o.linkAfiliado || o.link || o.url || o.affiliateLink || "").trim();
      const id = String(o.id || `OF-${idx + 1}`).trim();
      const loja = String(o.loja || o.store || "shopee").toLowerCase().trim();
      return { ...o, id, titulo, preco, precoAntigo, imagem, linkAfiliado, loja };
    }).filter(o => o && o.titulo && o.preco > 0 && o.imagem.startsWith("http"));

    let candidatas = normalizadas;
    if (lojaFiltro) {
      const f = candidatas.filter(o => o.loja === lojaFiltro);
      if (f.length > 0) candidatas = f;
    }

    const embaralhadas = candidatas.sort(() => Math.random() - 0.5);
    for (const item of embaralhadas.slice(0, 10)) {
      try {
        const imgCheck = await fetch(item.imagem, {
          method: "GET",
          headers: { "User-Agent": "Mozilla/5.0", "Range": "bytes=0-1024" }
        });
        const ctype = imgCheck.headers.get("content-type") || "";
        if (imgCheck.ok && (ctype.startsWith("image/") || /\.(jpg|jpeg|png|webp)(\?|$)/i.test(item.imagem))) {
          return Response.json({
            ok: true,
            totalVitrine: normalizadas.length,
            item: {
              ...item,
              linkVitrine: `https://pegatudo-vitrine.pages.dev/go?id=${encodeURIComponent(item.id)}`
            }
          });
        }
      } catch (e) {}
    }

    return Response.json({
      ok: false,
      motivo: "nenhuma_oferta_com_imagem_valida",
      totalVitrine: normalizadas.length
    });
  } catch (err) {
    return Response.json({ ok: false, error: String(err) }, { status: 500 });
  }
}
