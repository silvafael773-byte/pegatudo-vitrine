export async function onRequestGet(context) {
  try {
    const vitrineRes = await fetch("https://raw.githubusercontent.com/silvafael773-byte/pegatudo-vitrine/main/ofertas.json", {
      headers: { "User-Agent": "PegaTudo-Vitrine/1.0" }
    });
    const vitrineRaw = vitrineRes.ok ? await vitrineRes.json() : [];
    const ofertasVitrine = Array.isArray(vitrineRaw) ? vitrineRaw : (vitrineRaw?.ofertas || []);

    // Filtra apenas ofertas reais da vitrine que tenham titulo, preco, imagem valida e nao sejam os IDs ficticios de teste
    const idsTeste = new Set(["ML-3665899621", "ML-3794132819", "ML-3429184710", "ML-3842910455"]);
    const validas = ofertasVitrine.filter(o =>
      o && o.id && !idsTeste.has(o.id) && o.titulo && Number(o.preco) > 0 && o.imagem && String(o.imagem).startsWith("http")
    );

    if (validas.length === 0) {
      return Response.json({ ok: false, motivo: "aguardando_ofertas_reais_na_vitrine" });
    }

    const escolhida = validas[Math.floor(Math.random() * validas.length)];
    return Response.json({
      ok: true,
      item: {
        ...escolhida,
        linkVitrine: `https://pegatudo-vitrine.pages.dev/go?id=${escolhida.id}`
      }
    });
  } catch (err) {
    return Response.json({ ok: false, error: String(err) }, { status: 500 });
  }
}
