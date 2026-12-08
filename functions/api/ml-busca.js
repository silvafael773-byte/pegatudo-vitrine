export async function onRequest(context) {
  try {
    const url = new URL(context.request.url);
    const lojaFiltro = (url.searchParams.get("loja") || "").toLowerCase().trim();

    const parseSafe = async (res, fallback) => {
      try {
        if (!res || !res.ok) return fallback;
        return await res.json();
      } catch {
        return fallback;
      }
    };

    const parseNum = (v, fallback = 0) => {
      if (typeof v === "number") return Number.isFinite(v) ? v : fallback;
      const limpo = String(v ?? "")
        .replace(/R\$/gi, "")
        .replace(/\s+/g, "")
        .replace(/\.(?=\d{3}(\D|$))/g, "")
        .replace(",", ".")
        .trim();
      const n = Number(limpo);
      return Number.isFinite(n) ? n : fallback;
    };

    const [vitResLocal, catResLocal] = await Promise.all([
      fetch(`${url.origin}/ofertas.json`).catch(() => null),
      fetch(`${url.origin}/categorias.json`).catch(() => null)
    ]);

    let vitRaw = await parseSafe(vitResLocal, null);
    if (!vitRaw) {
      const vitResGh = await fetch(
        "https://raw.githubusercontent.com/silvafael773-byte/pegatudo-vitrine/main/ofertas.json"
      ).catch(() => null);
      vitRaw = await parseSafe(vitResGh, []);
    }

    const listaVitrine = Array.isArray(vitRaw)
      ? vitRaw
      : (vitRaw?.ofertas || vitRaw?.items || vitRaw?.produtos || Object.values(vitRaw || {}).find(Array.isArray) || []);

    const catLojas = await parseSafe(catResLocal, {});
    const extras = [
      ...(catLojas.mercadolivre || []).map(x => ({ ...x, loja: "mercadolivre" })),
      ...(catLojas.amazon || []).map(x => ({ ...x, loja: "amazon" })),
      ...(catLojas.magalu || []).map(x => ({ ...x, loja: "magalu" }))
    ];

    const normalizadas = [...listaVitrine, ...extras].map((o, idx) => {
      if (!o || typeof o !== "object") return null;
      if (o.ativo === false) return null;

      const titulo = String(o.titulo || o.title || o.nome || o.name || "").trim();
      const preco = parseNum(o.precoPor ?? o.preco ?? o.price ?? o.valor, 0);
      const precoAntigo = parseNum(o.precoDe ?? o.precoAntigo ?? o.preco_original ?? o.oldPrice ?? o.original_price, 0);

      let imagem = String(
        o.imagem || o.image || o.foto || o.thumbnail || o.secure_thumbnail || o.pictures?.[0]?.url || ""
      ).trim();
      if (imagem.startsWith("http://")) {
        imagem = imagem.replace(/^http:\/\//i, "https://");
      }

      const linkAfiliado = String(o.linkAfiliado || o.link || o.url || o.affiliateLink || "").trim();
      const id = String(o.id || `OF-${idx + 1}`).trim();
      const loja = String(o.loja || o.store || "mercadolivre").toLowerCase().trim();

      return {
        ...o,
        id,
        titulo,
        preco,
        precoPor: preco,
        precoDe: precoAntigo || preco,
        precoAntigo: precoAntigo || preco,
        imagem,
        linkAfiliado,
        loja
      };
    }).filter(o =>
      o &&
      o.titulo &&
      o.preco > 0 &&
      o.linkAfiliado.startsWith("http") &&
      /^https:\/\/.+/i.test(o.imagem) &&
      !o.imagem.includes("data:image")
    );

    let candidatas = normalizadas;
    if (lojaFiltro) {
      const f = candidatas.filter(o => o.loja === lojaFiltro);
      if (f.length > 0) candidatas = f;
    }

    if (candidatas.length === 0) {
      return Response.json({
        ok: false,
        motivo: "nenhuma_oferta_com_imagem_valida",
        totalVitrine: normalizadas.length
      });
    }

    const embaralhadas = candidatas.sort(() => Math.random() - 0.5);
    const escolhida = embaralhadas[0];

    return Response.json({
      ok: true,
      totalVitrine: normalizadas.length,
      item: {
        ...escolhida,
        linkVitrine: `https://pegatudo-vitrine.pages.dev/go?id=${encodeURIComponent(escolhida.id)}`
      }
    });
  } catch (err) {
    return Response.json({ ok: false, error: String(err) }, { status: 500 });
  }
}
