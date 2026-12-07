export async function onRequestGet(context) {
  const browserHeaders = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8",
    "Accept-Language": "pt-BR,pt;q=0.9"
  };

  try {
    const paginas = [
      "https://www.mercadolivre.com.br/ofertas",
      "https://www.mercadolivre.com.br/mais-vendidos"
    ];

    const produtos = [];

    for (const pageUrl of paginas) {
      const res = await fetch(pageUrl, { headers: browserHeaders });
      if (!res.ok) continue;
      const html = await res.text();

      // 1. Extrai objetos JSON embutidos no estado da pagina (id, title, price, original_price, permalink, picture)
      const jsonBlocks = html.matchAll(/\{"id":"(MLB\d{7,14})"[^}]*?"title":"([^"]+)"[^}]*?"price":(\d+(?:\.\d+)?)[^}]*?\}/g);
      for (const m of jsonBlocks) {
        const idRaw = m[1];
        const digits = idRaw.replace(/\D/g, "");
        const titulo = m[2].replace(/\\u002F/g, "/").replace(/\\"/g, '"').trim();
        const preco = Number(m[3]);
        const trecho = html.slice(Math.max(0, m.index - 400), Math.min(html.length, m.index + 1200));
        const imgM = trecho.match(/https:\/\/http2\.mlstatic\.com\/D_NQ_NP_[^"'\s\\]+\.(?:jpg|webp)/i);
        const origM = trecho.match(/"original_price":(\d+(?:\.\d+)?)/i);
        if (titulo && preco > 0 && imgM) {
          const precoAntigo = origM ? Number(origM[1]) : 0;
          produtos.push({
            id: `ML-${digits}`,
            titulo,
            preco,
            precoAntigo: precoAntigo > preco ? precoAntigo : 0,
            imagem: imgM[0].replace(/-[A-Z]\.(jpg|webp)$/i, "-O.$1"),
            linkAfiliado: `https://produto.mercadolivre.com.br/MLB-${digits}?matt_tool=45230315&matt_word=vitrine_site`
          });
        }
      }

      // 2. Fallback: extrai cards HTML (poly-card / promotion-item) caso o JSON venha em outro formato
      if (produtos.length === 0) {
        const links = [...html.matchAll(/href="(https:\/\/(?:www\.|produto\.)?mercadolivre\.com\.br\/[^"]*MLB-?(\d{7,14})[^"]*)"/gi)];
        for (const lm of links.slice(0, 30)) {
          const digits = lm[2];
          const bloco = html.slice(Math.max(0, lm.index - 800), Math.min(html.length, lm.index + 1500));
          const titleM = bloco.match(/class="[^"]*(?:poly-component__title|promotion-item__title|ui-search-item__title)[^"]*"[^>]*>([^<]+)</i)
            || bloco.match(/alt="([^"]{12,120})"/i);
          const imgM = bloco.match(/https:\/\/http2\.mlstatic\.com\/D_NQ_NP_[^"'\s]+\.(?:jpg|webp)/i);
          const fracM = bloco.match(/andes-money-amount__fraction"[^>]*>([\d.]+)</i);
          if (titleM && imgM && fracM) {
            const preco = Number(fracM[1].replace(/\./g, ""));
            if (preco > 0) {
              produtos.push({
                id: `ML-${digits}`,
                titulo: titleM[1].replace(/&amp;/g, "&").trim(),
                preco,
                precoAntigo: 0,
                imagem: imgM[0].replace(/-[A-Z]\.(jpg|webp)$/i, "-O.$1"),
                linkAfiliado: `https://produto.mercadolivre.com.br/MLB-${digits}?matt_tool=45230315&matt_word=vitrine_site`
              });
            }
          }
        }
      }

      if (produtos.length >= 5) break;
    }

    // Remove duplicados e escolhe 1 produto aleatorio da lista real extraida
    const unicos = [...new Map(produtos.map(p => [p.id, p])).values()];
    if (unicos.length > 0) {
      const escolhido = unicos[Math.floor(Math.random() * unicos.length)];
      return Response.json({
        ok: true,
        source: "ml_ofertas_direto",
        totalEncontrados: unicos.length,
        item: escolhido
      });
    }

    return Response.json({ ok: false, motivo: "html_200_sem_cards_pareados" });
  } catch (err) {
    return Response.json({ ok: false, error: String(err) }, { status: 500 });
  }
}
