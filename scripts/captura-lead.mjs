export function sanitizarUrl(url, fallback = "https://pegatudo-vitrine.pages.dev") {
  try {
    const u = new URL(String(url || "").trim());
    return (u.protocol === "https:" || u.protocol === "http:") ? u.toString() : fallback;
  } catch {
    return fallback;
  }
}

export function normalizarPrecoOferta(precoAtual, precoReferencia) {
  const a = Number(precoAtual);
  const r = Number(precoReferencia);
  const vA = Number.isFinite(a) && a > 0 ? a : 0;
  const vR = Number.isFinite(r) && r > 0 ? r : 0;
  if (vA > 0 && vR > 0) {
    const menor = Math.min(vA, vR);
    const maior = Math.max(vA, vR);
    return { preco: menor, precoAntigo: maior > menor ? maior : 0 };
  }
  return { preco: vA || vR, precoAntigo: 0 };
}

export function normalizarLead(payload = {}) {
  const tel = String(payload.whatsapp || payload.telefone || "").replace(/\D+/g, "");
  const email = String(payload.email || "").trim().toLowerCase();
  const telOk = tel.length >= 10 && tel.length <= 13 ? tel : "";
  const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : "";
  if (!telOk && !emailOk) return { ok: false, erro: "Informe WhatsApp com DDD ou e-mail valido." };
  return {
    ok: true,
    lead: {
      visitorId: String(payload.visitorId || "").slice(0, 64),
      whatsapp: telOk,
      email: emailOk,
      categoria: String(payload.categoria || "geral").slice(0, 50),
      ofertaId: String(payload.ofertaId || "").slice(0, 80),
      origem: String(payload.origem || "vitrine").slice(0, 30),
      capturadoEm: new Date().toISOString()
    }
  };
}

export function montarScriptVitrine24h(webhookUrl = "") {
  const safeWebhook = sanitizarUrl(webhookUrl, "");
  return `(function(){
  const COOKIE_NAME = "pt_vid";
  const STORAGE_KEY = "pegatudo_perfil_24h";
  const WEBHOOK_URL = ${JSON.stringify(safeWebhook)};
  function getCookie(n){
    const m = document.cookie.match(new RegExp("(?:^|; )" + n + "=([^;]*)"));
    return m ? decodeURIComponent(m[1]) : "";
  }
  function setCookie(n, v, days=30){
    document.cookie = n + "=" + encodeURIComponent(v) + "; Max-Age=" + (days * 86400) + "; Path=/; SameSite=Lax";
  }
  const params = new URLSearchParams(location.search);
  const vid = getCookie(COOKIE_NAME) || ("pt_" + Math.random().toString(36).slice(2, 12));
  setCookie(COOKIE_NAME, vid, 30);

  let perfil = { vid, origem: params.get("src") || "direto", categorias: [], ultimaOferta: "" };
  try { perfil = Object.assign(perfil, JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}")); } catch {}
  if (params.get("src")) perfil.origem = params.get("src");
  if (params.get("oferta")) perfil.ultimaOferta = params.get("oferta");
  const cat = params.get("cat") || "";
  if (cat && !perfil.categorias.includes(cat)) perfil.categorias = [cat, ...perfil.categorias].slice(0, 8);
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(perfil)); } catch {}

  async function registrarLead(dados = {}) {
    const tel = String(dados.whatsapp || dados.telefone || "").replace(/\D+/g, "");
    const email = String(dados.email || "").trim().toLowerCase();
    const telValido = tel.length >= 10 && tel.length <= 13 ? tel : "";
    const emailValido = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : "";
    if (!telValido && !emailValido) return { ok: false, erro: "Informe WhatsApp com DDD ou e-mail valido." };

    const registro = {
      visitorId: vid,
      whatsapp: telValido,
      email: emailValido,
      categoria: String(dados.categoria || perfil.categorias[0] || "geral").slice(0, 50),
      ofertaId: String(dados.ofertaId || perfil.ultimaOferta || "").slice(0, 80),
      origem: String(dados.origem || perfil.origem || "vitrine").slice(0, 30),
      capturadoEm: new Date().toISOString()
    };

    try {
      const fila = JSON.parse(localStorage.getItem("pegatudo_leads_fila") || "[]");
      fila.unshift(registro);
      localStorage.setItem("pegatudo_leads_fila", JSON.stringify(fila.slice(0, 50)));
    } catch {}

    if (WEBHOOK_URL) {
      try {
        await fetch(WEBHOOK_URL, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(registro)
        });
      } catch {}
    }
    return { ok: true, lead: registro };
  }

  window.PegaTudo24h = Object.freeze({ visitorId: vid, perfil, registrarLead });
})();`;
}
