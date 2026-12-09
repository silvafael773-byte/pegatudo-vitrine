const fs = require("fs");

if (fs.existsSync(".env")) {
  for (const line of fs.readFileSync(".env", "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/i);
    if (m && !process.env[m[1]]) {
      process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
    }
  }
}

const base = "http://163.176.38.216:5678/api/v1";
const id = "ZrcyRDJ6LLOGpaXH";
const apiKey = process.env.N8N_API_KEY;

if (!apiKey) {
  console.error("N8N_API_KEY nao encontrada no .env nem no ambiente. Defina $env:N8N_API_KEY antes de rodar.");
  process.exit(1);
}

const novoJsBusca = [
  "const cf = await this.helpers.httpRequest({",
  "  method: 'GET',",
  "  url: 'https://pegatudo-vitrine.pages.dev/api/ml-busca',",
  "  json: true,",
  "  ignoreHttpStatusErrors: true",
  "});",
  "",
  "const ehMercadoLivre = (item) => {",
  "  if (!item) return false;",
  "  const loja = String(item.loja || '').toLowerCase();",
  "  const itemId = String(item.id || '').toUpperCase();",
  "  const link = String(item.linkAfiliado || item.link || '').toLowerCase();",
  "  return (",
  "    loja === 'mercadolivre' ||",
  "    itemId.startsWith('ML-') ||",
  "    link.includes('mercadolivre.com') ||",
  "    link.includes('mercadolibre.com')",
  "  );",
  "};",
  "",
  "let candidato = cf && cf.ok && cf.item && ehMercadoLivre(cf.item) ? cf.item : null;",
  "",
  "if (!candidato || !candidato.imagem) {",
  "  const raw = await this.helpers.httpRequest({",
  "    method: 'GET',",
  "    url: 'https://raw.githubusercontent.com/silvafael773-byte/pegatudo-vitrine/main/ofertas.json',",
  "    json: true,",
  "    ignoreHttpStatusErrors: true",
  "  });",
  "",
  "  const lista = Array.isArray(raw) ? raw : (raw && Array.isArray(raw.ofertas) ? raw.ofertas : []);",
  "  const mlValidas = lista.filter(item =>",
  "    item &&",
  "    item.ativo !== false &&",
  "    ehMercadoLivre(item) &&",
  "    typeof item.imagem === 'string' &&",
  "    /^https?:\\/\\//i.test(item.imagem)",
  "  );",
  "",
  "  if (!mlValidas.length) {",
  "    throw new Error('Nenhuma oferta real do Mercado Livre com imagem valida no ofertas.json.');",
  "  }",
  "",
  "  candidato = mlValidas[Math.floor(Math.random() * mlValidas.length)];",
  "}",
  "",
  "const lojaSlug = 'mercadolivre';",
  "const lojaNome = 'MERCADO LIVRE';",
  "const precoFinal = Number(candidato.precoPor ?? candidato.preco ?? 0);",
  "const precoAntigo = Number(candidato.precoDe ?? candidato.precoAntigo ?? candidato.preco_original ?? 0);",
  "const linkDireto = candidato.linkAfiliado || candidato.link || '';",
  "const linkVitrine = 'https://pegatudo-vitrine.pages.dev';",
  "const fmt = (v) => Number(v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });",
  "const desconto = precoAntigo > precoFinal ? Math.round(((precoAntigo - precoFinal) / precoAntigo) * 100) : 0;",
  "",
  "const whatsappText = [",
  "  `🔥 *${candidato.titulo}*`,",
  "  `🏪 Loja: *${lojaNome}*`,",
  "  `💰 Por apenas *${fmt(precoFinal)}*${desconto > 0 ? ` (-${desconto}% OFF)` : ''}`,",
  "  '',",
  "  '👉 *Comprar direto na loja:*',",
  "  linkDireto,",
  "  '',",
  "  '🛒 *Ver mais ofertas na vitrine:*',",
  "  linkVitrine",
  "].join('\\n');",
  "",
  "return [{",
  "  json: {",
  "    ...$json,",
  "    ...candidato,",
  "    loja: lojaSlug,",
  "    lojaNome,",
  "    preco: precoFinal,",
  "    precoAntigo,",
  "    linkAfiliado: linkDireto,",
  "    linkVitrine,",
  "    desconto,",
  "    whatsappText,",
  "    mensagem: whatsappText,",
  "    texto: whatsappText",
  "  }",
  "}];"
].join("\n");

(async () => {
  const headers = { "X-N8N-API-KEY": apiKey, "Content-Type": "application/json" };
  const resGet = await fetch(`${base}/workflows/${id}`, { headers });
  if (!resGet.ok) {
    console.error("Erro GET workflow:", resGet.status, await resGet.text());
    process.exit(1);
  }
  const wf = await resGet.json();

  const noBusca = wf.nodes.find(n => n.name === "Busca API Oficial ML");
  if (noBusca) noBusca.parameters.jsCode = novoJsBusca;

  const noEvo = wf.nodes.find(n => n.name === "Disparo Evolution API");
  if (noEvo && noEvo.parameters && typeof noEvo.parameters.jsonBody === "string") {
    let numberVal = "120363401476498944@g.us";
    const numMatch = noEvo.parameters.jsonBody.match(/"number"\s*:\s*"([^"]+)"/);
    if (numMatch) numberVal = numMatch[1];

    noEvo.parameters.specifyBody = "json";
    noEvo.parameters.jsonBody = `={{ JSON.stringify({ number: "${numberVal}", mediatype: "image", mimetype: "image/jpeg", caption: $('Busca API Oficial ML').item.json.whatsappText, media: $('Busca API Oficial ML').item.json.imagem, fileName: "oferta.jpg" }) }}`;
  }

  const resPut = await fetch(`${base}/workflows/${id}`, {
    method: "PUT",
    headers,
    body: JSON.stringify({ name: wf.name, nodes: wf.nodes, connections: wf.connections, settings: wf.settings || {} })
  });
  console.log(`${wf.name} -> HTTP ${resPut.status} ${resPut.ok ? "ATUALIZADO COM SUCESSO!" : await resPut.text()}`);
})();
