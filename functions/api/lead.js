export async function onRequestPost(context) {
  const headersCors = {
    "Content-Type": "application/json",
    "Access-Control-Allow-Origin": "*"
  };
  try {
    const body = await context.request.json();
    const tel = String(body.whatsapp || body.telefone || "").replace(/\D+/g, "");
    const email = String(body.email || "").trim().toLowerCase();
    const telOk = tel.length >= 10 && tel.length <= 13 ? tel : "";
    const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : "";
    if (!telOk && !emailOk) {
      return new Response(JSON.stringify({ ok: false, erro: "Informe WhatsApp com DDD ou e-mail valido." }), {
        status: 400,
        headers: headersCors
      });
    }

    const novoLead = {
      visitorId: String(body.visitorId || "").slice(0, 64),
      whatsapp: telOk,
      email: emailOk,
      categoria: String(body.categoria || "geral").slice(0, 50),
      ofertaId: String(body.ofertaId || "").slice(0, 80),
      origem: String(body.origem || "vitrine").slice(0, 30),
      capturadoEm: new Date().toISOString()
    };

    const ghToken = context.env?.GITHUB_TOKEN;
    if (!ghToken) {
      return new Response(JSON.stringify({ ok: true, armazenado: "local_fila", aviso: "Configure GITHUB_TOKEN na Cloudflare Pages para persistir em data/leads.json" }), {
        status: 200,
        headers: headersCors
      });
    }

    const apiBase = "https://api.github.com/repos/silvafael773-byte/pegatudo-vitrine/contents/data/leads.json";
    const ghHeaders = {
      "Authorization": "Bearer " + ghToken,
      "Accept": "application/vnd.github+json",
      "Content-Type": "application/json",
      "User-Agent": "PegaTudo-Vitrine/1.0"
    };

    const getRes = await fetch(apiBase, { headers: ghHeaders });
    let atual = [];
    let sha = "";
    if (getRes.ok) {
      const meta = await getRes.json();
      sha = meta.sha || "";
      const decodado = atob(String(meta.content || "").replace(/\n/g, ""));
      const bytes = Uint8Array.from(decodado, c => c.charCodeAt(0));
      atual = JSON.parse(new TextDecoder().decode(bytes) || "[]");
    }

    const duplicado = atual.some(item =>
      (novoLead.whatsapp && item.whatsapp === novoLead.whatsapp && item.categoria === novoLead.categoria) ||
      (novoLead.email && item.email === novoLead.email && item.categoria === novoLead.categoria)
    );
    if (!duplicado) {
      atual.unshift(novoLead);
    }

    const jsonBytes = new TextEncoder().encode(JSON.stringify(atual.slice(0, 2000), null, 2) + "\n");
    let bin = "";
    for (let i = 0; i < jsonBytes.length; i++) bin += String.fromCharCode(jsonBytes[i]);
    const b64 = btoa(bin);

    const putRes = await fetch(apiBase, {
      method: "PUT",
      headers: ghHeaders,
      body: JSON.stringify({
        message: "chore: registra lead na vitrine PegaTudo",
        content: b64,
        ...(sha ? { sha } : {})
      })
    });

    return new Response(JSON.stringify({ ok: putRes.ok, duplicado, status: putRes.status }), {
      status: putRes.ok ? 200 : 502,
      headers: headersCors
    });
  } catch (err) {
    return new Response(JSON.stringify({ ok: false, erro: String(err?.message || "Falha ao salvar lead.") }), {
      status: 500,
      headers: headersCors
    });
  }
}

export async function onRequestOptions() {
  return new Response(null, {
    status: 204,
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type"
    }
  });
}
