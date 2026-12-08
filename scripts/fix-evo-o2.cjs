(async () => {
  const base = "http://163.176.38.216:5678/api/v1";
  const headers = { "X-N8N-API-KEY": process.env.N8N_API_KEY, "Content-Type": "application/json" };
  const id = "ZrcyRDJ6LLOGpaXH";
  const resGet = await fetch(`${base}/workflows/${id}`, { headers });
  const wf = await resGet.json();

  const node = wf.nodes.find(n => n.name === "Busca API Oficial ML");
  node.parameters.jsCode = [
    "const cf = await this.helpers.httpRequest({",
    "  method: 'GET',",
    "  url: 'https://pegatudo-vitrine.pages.dev/api/ml-busca',",
    "  json: true,",
    "  ignoreHttpStatusErrors: true",
    "});",
    "",
    "if (!cf || !cf.ok || !cf.item) {",
    "  throw new Error(`Nenhuma oferta com imagem valida encontrada (${JSON.stringify(cf || {})})`);",
    "}",
    "",
    "const candidato = cf.item;",
    "const mapaLojas = { mercadolivre: 'MERCADO LIVRE', shopee: 'SHOPEE', amazon: 'AMAZON', magalu: 'MAGALU' };",
    "const lojaSlug = String(candidato.loja || 'shopee').toLowerCase();",
    "const lojaNome = mapaLojas[lojaSlug] || lojaSlug.toUpperCase();",
    "const linkGrupo = candidato.linkVitrine || `https://pegatudo-vitrine.pages.dev/go?id=${candidato.id}`;",
    "const fmt = (v) => Number(v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });",
    "const precoAntigo = Number(candidato.precoAntigo || 0);",
    "const desconto = precoAntigo > Number(candidato.preco) ? Math.round(((precoAntigo - Number(candidato.preco)) / precoAntigo) * 100) : 0;",
    "",
    "const whatsappText = [",
    "  `🔥 *${candidato.titulo}*`,",
    "  `🏪 Loja: *${lojaNome}*`,",
    "  `💰 Por apenas *${fmt(candidato.preco)}*${desconto > 0 ? ` (-${desconto}% OFF)` : ''}`,",
    "  '',",
    "  `🛒 Ver oferta na vitrine: ${linkGrupo}`",
    "].join('\\n');",
    "",
    "return [{",
    "  json: {",
    "    ...$json,",
    "    ...candidato,",
    "    loja: lojaSlug,",
    "    desconto,",
    "    whatsappText,",
    "    mensagem: whatsappText,",
    "    texto: whatsappText",
    "  }",
    "}];"
  ].join("\n");

  const resPut = await fetch(`${base}/workflows/${id}`, {
    method: "PUT",
    headers,
    body: JSON.stringify({ name: wf.name, nodes: wf.nodes, connections: wf.connections, settings: wf.settings || {} }),
  });
  console.log(`${wf.name} -> HTTP ${resPut.status} ${resPut.ok ? "MOTOR MULTI-LOJA ATUALIZADO!" : await resPut.text()}`);
})();
