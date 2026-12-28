export async function onRequest(context) {
  const url = new URL(context.request.url);
  const rawDest = url.searchParams.get("url") || url.searchParams.get("destino") || "";
  const title = (url.searchParams.get("titulo") || url.searchParams.get("title") || "Oferta selecionada PegaTudo").slice(0, 140);
  const store = (url.searchParams.get("loja") || url.searchParams.get("marketplace") || "Loja Oficial").slice(0, 40);
  const price = (url.searchParams.get("preco") || "").slice(0, 30);
  const offerId = (url.searchParams.get("id") || url.searchParams.get("slug") || "").slice(0, 64);

  let safeDest = "";
  try {
    const parsed = new URL(rawDest);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      safeDest = parsed.toString();
    }
  } catch (_) {}

  if (!safeDest) {
    return Response.redirect("https://pegatudo-vitrine.pages.dev/", 302);
  }

  const esc = (s) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const safeAttr = esc(safeDest);

  const html = `<!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <meta name="robots" content="noindex,nofollow" />
  <title>${esc(title)} | PegaTudo</title>
  <style>
    body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#0f1115;color:#f3f4f6;font-family:system-ui,-apple-system,sans-serif;padding:16px}
    .card{max-width:440px;width:100%;background:#181b22;border:1px solid #2a2f3a;border-radius:16px;padding:24px;text-align:center;box-shadow:0 12px 32px rgba(0,0,0,.4)}
    .badge{display:inline-block;background:rgba(249,115,22,.15);color:#fb923c;border:1px solid rgba(249,115,22,.35);padding:4px 10px;border-radius:999px;font-size:12px;font-weight:600;margin-bottom:12px}
    h1{font-size:18px;line-height:1.35;margin:0 0 10px}
    .meta{font-size:14px;color:#9ca3af;margin-bottom:16px}
    .btn{display:inline-block;width:100%;box-sizing:border-box;background:#f97316;color:#fff;text-decoration:none;font-weight:700;padding:14px 18px;border-radius:10px;font-size:15px}
    .btn:hover{background:#ea580c}
    .bar{height:4px;background:#2a2f3a;border-radius:999px;overflow:hidden;margin:16px 0 10px}
    .fill{height:100%;width:0;background:#f97316;animation:load 1.2s linear forwards}
    @keyframes load{to{width:100%}}
    .note{font-size:11px;color:#6b7280;margin-top:14px;line-height:1.4}
  </style>
</head>
<body>
  <main class="card">
    <span class="badge">✓ Link Verificado • ${esc(store)}</span>
    <h1>${esc(title)}</h1>
    <div class="meta">${price ? "Por <strong>" + esc(price) + "</strong>" : "Redirecionando para a oferta oficial"}</div>
    <div class="bar"><div class="fill"></div></div>
    <a class="btn" href="${safeAttr}" rel="noopener noreferrer">Abrir oferta agora -&gt;</a>
    <p class="note">Transparência: link de afiliado (Mercado Livre, Shopee ou Programa de Associados da Amazon). Preços e disponibilidade sujeitos a alteração.</p>
  </main>
  <script>
    (function(){
      var dest = ${JSON.stringify(safeDest)};
      var id = ${JSON.stringify(offerId)};
      try {
        if (navigator.sendBeacon && id) {
          navigator.sendBeacon("http://163.176.38.216:5678/webhook/go-click", JSON.stringify({ id: id, store: ${JSON.stringify(store)}, dest: dest }));
        }
      } catch (e) {}
      setTimeout(function(){ window.location.replace(dest); }, 1200);
    })();
  </script>
</body>
</html>`;

  return new Response(html, {
    status: 200,
    headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" }
  });
}