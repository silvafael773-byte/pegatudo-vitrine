export async function onRequestGet(context) {
  const url = new URL(context.request.url);
  const q = url.searchParams.get("q") || "ofertas";
  const mlb = url.searchParams.get("mlb") || "";

  const headers = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
    "Accept": "application/json,text/html;q=0.9,*/*;q=0.8",
    "Accept-Language": "pt-BR,pt;q=0.9"
  };

  try {
    if (mlb) {
      const digits = mlb.replace(/\D/g, "");
      const itemRes = await fetch(`https://api.mercadolibre.com/items/MLB${digits}`, { headers });
      if (itemRes.ok) {
        const data = await itemRes.json();
        return Response.json({ ok: true, source: "api_item", item: data });
      }
    }

    const searchRes = await fetch(`https://api.mercadolibre.com/sites/MLB/search?q=${encodeURIComponent(q)}&sort=relevance&limit=15`, { headers });
    if (searchRes.ok) {
      const data = await searchRes.json();
      return Response.json({ ok: true, source: "api_search", results: data.results || [] });
    }

    const slug = q.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "ofertas";
    const htmlRes = await fetch(`https://lista.mercadolivre.com.br/${slug}_NoIndex_True`, { headers });
    const html = await htmlRes.text();
    const ids = [...new Set([...html.matchAll(/MLB-?(\d{7,14})/gi)].map(m => m[1]))];
    return Response.json({ ok: true, source: "html_list", ids });
  } catch (err) {
    return Response.json({ ok: false, error: String(err) }, { status: 500 });
  }
}
