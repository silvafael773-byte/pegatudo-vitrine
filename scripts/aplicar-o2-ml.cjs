const fs = require("fs");

const codigoN8nVitrinePrimeiro = [
  "const categoria = String($json.categoria || $json.category || 'ACHADINHOS').toUpperCase();",
  "const termoRaw = String($json.termo || $json.query || 'ofertas').trim();",
  "",
  "const cf = await this.helpers.httpRequest({",
  "  method: 'GET',",
  "  url: `https://pegatudo-vitrine.pages.dev/api/ml-busca?q=${encodeURIComponent(termoRaw)}`,",
  "  json: true,",
  "  ignoreHttpStatusErrors: true",
  "});",
  "",
  "if (!cf || !cf.ok || !cf.item) {",
  "  throw new Error(`Ponte Cloudflare sem retorno (${JSON.stringify(cf || {})})`);",
  "}",
  "",
  "const candidato = cf.item;",
  "const linkGrupo = candidato.linkVitrine || `https://pegatudo-vitrine.pages.dev/go?id=${candidato.id}`;",
  "const fmt = (v) => Number(v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });",
  "const whatsappText = [",
  "  `🔥 *${candidato.titulo}*`,",
  "  '🏪 Loja: *MERCADO LIVRE*',",
  "  `💰 Por apenas *${fmt(candidato.preco)}*`,",
  "  '',",
  "  `🛒 Ver oferta na vitrine: ${linkGrupo}`",
  "].join('\\n');",
  "",
  "return [{",
  "  json: {",
  "    ...$json,",
  "    ...candidato,",
  "    loja: 'mercadolivre',",
  "    categoria,",
  "    desconto: 0,",
  "    whatsappText,",
  "    mensagem: whatsappText,",
  "    texto: whatsappText",
  "  }",
  "}];"
].join("\n");

(async () => {
  const base = "http://163.176.38.216:5678/api/v1";
  const headers = { "X-N8N-API-KEY": process.env.N8N_API_KEY, "Content-Type": "application/json" };
  const id = "ZrcyRDJ6LLOGpaXH";
  const file = fs.readdirSync("workflows/backup-real-n8n").find(f => f.includes(id));
  const wf = JSON.parse(fs.readFileSync(`workflows/backup-real-n8n/${file}`, "utf8"));
  const node = wf.nodes.find(n => n.name === "Busca API Oficial ML");
  node.parameters.jsCode = codigoN8nVitrinePrimeiro;

  // Encadeia: Busca API Oficial ML -> Ler ofertas.json -> Mesclar -> Atualizar GitHub -> (WhatsApp + Telegram)
  wf.connections["Busca API Oficial ML"] = {
    main: [[{ node: "Ler ofertas.json e SHA do GitHub", type: "main", index: 0 }]]
  };
  wf.connections["Atualizar ofertas.json no GitHub"] = {
    main: [[
      { node: "Disparo Evolution API", type: "main", index: 0 },
      { node: "Enviar Telegram @pegatudo_ofertas", type: "main", index: 0 }
    ]]
  };

  const res = await fetch(`${base}/workflows/${id}`, {
    method: "PUT",
    headers,
    body: JSON.stringify({ name: wf.name, nodes: wf.nodes, connections: wf.connections, settings: wf.settings || {} }),
  });
  console.log(`${wf.name} -> HTTP ${res.status} ${res.ok ? "FLUXO VITRINE -> GRUPOS ATUALIZADO!" : await res.text()}`);
})();
