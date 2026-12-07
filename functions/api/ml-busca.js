export async function onRequestGet(context) {
  const url = new URL(context.request.url);
  const q = (url.searchParams.get("q") || "").toLowerCase();

  try {
    const catRes = await fetch("https://raw.githubusercontent.com/silvafael773-byte/pegatudo-vitrine/main/data/catalogo-ml.json", {
      headers: { "User-Agent": "PegaTudo-Vitrine/1.0" }
    });
    const lista = catRes.ok ? await catRes.json() : [];
    if (!Array.isArray(lista) || lista.length === 0) {
      return Response.json({ ok: false, motivo: "catalogo_vazio" });
    }

    const filtrados = q
      ? lista.filter(p => String(p.titulo || "").toLowerCase().includes(q.split(" ")[0]))
      : [];
    const pool = filtrados.length > 0 ? filtrados : lista;
    const escolhido = pool[Math.floor(Math.random() * pool.length)];

    return Response.json({
      ok: true,
      item: {
        ...escolhido,
        linkVitrine: `https://pegatudo-vitrine.pages.dev/go?id=${escolhido.id}`
      }
    });
  } catch (err) {
    return Response.json({ ok: false, error: String(err) }, { status: 500 });
  }
}
