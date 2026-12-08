const fs = require("fs");

const novoCodigoAfiliado = [
  "const body = $input.first().json.body || $input.first().json || {};",
  "let rawUrl = String(body.url || '').trim();",
  "if (!rawUrl) throw new Error('Informe o campo url no payload.');",
  "",
  "if (/meli\\.la|mercadolivre\\.com\\/sec\\/|amzn\\.to|bit\\.ly/i.test(rawUrl)) {",
  "  try {",
  "    const resp = await this.helpers.httpRequest({",
  "      method: 'GET',",
  "      url: rawUrl,",
  "      headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' },",
  "      returnFullResponse: true,",
  "      ignoreHttpStatusErrors: true,",
  "    });",
  "    const finalUrl = resp?.request?.res?.responseUrl || resp?.headers?.location || '';",
  "    if (finalUrl && /^https?:\\/\\//i.test(finalUrl)) rawUrl = finalUrl;",
  "  } catch (e) {}",
  "}",
  "",
  "const baseUrl = rawUrl.split('#')[0].split('?')[0];",
  "let loja = 'outros';",
  "let linkAfiliado = rawUrl;",
  "",
  "if (/amazon\\.com\\.br|amzn\\.to/i.test(rawUrl)) {",
  "  loja = 'amazon';",
  "  if (/amazon\\.com\\.br/i.test(rawUrl)) linkAfiliado = `${baseUrl}?tag=pegatudo-20`;",
  "} else if (/mercadolivre\\.com\\.br|mercadolivre\\.com|meli\\.la/i.test(rawUrl)) {",
  "  loja = 'mercadolivre';",
  "  let cleanMlUrl = baseUrl;",
  "  const mlbMatch = baseUrl.match(/(MLB-?\\d{6,14})/i);",
  "  if (mlbMatch && !/\\/p\\/MLB/i.test(baseUrl)) {",
  "    const digits = mlbMatch[1].replace(/\\D/g, '');",
  "    cleanMlUrl = `https://produto.mercadolivre.com.br/MLB-${digits}`;",
  "  }",
  "  linkAfiliado = `${cleanMlUrl}?matt_tool=45230315&matt_word=vitrine_site`;",
  "} else if (/shopee\\.com\\.br|s\\.shopee\\.com\\.br/i.test(rawUrl)) {",
  "  loja = 'shopee';",
  "}",
  "",
  "let imagem = String(body.imagem || '').trim();",
  "if (loja === 'mercadolivre' && imagem) {",
  "  imagem = imagem.replace(/-I\\.jpg(\\?.*)?$/i, '-O.jpg$1');",
  "}",
  "",
  "const titulo = String(body.titulo || 'Oferta PegaTudo').trim();",
  "const preco = Number(body.preco || 0);",
  "const precoAntigo = Number(body.precoAntigo || 0);",
  "const desconto = precoAntigo > preco && preco > 0 ? Math.round(((precoAntigo - preco) / precoAntigo) * 100) : 0;",
  "const id = (loja.toUpperCase() + '-' + Date.now()).slice(0, 32);",
  "",
  "const fmt = (v) => Number(v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });",
  "const whatsappText = [",
  "  `🔥 *${titulo}*`,",
  "  `🏪 Loja: *${loja.toUpperCase()}*`,",
  "  preco > 0 ? `💰 Por apenas *${fmt(preco)}*${desconto > 0 ? ` (-${desconto}% OFF)` : ''}` : '',",
  "  '',",
  "  `🛒 Comprar: ${linkAfiliado}`,",
  "].filter(Boolean).join('\\n');",
  "",
  "return [{ json: { id, loja, titulo, preco, precoAntigo, desconto, imagem, linkAfiliado, categoria: String(body.categoria || 'ACHADINHOS').toUpperCase(), whatsappText } }];"
].join("\n");

(async () => {
  const base = "http://163.176.38.216:5678/api/v1";
  const headers = { "X-N8N-API-KEY": process.env.N8N_API_KEY, "Content-Type": "application/json" };

  for (const id of ["ZrcyRDJ6LLOGpaXH", "2GtUB1OJgUXXSzcR"]) {
    const file = fs.readdirSync("workflows/backup-real-n8n").find(f => f.includes(id));
    const wf = JSON.parse(fs.readFileSync(`workflows/backup-real-n8n/${file}`, "utf8"));
    const node = wf.nodes.find(n => n.name === "Validar e Aplicar Tag Afiliado");
    if (!node) { console.log("No nao encontrado em", wf.name); continue; }
    node.parameters.jsCode = novoCodigoAfiliado;
    const res = await fetch(`${base}/workflows/${id}`, {
      method: "PUT",
      headers,
      body: JSON.stringify({ name: wf.name, nodes: wf.nodes, connections: wf.connections, settings: wf.settings || {} }),
    });
    console.log(`${wf.name} (${id}) -> HTTP ${res.status} ${res.ok ? "ATUALIZADO COM SUCESSO!" : await res.text()}`);
  }
})();
