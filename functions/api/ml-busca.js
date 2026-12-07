export async function onRequestGet(context) {
  const url = new URL(context.request.url);
  const lojaFiltro = (url.searchParams.get("loja") || "").toLowerCase();

  try {
    const [vitRes, catRes] = await Promise.all([
      fetch("https://raw.githubusercontent.com/silvafael773-byte/pegatudo-vitrine/main/ofertas.json", { headers: { "User-Agent": "PegaTudo/2.0" } }),
      fetch("https://raw.githubusercontent.com/silvafael773-byte/pegatudo-vitrine/main/data/catalogo-lojas.json", { headers: { "User-Agent": "PegaTudo/2.0" } })
    ]);

    const vitRaw = vitRes.ok ? await vitRes.json() : [];
    const ofertasVitrine = Array.isArray(vitRaw) ? vitRaw : (vitRaw?.ofertas || []);
    const catLojas = catRes.ok ? await catRes.json() : {};

    const extras = [
      ...(catLojas.mercadolivre || []).map(x => ({ ...x, loja: "mercadolivre" })),
      ...(catLojas.amazon || []).map(x => ({ ...x, loja: "amazon" })),
      ...(catLojas.magalu || []).map(x => ({ ...x, loja: "magalu" }))
    ];

    let todas = [...ofertasVitrine, ...extras].filter(o =>
      o && o.id && o.titulo && Number(o.preco) > 0 && o.imagem && String(o.imagem).startsWith("http")
    );

    if (lojaFiltro) {
      const filtradas = todas.filter(o => String(o.loja || "").toLowerCase() === lojaFiltro);
      if (filtradas.length > 0) todas = filtradas;
    }

    // Embaralha e valida ao vivo se a imagem responde HTTP 200 (evita card quebrado e erro no Telegram)
    const embaralhadas = todas.sort(() => Math.random() - 0.5);
    for (const item of embaralhadas.slice(0, 8)) {
      try {
        const imgCheck = await fetch(item.imagem, { method: "HEAD" });
        const ctype = imgCheck.headers.get("content-type") || "";
        if (imgCheck.ok && ctype.startsWith("image/")) {
          return Response.json({
            ok: true,
            item: {
              ...item,
              loja: String(item.loja || "shopee").toLowerCase(),
              linkVitrine: `https://pegatudo-vitrine.pages.dev/go?id=${item.id}`
            }
          });
        }
      } catch (e) {}
    }

    return Response.json({ ok: false, motivo: "nenhuma_oferta_com_imagem_valida", totalAnalisadas: todas.length });
  } catch (err) {
    return Response.json({ ok: false, error: String(err) }, { status: 500 });
  }
}
