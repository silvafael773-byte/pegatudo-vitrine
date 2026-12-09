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

    const payload = {
      visitorId: String(body.visitorId || "").slice(0, 64),
      whatsapp: telOk,
      email: emailOk,
      categoria: String(body.categoria || "geral").slice(0, 50),
      ofertaId: String(body.ofertaId || "").slice(0, 80),
      origem: String(body.origem || "vitrine").slice(0, 30),
      capturadoEm: new Date().toISOString()
    };

    const target = "http://163.176.38.216:5678/webhook/pegatudo-lead-24h";
    const res = await fetch(target, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Accept": "application/json",
        "User-Agent": "PegaTudo-Vitrine/1.0"
      },
      body: JSON.stringify(payload)
    });

    const raw = await res.text();
    return new Response(JSON.stringify({ ok: res.ok, status: res.status, detalhe: raw.slice(0, 120) }), {
      status: res.ok ? 200 : 502,
      headers: headersCors
    });
  } catch (err) {
    return new Response(JSON.stringify({ ok: false, erro: String(err?.message || "Falha ao encaminhar lead.") }), {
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
